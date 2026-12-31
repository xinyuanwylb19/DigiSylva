/* ============================================================
   DigiSylva - climate for the stand model
   1. Measured climate of any place on land: NASA POWER, by month, from 1984
   2. Change of the climate in the future (CMIP6) and CO2: assets/data/stand-model
   3. Climate files (CSV) of the user
   ============================================================ */

(function (root) {
'use strict';

const HERE = (document.currentScript && document.currentScript.src) || location.href;          // js/stand-model/climate.js
const DATA = new URL('../../assets/data/stand-model/', HERE).href;

/* ---------- 1. NASA POWER ----------
   The monthly data are on Amazon S3 as Zarr files: every file holds all months of a square of n x n cells.
   Numbers are packed: value / scale + 1000. Temperature, humidity, and rain come from MERRA-2 (0.5 x 0.625 degrees),
   the solar radiation from SRB (until 2000) and SYN1deg (from 2001), both on a grid of 1 degree. */
const POWER = 'https://nasa-power.s3.us-west-2.amazonaws.com/';
const MERRA = { path: 'merra2/temporal/power_merra2_monthly_temporal_lst.zarr/', first: 1981, dy: 0.5, dx: 0.625, y0: -90, x0: -180, ny: 361, nx: 576, n: 30 };
const SRB = { path: 'srb/temporal/power_srb_monthly_temporal_utc.zarr/', first: 1984, dy: 1, dx: 1, y0: -89.5, x0: -179.5, ny: 180, nx: 360, n: 45 };
const SYN = Object.assign({}, SRB, { path: 'syn1deg/temporal/power_syn1deg_monthly_temporal_utc.zarr/', first: 2001 });
const FIRST = 1984;

let decoder = null;
function getDecoder() {
  if (!decoder) {
    decoder = import(new URL('numcodecs/blosc.js', HERE).href).then(m => m.default.fromConfig({ id: 'blosc', cname: 'zstd', clevel: 3, shuffle: 1, blocksize: 0 }));
    decoder.catch(function () { decoder = null; });
  }
  return decoder;
}

/* All months of one variable at the grid cell nearest to the place */
async function readCell(set, name, lat, lon) {
  const i = Math.max(0, Math.min(set.ny - 1, Math.round((lat - set.y0) / set.dy))), j = (Math.round((lon - set.x0) / set.dx) + set.nx) % set.nx, n = set.n;
  const [codec, file] = await Promise.all([getDecoder(), fetch(POWER + set.path + name + '/0.' + Math.floor(i / n) + '.' + Math.floor(j / n))]);
  if (!file.ok) throw new Error('status ' + file.status);
  const raw = await codec.decode(new Uint8Array(await file.arrayBuffer()));
  const a = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4), out = [];
  for (let t = (i % n) * n + j % n; t < a.length; t += n * n) out.push(a[t] / 100 + 1000);
  return { first: set.first, v: out };
}

/* { lat, first, last, t, tx, tn, td (deg C), rain (mm per month), solar (MJ per m2 and day) }, complete years only */
async function nasaPower(lat, lon) {
  const names = ['T2M', 'T2M_MAX_AVG', 'T2M_MIN_AVG', 'T2MDEW', 'PRECTOTCORR_SUM'];
  const got = await Promise.all(names.map(v => readCell(MERRA, v, lat, lon)).concat([SRB, SYN].map(s => readCell(s, 'ALLSKY_SFC_SW_DWN', lat, lon))));
  const at = (s, year, month) => { const x = s.v[(year - s.first) * 12 + month]; return x === undefined ? NaN : x; };
  const sun = (year, month) => at(year < SYN.first ? got[5] : got[6], year, month) * 0.0864;
  const o = { lat: lat, first: FIRST, t: [], tx: [], tn: [], td: [], rain: [], solar: [] }, keys = ['t', 'tx', 'tn', 'td', 'rain'];
  for (let y = FIRST; ; y++) {
    const rows = [];
    for (let m = 0; m < 12; m++) rows.push(got.slice(0, 5).map(s => at(s, y, m)).concat(sun(y, m)));
    if (rows.some(r => r.some(x => !Number.isFinite(x)))) break;                               // the first year that is not complete
    rows.forEach(function (r) { keys.forEach((k, q) => o[k].push(r[q])); o.rain[o.rain.length - 1] = Math.max(0, r[4]); o.solar.push(Math.max(0, r[5])); });
  }
  if (o.t.length < 120) throw new Error('no complete years');
  o.last = FIRST + o.t.length / 12 - 1;
  return o;
}

/* ---------- 2. Climate in the future, and CO2 ----------
   climate_change.bin: one record for each grid cell (2.5 degrees) that touches land, in the order of the bits in `cells`:
   [scenario][variable t, p, h][period][month], one byte each; value = offset + step x byte.
   t: degrees C, p: rain in percent, h: relative humidity in points; mean of eight CMIP6 models, compared with 1995-2014. */
let table = null;
function getTable() {
  if (!table) {
    table = fetch(DATA + 'climate_change.json').then(r => { if (!r.ok) throw new Error('status ' + r.status); return r.json(); }).then(function (j) {
      const bits = atob(j.cells), g = j.grid; let n = 0; j.index = new Int32Array(g.nlat * g.nlon).fill(-1);
      for (let k = 0; k < j.index.length; k++) if (bits.charCodeAt(k >> 3) >> (k & 7) & 1) j.index[k] = n++;
      j.size = j.scenarios.length * j.variables.length * j.centers.length * 12;
      return j;
    });
    table.catch(function () { table = null; });
  }
  return table;
}

/* Reads only the bytes of one record. A server that does not know ranges sends the whole file: then the record is cut out of it. */
async function record(k, size) {
  const r = await fetch(DATA + 'climate_change.bin', { headers: { Range: 'bytes=' + k * size + '-' + ((k + 1) * size - 1) } });
  if (!r.ok) throw new Error('status ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  return b.length === size ? b : b.subarray(k * size, (k + 1) * size);
}

/* change(scenario) gives a function (year, month 0-11) -> { t, p (factor), h }; null when no grid cell on land is near */
async function climateChange(lat, lon) {
  const j = await getTable(), g = j.grid, y = (lat - g.lat0) / g.dlat, x = (lon - g.lon0) / g.dlon, near = [];
  for (const a of [Math.floor(y), Math.floor(y) + 1]) for (const b of [Math.floor(x), Math.floor(x) + 1]) {
    const w = (1 - Math.abs(y - a)) * (1 - Math.abs(x - b)), k = a < 0 || a >= g.nlat ? -1 : j.index[a * g.nlon + (b + g.nlon) % g.nlon];
    if (k >= 0 && w > 1e-6) near.push({ w: w, k: k });
  }
  if (!near.length) return null;
  const sum = near.reduce((a, c) => a + c.w, 0);
  await Promise.all(near.map(async c => { c.b = await record(c.k, j.size); }));
  const nc = j.centers.length;
  return function (scenario) {
    const s = j.scenarios.indexOf(scenario), times = j.centers.concat(j.base).sort((a, b) => a - b);
    const value = (v, time, m) => {
      const c = j.centers.indexOf(time);
      return c < 0 ? 0 : near.reduce((a, q) => a + q.w / sum * (j.offset[v] + j.step[v] * q.b[((s * j.variables.length + v) * nc + c) * 12 + m]), 0);
    };
    return function (year, month) {
      const t = Math.max(times[0], Math.min(times[times.length - 1], year + 0.5));
      let i = 0; while (i < times.length - 2 && times[i + 1] < t) i++;
      const f = (t - times[i]) / (times[i + 1] - times[i]), at = v => value(v, times[i], month) * (1 - f) + value(v, times[i + 1], month) * f;
      return { t: at(0), p: Math.max(0.05, 1 + at(1) / 100), h: at(2) };
    };
  };
}

/* CO2 of a year (ppm): measured until 2014, then the numbers of the scenario.
   Without a scenario: SSP2-4.5 until NOW, which is close to the measured CO2 of these years, then no change. */
const NOW = 2025;
async function co2Table() {
  const c = (await getTable()).co2, last = c.first + c.history.length - 1;
  return function (scenario) {
    return function (year) {
      const y = Math.min(year, scenario ? 2100 : NOW);
      return y <= last ? c.history[Math.max(0, y - c.first)] : c[scenario || 'ssp245'][y - last - 1];
    };
  };
}

/* ---------- 3. Climate file of the user ---------- */

/* Rows of a CSV file as objects with lower-case names. Comma, semicolon, or tab; a decimal comma is allowed with semicolon or tab. */
function readCsv(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const head = text.slice(0, text.indexOf('\n') < 0 ? text.length : text.indexOf('\n')), sep = [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const ch = i < text.length ? text[i] : '\n';
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch; if (i < text.length) continue; }
    if (ch === '"' && !cell) quoted = true;
    else if (ch === sep) { row.push(cell.trim()); cell = ''; }
    else if (ch === '\n') { row.push(cell.trim()); cell = ''; if (row.some(c => c !== '')) rows.push(row); row = []; }
    else cell += ch;
  }
  const names = (rows.shift() || []).map(n => n.toLowerCase());
  return { names: names, rows: rows, number: c => (c === undefined || c === '' || /^(na|nan|null)$/i.test(c) ? NaN : Number(sep === ',' ? c : c.replace(',', '.'))) };
}

/* Finds the column whose name fits one of the patterns */
const column = (names, ...patterns) => { for (const p of patterns) { const i = names.findIndex(n => p.test(n)); if (i >= 0) return i; } return -1; };

function readClimate(text) {
  const f = readCsv(text), n = f.names, col = {
    year: column(n, /^year|^yr/), month: column(n, /^month|^mon/), tx: column(n, /^t.*max|max.*t/), tn: column(n, /^t.*min|min.*t/), td: column(n, /dew|^td/), rh: column(n, /^rh|humid/),
    rain: column(n, /rain|prec|ppt/), solar: column(n, /solar|rad|^sw/), t: column(n, /^t.*(mean|avg)|(mean|avg).*t/, /^temp|^t(_|$)|^tair/)
  };
  const names = { year: 'year', month: 'month', t: 'tmean_C', tx: 'tmax_C', tn: 'tmin_C', td: 'dewpoint_C', rain: 'rain_mm', solar: 'solar_MJ_m2_day' };
  const missing = Object.keys(names).filter(k => col[k] < 0 && (k !== 'td' || col.rh < 0));      // the relative humidity can replace the dew point
  if (missing.length) throw new Error('These columns are missing: ' + missing.map(k => names[k]).join(', ') + '.');
  const months = f.rows.map(function (r, i) {
    const v = {}; for (const k in col) if (col[k] >= 0) v[k] = f.number(r[col[k]]);
    for (const k in v) if (!Number.isFinite(v[k])) throw new Error('Line ' + (i + 2) + ': the value in the column "' + n[col[k]] + '" is not a number.');
    if (!(v.month >= 1 && v.month <= 12 && v.month % 1 === 0)) throw new Error('Line ' + (i + 2) + ': the month must be 1 to 12.');
    if (!(v.t > -60 && v.t < 50 && v.tx >= v.t - 0.5 && v.tn <= v.t + 0.5 && v.rain >= 0 && v.rain < 5000 && v.solar >= 0)) throw new Error('Line ' + (i + 2) + ': please check the temperatures (\u00b0C), the rain (mm per month), and the solar radiation.');
    if (v.solar > 45) throw new Error('Line ' + (i + 2) + ': the solar radiation is too high. The unit is MJ/m\u00b2 per day (1 W/m\u00b2 = 0.0864 MJ/m\u00b2 per day).');
    if (v.td === undefined) { const q = Math.log(Math.max(1, Math.min(100, v.rh)) / 100) + 17.38 * v.t / (239 + v.t); v.td = 239 * q / (17.38 - q); }
    return v;
  }).sort((a, b) => a.year - b.year || a.month - b.month);
  while (months.length && months[0].month !== 1) months.shift();                              // complete years only
  while (months.length && months[months.length - 1].month !== 12) months.pop();
  if (!months.length) throw new Error('The file needs at least one complete year, January to December.');
  const o = { first: months[0].year, last: months[months.length - 1].year }; ['t', 'tx', 'tn', 'td', 'rain', 'solar'].forEach(k => { o[k] = months.map(v => v[k]); });
  months.forEach(function (v, i) { if (v.year !== o.first + Math.floor(i / 12) || v.month !== i % 12 + 1) throw new Error('A month is missing or stands twice: ' + (o.first + Math.floor(i / 12)) + '-' + (i % 12 + 1) + '.'); });
  return o;
}

root.StandClimate = { FIRST: FIRST, nasaPower: nasaPower, climateChange: climateChange, co2Table: co2Table, readCsv: readCsv, column: column, readClimate: readClimate };
})(window);
