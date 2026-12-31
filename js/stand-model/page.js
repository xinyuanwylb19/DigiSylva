/* ============================================================
   DigiSylva - page of the stand model (pages/prediction-test.html)
   1. Helpers      2. Stand        3. Climate and place    4. Events
   5. Parameters   6. Simulation   7. Results              8. Saved setups
   9. Calibration and validation   10. Tables of the tab "About the model"
   The model is in model.js, the climate data in climate.js.
   ============================================================ */

(function () {
'use strict';

const M = window.StandModel, C = window.StandClimate, HERE = document.currentScript.src;
const $ = id => document.getElementById(id);
const K = window.CHART_COLORS, INK = '#1c2620';
const COLORS = [K.green, K.blue, K.amber, K.gray, INK];                  // the four types, then all types together
const ALL = M.TYPES.length, NAMES = M.TYPES.map(t => t.name).concat('All types');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const VARIABLES = {
  agb: { name: 'AGB', unit: 'kg/m²', digits: 1, col: 'agb_kg_m2' },
  ba: { name: 'Basal area', unit: 'm²/ha', digits: 1, col: 'basal_area_m2_ha' },
  dbh: { name: 'Mean DBH', unit: 'cm', digits: 1, col: 'dbh_cm' },
  height: { name: 'Mean height', unit: 'm', digits: 1, col: 'height_m' },
  trees: { name: 'Trees per hectare', unit: '', digits: 0, col: 'trees_per_ha' },
  lai: { name: 'Leaf area index', unit: '', digits: 1, col: 'lai' },
  gpp: { name: 'GPP', unit: 'g C/m² per year', digits: 0, col: 'gpp_gC_m2' },
  npp: { name: 'NPP', unit: 'g C/m² per year', digits: 0, col: 'npp_gC_m2' }
};
const titled = v => VARIABLES[v].name + (VARIABLES[v].unit ? ' (' + VARIABLES[v].unit + ')' : '');

/* ---------- 1. Helpers ---------- */

/* A new element. Texts are added as text, so nothing from a file of the user is read as HTML. */
function make(tag, props) {
  const e = document.createElement(tag);
  for (const k in props) { if (k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); }
  for (let i = 2; i < arguments.length; i++) e.append(arguments[i]);
  return e;
}
const row = (tag, cells) => make.apply(null, ['tr', {}].concat(cells.map(c => (c instanceof Node && /^T[DH]$/.test(c.tagName) ? c : make(tag, {}, c)))));
const options = (list, chosen) => list.map(o => make('option', { value: String(o[0]), selected: o[0] === chosen }, o[1]));
const say = (id, text) => { $(id).textContent = text; $(id).hidden = !text; };
const fmt = (x, digits) => (Number.isFinite(x) ? x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace('-', '\u2212') : '\u2013');
const short = x => String(+x.toPrecision(7));

/* The number in a box. An error names the box, says what is allowed, and puts the cursor there. */
function num(box, name, lo, hi, whole) {
  const v = box.value.trim() === '' ? NaN : Number(box.value);
  if (Number.isFinite(v) && v >= lo && v <= hi && (!whole || v % 1 === 0)) return v;
  const e = new Error(name + ': please give a ' + (whole ? 'whole ' : '') + 'number from ' + lo + ' to ' + hi.toLocaleString('en-US').replace(/^(\d),(\d{3})$/, '$1$2') + '.');
  e.box = box;
  throw e;
}
function problem(id, e) { say(id, e.message); if (e.box) e.box.focus(); }

function save(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type })), a = make('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const csv = rows => rows.map(r => r.map(c => (/[",\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(',')).join('\n') + '\n';

/* Reads the chosen file and gives its text to use(text, name). The file stays on this computer. */
function onFile(id, errorId, use) {
  $(id).addEventListener('change', async function () {
    const f = this.files[0]; if (!f) return;
    say(errorId, '');
    try {
      if (f.size > 3e7) throw new Error('This file is too large.');
      use(await f.text(), f.name);
    } catch (e) { say(errorId, f.name + ': ' + e.message); }
    this.value = '';                                                       // the same file can be opened again
  });
}

/* ---------- 2. Stand ---------- */

/* type, English name, scientific name, code. The groups follow the plant functional types of CLM5. */
const SPECIES = [
  [0, 'Eastern hemlock', 'Tsuga canadensis', 'TSCA'], [0, 'Eastern white pine', 'Pinus strobus', 'PIST'], [0, 'Red pine', 'Pinus resinosa', 'PIRE'],
  [1, 'Red spruce', 'Picea rubens', 'PIRU'], [1, 'Balsam fir', 'Abies balsamea', 'ABBA'], [1, 'Northern white-cedar', 'Thuja occidentalis', 'THOC'], [1, 'Jack pine', 'Pinus banksiana', 'PIBA'], [1, 'Norway spruce', 'Picea abies', 'PIAB'],
  [2, 'Red maple', 'Acer rubrum', 'ACRU'], [2, 'Northern red oak', 'Quercus rubra', 'QURU'], [2, 'American beech', 'Fagus grandifolia', 'FAGR'], [2, 'Sugar maple', 'Acer saccharum', 'ACSA'], [2, 'Yellow birch', 'Betula alleghaniensis', 'BEAL'],
  [2, 'Black ash', 'Fraxinus nigra', 'FRNI'], [2, 'Green ash', 'Fraxinus pennsylvanica', 'FRPE'], [2, 'White ash', 'Fraxinus americana', 'FRAM'], [2, 'Eastern hophornbeam', 'Ostrya virginiana', 'OSVI'], [2, 'American elm', 'Ulmus americana', 'ULAM'], [2, 'Black cherry', 'Prunus serotina', 'PRSE'], [2, 'Norway maple', 'Acer platanoides', 'ACPL'],
  [3, 'Paper birch', 'Betula papyrifera', 'BEPA'], [3, 'Bigtooth aspen', 'Populus grandidentata', 'POGR'], [3, 'Quaking aspen', 'Populus tremuloides', 'POTR'], [3, 'Gray birch', 'Betula populifolia', 'BEPO'], [3, 'Balsam poplar', 'Populus balsamifera', 'POBA']
];
const letters = s => s.toLowerCase().replace(/[^a-z]/g, '');
const KNOWN = {};
SPECIES.forEach(s => [s[1], s[2], s[3]].forEach(n => { KNOWN[letters(n)] = s[0]; }));

const EXAMPLE = [[200, 30], [300, 20], [200, 22], [50, 20]];               // trees per hectare, mean DBH
let list = null;                                                            // tree list of the user: { name, trees: [{ s, d, w }], perHa, types: { species: type } }

M.TYPES.forEach(function (t, i) {
  const box = (id, v, name) => make('input', { className: 'form-input', type: 'number', step: 'any', min: '0', id: id + i, value: String(v), 'aria-label': name + ', ' + t.name });
  $('stand-table').tBodies[0].append(row('td', [t.name, box('trees-', EXAMPLE[i][0], 'Trees per hectare'), box('dbh-', EXAMPLE[i][1], 'Mean DBH in cm')]));
});
$('stand-table').addEventListener('input', standNote);

/* The stand as groups of equal trees: [{ type, trees (per hectare), dbh }] */
function readStand() {
  if (!list) {
    const out = [];
    M.TYPES.forEach(function (t, i) {
      if (!(Number($('trees-' + i).value) > 0) && $('trees-' + i).validity.valid) return;
      out.push({ type: i, trees: num($('trees-' + i), 'Trees per hectare', 0, 50000), dbh: num($('dbh-' + i), 'Mean DBH', 1, 200) });
    });
    return out;
  }
  const area = list.perHa ? 0 : num($('list-area'), 'Area of the plot', 1, 1000000), classes = {};
  for (const t of list.trees) {
    const type = list.types[t.s];
    if (type === undefined) { const e = new Error('Please choose a plant functional type for every species.'); e.box = $('species-table').querySelector('select.open'); throw e; }
    const key = type + '/' + Math.floor(t.d / 5), w = list.perHa ? t.w : 10000 / area, c = classes[key] || (classes[key] = { type: type, trees: 0, sum: 0 });
    c.trees += w; c.sum += w * t.d * t.d;
  }
  return Object.keys(classes).map(k => ({ type: classes[k].type, trees: classes[k].trees, dbh: Math.sqrt(classes[k].sum / classes[k].trees) }));
}

function standNote() {
  let text = '';
  const same = !list && EXAMPLE.every((e, i) => Number($('trees-' + i).value) === e[0] && Number($('dbh-' + i).value) === e[1]);
  try {
    const p = params(), co = readStand(); let agb = 0, ba = 0, full = 0;
    for (const c of co) { const q = p.types[c.type]; agb += c.trees * M.treeAgb(q, c.dbh) / 10000; ba += c.trees * M.basalArea(c.dbh); full += c.trees * Math.pow(c.dbh / 25.4, p.general.sdiB) / q.sdiMax; }
    if (co.length) text = 'This stand has an AGB of ' + fmt(agb, 1) + ' kg/m² and a basal area of ' + fmt(ba, 1) + ' m²/ha.' + (full > 1.0005 ? ' It is denser than the highest density of the model (' + fmt(full * 100, 0) + '%): many trees will die in the first year.' : '');
  } catch (e) { text = list ? e.message : ''; }
  $('stand-note').textContent = (same ? 'Example numbers. Please replace them with your own. ' : '') + text;
}

function showList() {
  const table = $('species-table').tBodies[0];
  $('stand-by-type').hidden = !!list; $('stand-by-tree').hidden = !list; $('list-remove').hidden = !list; $('list-template').hidden = !!list;
  if (list) {
    const count = {}; list.trees.forEach(t => { count[t.s] = (count[t.s] || 0) + 1; });
    $('list-name').textContent = list.name + ': ' + fmt(list.trees.length, 0) + ' trees, ' + Object.keys(count).length + ' species';
    $('list-area-row').hidden = list.perHa;
    table.textContent = '';
    Object.keys(count).sort((a, b) => count[b] - count[a]).forEach(function (s) {
      const pick = make.apply(null, ['select', { className: 'form-select' + (list.types[s] === undefined ? ' open' : ''), 'aria-label': 'Plant functional type of ' + s }].concat(options((list.types[s] === undefined ? [['', 'Please choose']] : []).concat(M.TYPES.map((t, i) => [i, t.name])), list.types[s])));
      pick.addEventListener('change', function () { if (this.value === '') delete list.types[s]; else { list.types[s] = Number(this.value); this.classList.remove('open'); } standNote(); });
      table.append(row('td', [s, String(count[s]), pick]));
    });
  }
  standNote();
}

function readTrees(text, name) {
  const f = C.readCsv(text), s = C.column(f.names, /^species$/, /species/, /^name$|^tree_?name$/), d = C.column(f.names, /^dbh/, /dbh|diameter/), w = C.column(f.names, /per_?ha|per hectare|^tph/);
  if (s < 0 || d < 0) throw new Error('the file needs the columns species and dbh_cm.');
  const trees = [], types = {};
  f.rows.forEach(function (r, i) {
    const t = { s: r[s] || 'No name', d: f.number(r[d]), w: w < 0 ? 0 : f.number(r[w]) };
    if (!(t.d >= 1 && t.d <= 300)) throw new Error('line ' + (i + 2) + ': the DBH must be a number from 1 to 300 cm.');
    if (w >= 0 && !(t.w > 0)) throw new Error('line ' + (i + 2) + ': the trees per hectare must be a number above 0.');
    trees.push(t);
    if (KNOWN[letters(t.s)] !== undefined) types[t.s] = KNOWN[letters(t.s)];
  });
  if (!trees.length) throw new Error('there are no trees in the file.');
  return { name: name, trees: trees, perHa: w >= 0, types: types };
}
onFile('list-file', 'list-error', function (text, name) { list = readTrees(text, name); $('list-area').value = ''; showList(); });
$('list-area').addEventListener('input', standNote);
$('list-remove').addEventListener('click', function () { list = null; say('list-error', ''); showList(); });
$('list-template').addEventListener('click', () => save('tree_list_template.csv', 'species,dbh_cm,trees_per_ha\n', 'text/csv'));

/* ---------- 3. Climate and place ---------- */

let map = null, marker = null, own = null;                                  // own: climate file of the user, { name, data }
const WARM = 15.5;                                                          // coldest month (deg C) above which CLM5 has only tropical trees
const nasa = new Map();                                                     // 'lat,lon' -> promise of the NASA climate

function place() {
  const lat = $('lat').value.trim(), lon = $('lon').value.trim();
  return lat !== '' && lon !== '' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat: Number(lat), lon: Number(lon) } : null;
}
function nasaAt(p) {
  const key = p.lat + ',' + p.lon;
  if (!nasa.has(key)) {
    const q = C.nasaPower(p.lat, p.lon).catch(function () { nasa.delete(key); throw new Error('The NASA climate could not be read. Please check the internet connection and try again.'); });
    q.catch(() => {}); nasa.set(key, q);
  }
  return nasa.get(key);
}
const fromFile = () => document.querySelector('input[name=climate]:checked').value === 'file';

function climateText(c) {
  const n = c.t.length, sum = a => a.reduce((x, y) => x + y, 0);
  const coldest = Math.min(...MONTHS.map((_, m) => sum(c.t.filter((x, i) => i % 12 === m)) / n * 12));
  return c.first + ' to ' + c.last + ': mean temperature ' + fmt(sum(c.t) / n, 1) + ' °C, rain ' + fmt(sum(c.rain) / n * 12, 0) + ' mm per year.' +
    (coldest > WARM ? ' This place has no cool season. The four types are made for temperate and boreal forests, so the results are not reliable here.' : '');
}
/* Writes what is known about the climate, and starts reading it when a place is chosen */
async function climateNote() {
  const p = place(), note = $('climate-note');
  $('climate-save').hidden = true;
  if (fromFile()) { note.textContent = (own ? own.name + ', ' + climateText(own.data) + ' ' : '') + (p ? '' : 'Please choose the place on the map too: the model needs the length of the days there.'); return; }
  if (!p) { note.textContent = 'Click on the map, or type the latitude and the longitude.'; return; }
  note.textContent = 'Reading the climate of this place\u2026';
  let text, ok = false;
  try { text = 'NASA POWER, ' + climateText(await nasaAt(p)); ok = true; } catch (e) { text = e.message; }
  const now = place();
  if (now && now.lat === p.lat && now.lon === p.lon && !fromFile()) { note.textContent = text; $('climate-save').hidden = !ok; }
}
function setMarker(move) {
  const p = place();
  if (map && p) {
    if (!marker) marker = L.circleMarker([p.lat, p.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#123524', fillOpacity: 1, interactive: false }).addTo(map); else marker.setLatLng([p.lat, p.lon]);
    if (move) map.setView([p.lat, p.lon], Math.max(map.getZoom(), 3));
  } else if (marker) { marker.remove(); marker = null; }
}
['lat', 'lon'].forEach(id => $(id).addEventListener('change', function () { setMarker(true); climateNote(); }));
document.querySelectorAll('input[name=climate]').forEach(r => r.addEventListener('change', function () { $('own-climate').hidden = !fromFile(); climateNote(); }));

function startMap() {
  if (map) { map.invalidateSize(); return; }
  if (!window.L) { $('map').textContent = 'The map could not be loaded. Please type the latitude and the longitude.'; $('map').style.cssText = 'height:auto;padding:12px;background:none;'; return; }
  map = L.map('map', { zoomSnap: 0.25, minZoom: 0, maxZoom: 18, worldCopyJump: true, scrollWheelZoom: false, doubleClickZoom: false }).setView([25, 0], 0.75);
  const streets = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  const photo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri' });
  L.control.layers({ 'Streets': streets, 'Satellite': photo }, null, { position: 'topright' }).addTo(map);
  map.on('click', function (e) {
    const q = e.latlng.wrap();
    $('lat').value = Math.max(-90, Math.min(90, q.lat)).toFixed(3); $('lon').value = q.lng.toFixed(3);
    map.scrollWheelZoom.enable(); setMarker(false); climateNote();
  });
  map.on('mouseout', () => map.scrollWheelZoom.disable());                  // the page scrolls again when the pointer leaves the map
  setMarker(true);
}

const CLIMATE_COLUMNS = ['year', 'month', 'tmean_C', 'tmax_C', 'tmin_C', 'dewpoint_C', 'rain_mm', 'solar_MJ_m2_day'];
onFile('climate-file', 'climate-error', function (text, name) { own = { name: name, data: C.readClimate(text) }; climateNote(); });
$('climate-template').addEventListener('click', () => save('climate_template.csv', CLIMATE_COLUMNS.join(',') + '\n', 'text/csv'));
$('climate-save').addEventListener('click', async function () {
  const p = place(), c = await nasaAt(p);
  save('climate_' + p.lat + '_' + p.lon + '.csv', csv([CLIMATE_COLUMNS].concat(c.t.map((_, i) => [c.first + Math.floor(i / 12), i % 12 + 1].concat([c.t, c.tx, c.tn, c.td, c.rain, c.solar].map(a => +a[i].toFixed(2)))))), 'text/csv');
});
function sliders() {
  const t = Number($('dt').value), r = Number($('rain').value);
  $('dt-out').textContent = (t > 0 ? '+' : t < 0 ? '\u2212' : '') + Math.abs(t) + ' °C'; $('rain-out').textContent = (r > 0 ? '+' : r < 0 ? '\u2212' : '') + Math.abs(r) + '%';
}
['dt', 'rain'].forEach(id => $(id).addEventListener('input', sliders));
$('co2').addEventListener('change', function () { $('co2-row').hidden = !this.value; });

/* ---------- 4. Events ---------- */

const KINDS = [['harvest', 'Harvest'], ['planting', 'Planting'], ['insects', 'Insects'], ['wind', 'Wind'], ['fire', 'Fire']];
const TYPE_LIST = [[-1, 'All types']].concat(M.TYPES.map((t, i) => [i, t.name.replace(/ evergreen| deciduous/, '')]));       // short names, there is little room

function addEvent(e) {
  const pick = (list, chosen, name) => make.apply(null, ['select', { className: 'form-select', 'aria-label': name }].concat(options(list, chosen)));
  const kind = pick(KINDS, e.kind, 'Event'), year = make('input', { className: 'form-input', type: 'number', step: '1', value: String(e.year), 'aria-label': 'Year of the event' }), type = pick(TYPE_LIST, e.type, 'Type');
  const amount = make('input', { className: 'form-input', type: 'number', step: 'any', min: '0', value: String(e.amount) }), unit = make('span', {});
  const tr = row('td', [kind, year, type, make('span', { className: 'amount' }, amount, unit), make('button', { className: 'link-btn', type: 'button', title: 'Remove this event', 'aria-label': 'Remove this event' }, '\u00d7')]);
  function units() { const p = kind.value === 'planting'; unit.textContent = p ? '/ha' : '%'; amount.setAttribute('aria-label', p ? 'Trees per hectare' : kind.value === 'wind' ? 'Percent of the basal area' : 'Percent of the trees'); type.options[0].disabled = p; }
  kind.addEventListener('change', function () {
    const p = this.value === 'planting';
    if (p && type.value === '-1') type.value = '0';
    if (p !== (unit.textContent === '/ha')) amount.value = p ? '2000' : '30';
    units();
  });
  tr.lastChild.firstChild.addEventListener('click', function () { tr.remove(); eventNote(); });
  units(); $('event-table').tBodies[0].append(tr); eventNote();
}
function eventNote() {
  const none = !$('event-table').tBodies[0].rows.length;
  $('event-table').hidden = none;
  $('event-note').textContent = none ? 'Harvest, planting, insects, wind, fire' : '%: percent of the trees, for wind percent of the basal area';
}
eventNote();
$('event-add').addEventListener('click', () => addEvent({ kind: 'harvest', year: (Number($('first').value) || 2025) + 10, type: -1, amount: 30 }));

function readEvents(first, last) {
  return Array.from($('event-table').tBodies[0].rows).map(function (tr) {
    const box = tr.querySelectorAll('select, input'), kind = box[0].value, name = KINDS.find(k => k[0] === kind)[1];
    return { kind: kind, year: num(box[1], 'Year of the event ' + name, first, last, true), type: Number(box[2].value), amount: num(box[3], name + (kind === 'planting' ? ', trees per hectare' : ', percent'), 0, kind === 'planting' ? 50000 : 100) };
  }).sort((a, b) => a.year - b.year);
}

/* ---------- 5. Parameters ---------- */

/* base: the default values with the changes of the user. tune: the result of a calibration, { factors, types }, used on top of base:
   a new calibration starts from base again. A change in the window after a calibration makes the calibrated values the new base. */
const DEFAULT = M.defaultParams();
let base = M.defaultParams(), tune = null;
const params = () => (tune ? M.applyTuning(base, tune.factors, tune.types) : base);

const GROUPS = [
  ['Photosynthesis', ['lue', 'tStart', 'tLow', 'tHigh', 'tStop', 'g1', 'waterLow']],
  ['Respiration', ['rLeaf', 'rRoot', 'rWood', 'liveWood', 'resp']],
  ['Leaves and growth', ['sla', 'leafLife', 'reserve', 'woodShare']],
  ['Mortality and density', ['mort', 'sdiMax']],
  ['Size of a tree (DBH in cm, AGB in kg)', ['agbA', 'agbB', 'hMax', 'hB', 'crownA', 'crownMax', 'leafA', 'leafB', 'crootA', 'crootB', 'carbon']]
];
const SOURCES = {
  fit: ['Set with measured forests', '#about'], mod17: ['NASA MOD17', 'https://pypi.org/project/MOD17/'], lpj: ['LPJ-GUESS', 'https://doi.org/10.5194/bg-11-2027-2014'],
  clm: ['CLM5', 'https://escomp.github.io/CTSM/release-clm5.0/tech_note/index.html'], jenkins: ['Jenkins et al., 2003', 'https://doi.org/10.1093/forestscience/49.1.12'],
  fu: ['Zhang et al., 2004', 'https://doi.org/10.1029/2003WR002710'], reineke: ['Reineke, 1933', ''], usfs: ['US Forest Service', ''],
  inventory: ['Our inventory', 'inventory.html'], laser: ['Laser scans of our plots', 'inventory.html'], set: ['Set by us', '']
};
function source(key) {
  const s = SOURCES[key], a = s[1] ? make('a', { href: s[1] }, s[0]) : s[0];
  if (s[1] === '#about') toAbout(a, 'about-measured');
  return a;
}
/* A link to one part of the tab "About the model": closes the window of the parameters. The page goes to the part when the tab opens. */
let part = '';
function toAbout(a, id) { a.addEventListener('click', function () { if (!$('par-overlay').hidden) openWindow(false); part = id; }); }
document.addEventListener('pagetab', function (e) { if (e.detail.tab === 'about' && part) { $(part).scrollIntoView(); part = ''; } });

const changed = () => { const p = params(); let n = 0; for (const k in M.PARAMETERS) p.types.forEach((t, i) => { if (Math.abs(t[k] - DEFAULT.types[i][k]) > 1e-9) n++; }); return n; };
function wrongOrder(p) {
  for (let i = 0; i < p.types.length; i++) {
    const t = p.types[i];
    if (!(t.tStart < t.tLow && t.tLow <= t.tHigh && t.tHigh < t.tStop)) return NAMES[i] + ': the four temperatures must rise from the start to the stop of photosynthesis.';
  }
  return '';
}
function parText() {
  const n = changed(), text = n ? n + (n === 1 ? ' value differs' : ' values differ') + ' from the default' + (tune ? ' (calibrated)' : '') + '.' : 'Default values for every type, with their source.';
  $('par-text').textContent = text; $('cal-par-text').textContent = n ? text : 'Default values.'; $('par-default').disabled = !n;
  standNote();
}
function fillWindow() {
  const p = params(), t = $('par-table'); t.textContent = '';
  t.append(make('thead', {}, row('th', ['Parameter', 'Unit'].concat(M.TYPES.map(x => x.name), 'Source'))));
  const body = make('tbody', {}); t.append(body);
  GROUPS.forEach(function (g) {
    body.append(make('tr', { className: 'group' }, make('td', { colSpan: 7 }, g[0])));
    g[1].forEach(function (key) {
      const m = M.PARAMETERS[key];
      body.append(row('td', [m[0], m[1]].concat(M.TYPES.map(function (x, i) {
        const off = key === 'leafLife' && !x.evergreen, v = p.types[i][key], d = DEFAULT.types[i][key], box = make('input', { className: 'form-input' + (Math.abs(v - d) > 1e-9 ? ' changed' : ''), type: 'number', step: 'any', value: short(v), disabled: off, title: 'Default: ' + short(d), 'aria-label': m[0] + ', ' + x.name });
        box.addEventListener('change', function () {
          say('par-window-error', '');
          try {
            const now = num(this, m[0], m[3], m[4]), b = params();
            base = { general: b.general, types: b.types.map(q => Object.assign({}, q)) }; tune = null; base.types[i][key] = now;
            this.classList.toggle('changed', Math.abs(now - d) > 1e-9); say('par-window-error', wrongOrder(base)); parText();
          } catch (e) { problem('par-window-error', e); }
        });
        return box;
      }), source(m[5]))));
    });
  });
}
function openWindow(on) {
  $('par-overlay').hidden = !on; document.body.style.overflow = on ? 'hidden' : '';
  if (on) { say('par-window-error', ''); fillWindow(); $('par-close').focus(); } else $('par-open').focus();
}
function defaults() { base = M.defaultParams(); tune = null; parText(); }
$('par-open').addEventListener('click', () => openWindow(true));
$('par-close').addEventListener('click', () => openWindow(false));
$('par-overlay').addEventListener('click', function (e) { if (e.target === this) openWindow(false); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('par-overlay').hidden) openWindow(false); });
$('par-reset').addEventListener('click', function () { defaults(); say('par-window-error', ''); fillWindow(); });
$('par-default').addEventListener('click', defaults);

/* Only the values that differ from the default are saved: { lue: [four values], ... } */
function packParams() {
  const p = params(), o = {};
  for (const k in M.PARAMETERS) if (p.types.some((t, i) => Math.abs(t[k] - DEFAULT.types[i][k]) > 1e-9)) o[k] = p.types.map(t => +t[k].toPrecision(10));
  return o;
}
function unpackParams(o) {
  const p = M.defaultParams();
  for (const k in o || {}) {
    const m = Object.prototype.hasOwnProperty.call(M.PARAMETERS, k) && M.PARAMETERS[k];
    if (!m || !Array.isArray(o[k]) || o[k].length !== p.types.length || !o[k].every(v => typeof v === 'number' && v >= m[3] && v <= m[4])) throw new Error('the values of "' + k + '" are not valid.');
    p.types.forEach((t, i) => { t[k] = o[k][i]; });
  }
  const wrong = wrongOrder(p); if (wrong) throw new Error(wrong);
  return p;
}

/* ---------- 6. Simulation ---------- */

const END = 2100;                                                           // the scenarios end in this year

/* Everything the model needs, from the form. lastYear: end of the simulation for a comparison with measurements */
async function readSetup(lastYear) {
  const wrong = wrongOrder(base); if (wrong) throw new Error(wrong);
  const first = num($('first'), 'First year', 1500, 2500, true), years = lastYear ? lastYear - first + 1 : num($('years'), 'Number of years', 1, 300, true), end = first + years - 1;
  const cohorts = readStand(), events = readEvents(first, lastYear ? 9999 : end).filter(e => e.year <= end);
  if (!cohorts.length && !events.some(e => e.kind === 'planting')) { const e = new Error('Please give the trees per hectare and the mean DBH of at least one type.'); e.box = $('trees-0'); throw e; }
  const at = place(), scenario = $('future').value, fixed = $('co2').value ? num($('co2-value'), 'CO2', 150, 2000) : 0;
  if (!at) { const e = new Error('Please choose the place of the stand on the map.'); e.box = $('lat'); throw e; }
  if (fromFile() && !own) throw new Error('Please upload your climate file, or choose NASA POWER.');
  const measured = fromFile() ? Object.assign({ lat: at.lat }, own.data) : await nasaAt(at);
  if (first < measured.first) { const e = new Error('The climate data start in ' + measured.first + '. Please choose ' + measured.first + ' or a later first year.'); e.box = $('first'); throw e; }
  const co2 = await C.co2Table().catch(() => { throw new Error('The CO2 data could not be read. Please check the internet connection and try again.'); });
  let change = null;
  if (scenario && end > measured.last) {
    if (end > END) { const e = new Error('The scenarios end in ' + END + '. Please choose fewer years, or "No change".'); e.box = $('years'); throw e; }
    const near = await C.climateChange(at.lat, at.lon).catch(() => { throw new Error('The climate change data could not be read. Please check the internet connection and try again.'); });
    if (!near) throw new Error('There are no climate projections for this place. Please choose a place on land, or "No change".');
    change = near(scenario);
  }
  const dt = Number($('dt').value), rain = Number($('rain').value);
  const climate = M.buildClimate(measured, { first: first, years: years, change: change, dt: dt, rain: 1 + rain / 100, co2: fixed ? () => fixed : co2(scenario) });
  const loop = Math.min(30, measured.last - measured.first + 1), from = fromFile() ? own.name : 'NASA POWER';
  let text = 'Climate: ' + from + (end <= measured.last ? '.' : (first <= measured.last ? ' until ' + measured.last + '. After that' : '.') + (first <= measured.last ? ' the' : ' The') + ' years ' + (measured.last - loop + 1) + ' to ' + measured.last + ' are repeated' + (scenario ? ', with the change of ' + $('future').selectedOptions[0].textContent.split(' ')[0] : '') + '.');
  if (dt || rain) text += ' All years: temperature ' + $('dt-out').textContent + ', rain ' + $('rain-out').textContent + '.';
  const types = M.TYPES.map((t, i) => i).filter(i => cohorts.some(c => c.type === i) || events.some(e => e.kind === 'planting' && e.type === i));
  return { cohorts: cohorts, events: events, first: first, years: years, climate: climate, text: text, types: types };
}
const simulate = (s, p, monthly) => M.simulate({ cohorts: s.cohorts, events: s.events, years: s.years, climate: M.prepareClimate(s.climate, p.general), params: p, monthly: monthly });

let last = null;                                                            // the setup and the result on the screen
$('run').addEventListener('click', async function () {
  say('run-error', ''); this.disabled = true; this.textContent = 'Running\u2026';
  try {
    const s = await readSetup();
    last = Object.assign({ result: simulate(s, params(), true) }, s);
    $('no-results').hidden = true; $('results').hidden = false; $('show-row').hidden = false;
    const show = $('show'), old = show.value; show.textContent = '';
    show.append(...options([['', 'All years']].concat(Array.from({ length: s.years }, (_, y) => [s.first + y, 'Months of ' + (s.first + y)]))));
    show.value = old; if (show.selectedIndex < 0) show.value = '';
    draw();
    if (window.matchMedia('(max-width: 1080px)').matches) $('results').parentNode.scrollIntoView();         // one column: the results are far below the button
  } catch (e) { problem('run-error', e); }
  this.disabled = false; this.textContent = 'Run simulation';
});

/* ---------- 7. Results ---------- */

const charts = {};
/* Thin vertical lines in the years of the events; the first chart names them */
const eventLines = { id: 'eventLines', afterDatasetsDraw: function (chart) {
  const marks = chart.$marks || [], g = chart.ctx, a = chart.chartArea;
  g.save(); g.strokeStyle = '#7b877f'; g.setLineDash([3, 3]); g.lineWidth = 1; g.fillStyle = '#55625a'; g.font = "13px 'Source Sans 3', Arial, sans-serif";
  marks.forEach(function (m, i) {
    const x = chart.scales.x.getPixelForValue(m.at); g.beginPath(); g.moveTo(x, a.top); g.lineTo(x, a.bottom); g.stroke();
    if (chart.canvas.id === 'c-agb') { const right = x + 70 > a.right; g.textAlign = right ? 'right' : 'left'; g.fillText(m.name, x + (right ? -5 : 5), a.top + 12 + (i % 3) * 15); }
  });
  g.restore();
} };
/* Years on the axis in steps of 1, 2, 5, 10 ..., as many as there is room for */
function yearTicks(axis) {
  const l = axis.chart.data.labels, first = Number(l[0]);
  if (!first || l.length < 6) return;
  const room = Math.max(2, Math.floor(axis.width / 58)), step = [1, 2, 5, 10, 20, 50, 100].find(s => l.length / s <= room) || 200;
  axis.ticks = axis.ticks.filter(t => (first + t.value) % step === 0);
}
function lines(id, labels, sets, digits, marks) {
  if (!window.Chart) return;
  const data = { labels: labels, datasets: sets.map(s => ({ label: s.name, data: s.data, borderColor: s.color, backgroundColor: s.color, borderWidth: s.color === INK ? 2.5 : 2, borderDash: s.dash || [], pointRadius: labels.length < 3 ? 3 : 0, pointHoverRadius: 4 })) };
  if (!charts[id]) charts[id] = new Chart($(id), { type: 'line', data: { labels: [], datasets: [] }, plugins: [eventLines], options: {
    animation: false, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ' ' + c.dataset.label + ': ' + fmt(c.parsed.y, c.chart.$digits) } } },
    scales: { x: { grid: { display: false }, afterBuildTicks: yearTicks, ticks: { maxRotation: 0, autoSkipPadding: 12 } }, y: { beginAtZero: true, grid: { color: K.grid }, border: { display: false }, ticks: { maxTicksLimit: 6 } } }
  } });
  const c = charts[id]; c.$digits = digits; c.$marks = marks || []; c.data = data; c.update();
}
function legend(id, items) {
  $(id).textContent = '';
  items.forEach(function (k) { const i = make('i', { className: k.dot ? 'dot' : '' }); i.style.background = k.color; if (k.dash) i.style.background = 'repeating-linear-gradient(90deg,' + k.color + ' 0 6px,transparent 6px 10px)'; $(id).append(make('li', {}, i, k.name)); });
}

const present = r => { const on = M.TYPES.map((t, i) => i).filter(i => r.start.trees[i] > 0 || r.yearly.trees[i].some(x => x > 0)); return on.length > 1 ? on.concat(ALL) : on; };
function draw() {
  const r = last.result, year = $('show').value, from = year ? (Number(year) - r.first) * 12 : 0, on = present(r);
  const labels = year ? MONTHS : Array.from({ length: r.years }, (_, y) => String(r.first + y));
  const get = (v, j) => (year ? Array.from(r.monthly[v][j].slice(from, from + 12)) : Array.from(r.yearly[v][j]));
  const marks = year ? [] : last.events.map(e => ({ at: e.year - r.first, name: KINDS.find(k => k[0] === e.kind)[1] }));
  legend('legend', on.map(j => ({ name: NAMES[j], color: COLORS[j] })));
  ['agb', 'lai', 'dbh', 'height', 'trees', 'ba'].forEach(v => lines('c-' + v, labels, on.map(j => ({ name: NAMES[j], color: COLORS[j], data: get(v, j) })), v === 'agb' ? 2 : VARIABLES[v].digits, marks));
  lines('c-flux', labels, [{ name: 'GPP', color: INK, data: get('gpp', ALL) }, { name: 'NPP', color: INK, dash: [6, 4], data: get('npp', ALL) }], 0, marks);
  $('t-flux').textContent = 'GPP (line) and NPP (dashes), all types (g C/m² per ' + (year ? 'month' : 'year') + ')';
  $('t-lai').textContent = year ? 'Leaf area index' : 'Leaf area index, highest month';
  $('climate-years').textContent = last.text + (year ? '' : ' AGB, DBH, height, trees, and basal area are the values at the end of each year.');
  const t = $('summary'), end = r.years - 1; t.textContent = '';
  t.append(make('thead', {}, row('th', ['', String(r.first)].concat(end ? [String(r.first + end)] : []))));
  const body = make('tbody', {}); t.append(body);
  ['agb', 'ba', 'trees', 'dbh', 'height', 'lai', 'gpp', 'npp'].forEach(v => body.append(row('td', [titled(v)].concat([0].concat(end ? [end] : []).map(y => fmt(r.yearly[v][ALL][y], VARIABLES[v].digits))))));
}
$('show').addEventListener('change', draw);

const COLUMNS = ['agb', 'ba', 'dbh', 'height', 'trees', 'lai', 'gpp', 'npp'], r4 = x => +x.toFixed(4), plain = NAMES.map(n => n.replace(',', ''));       // no comma in the files
$('save-years').addEventListener('click', function () {
  const r = last.result, on = present(r).filter(j => j !== ALL).concat(ALL), out = [['year', 'type'].concat(COLUMNS.map(v => VARIABLES[v].col), ['dead_trees_agb_kg_m2', 'harvested_agb_kg_m2', 'respiration_gC_m2'])];
  for (let y = 0; y < r.years; y++) on.forEach(j => out.push([r.first + y, plain[j]].concat(COLUMNS.map(v => r4(r.yearly[v][j][y])), j === ALL ? [r4(r.yearly.dead[y]), r4(r.yearly.cut[y]), r4(r.yearly.resp[y])] : ['', '', ''])));
  save('simulation_years.csv', csv(out), 'text/csv');
});
$('save-months').addEventListener('click', function () {
  const r = last.result, on = present(r).filter(j => j !== ALL).concat(ALL), out = [['year', 'month', 'type'].concat(COLUMNS.map(v => VARIABLES[v].col))];
  for (let i = 0; i < r.years * 12; i++) on.forEach(j => out.push([r.first + Math.floor(i / 12), i % 12 + 1, plain[j]].concat(COLUMNS.map(v => r4(r.monthly[v][j][i])))));
  save('simulation_months.csv', csv(out), 'text/csv');
});
$('save-climate').addEventListener('click', function () {
  const c = last.climate, out = [CLIMATE_COLUMNS.concat('co2_ppm', 'measured_year_used')];
  for (let i = c.lead; i < c.t.length; i++) out.push([c.year[i], c.month[i] + 1].concat([c.t, c.tx, c.tn, c.td, c.rain, c.solar].map(a => +a[i].toFixed(2)), +c.co2[i].toFixed(1), c.source[i]));
  save('simulation_climate.csv', csv(out), 'text/csv');
});

/* ---------- 8. Saved setups ---------- */

const FORMAT = 'DigiSylva stand model';
$('setup-save').addEventListener('click', function () {
  const v = id => $(id).value;
  save('forest_setup.json', JSON.stringify({
    format: FORMAT, version: 1, stand: M.TYPES.map((t, i) => ({ type: t.name, trees_per_ha: v('trees-' + i), dbh_cm: v('dbh-' + i) })), tree_list: list && Object.assign({ area_m2: v('list-area') }, list),
    climate: { source: fromFile() ? 'file' : 'nasa', latitude: v('lat'), longitude: v('lon'), future: v('future'), temperature: v('dt'), rain: v('rain'), file: own },
    co2: { choice: v('co2'), ppm: v('co2-value') }, events: Array.from($('event-table').tBodies[0].rows).map(tr => Array.from(tr.querySelectorAll('select, input')).map(b => b.value)),
    parameters: packParams(), first_year: v('first'), years: v('years')
  }, null, 1), 'application/json');
});
/* The text of a saved file as an object; anything that this page did not save is refused */
function readSaved(text) {
  let o; try { o = JSON.parse(text); } catch (e) { o = null; }
  if (!o || o.format !== FORMAT || o.version !== 1) throw new Error('this file was not saved by this page.');
  return o;
}
const text = x => (x === null || x === undefined || typeof x === 'object' ? '' : String(x));
function openSetup(o) {
  if (!Array.isArray(o.stand) || !o.climate || !o.co2 || !Array.isArray(o.events)) throw new Error('this is not a complete setup.');
  const p = unpackParams(o.parameters), series = ['t', 'tx', 'tn', 'td', 'rain', 'solar'], f = o.climate.file, l = o.tree_list;
  if (f && !(f.data && Number.isInteger(f.data.first) && Number.isInteger(f.data.last) && f.data.last >= f.data.first && series.every(k => Array.isArray(f.data[k]) && f.data[k].length === (f.data.last - f.data.first + 1) * 12 && f.data[k].every(Number.isFinite)))) throw new Error('the climate in this file is not complete.');
  if (l && !(Array.isArray(l.trees) && l.trees.length && l.trees.every(t => t.d >= 1 && t.d <= 300 && (!l.perHa || t.w > 0)))) throw new Error('the tree list in this file is not complete.');
  const put = (id, x) => { const b = $(id); b.value = text(x); if (b.tagName === 'SELECT' && b.selectedIndex < 0) b.selectedIndex = 0; };
  M.TYPES.forEach((t, i) => { const s = o.stand[i] || {}; put('trees-' + i, s.trees_per_ha); put('dbh-' + i, s.dbh_cm); });
  list = null;
  if (l) { list = { name: text(l.name), perHa: !!l.perHa, trees: l.trees.map(t => ({ s: text(t.s) || 'No name', d: Number(t.d), w: Number(t.w) || 0 })), types: {} }; list.trees.forEach(t => { const k = (l.types || {})[t.s]; if (Number.isInteger(k) && k >= 0 && k < ALL) list.types[t.s] = k; }); }
  put('list-area', l && l.area_m2);
  own = f ? { name: text(f.name), data: Object.assign({ first: f.data.first, last: f.data.last }, ...series.map(k => ({ [k]: f.data[k] }))) } : null;
  document.querySelector('input[name=climate][value=' + (o.climate.source === 'file' ? 'file' : 'nasa') + ']').checked = true; $('own-climate').hidden = !fromFile();
  put('lat', o.climate.latitude); put('lon', o.climate.longitude); put('future', o.climate.future); put('dt', o.climate.temperature); put('rain', o.climate.rain);
  put('co2', o.co2.choice); put('co2-value', o.co2.ppm); $('co2-row').hidden = !$('co2').value;
  $('event-table').tBodies[0].textContent = ''; eventNote();
  o.events.forEach(e => { if (Array.isArray(e) && KINDS.some(k => k[0] === e[0])) addEvent({ kind: e[0], year: text(e[1]), type: TYPE_LIST.some(t => String(t[0]) === e[2]) ? Number(e[2]) : -1, amount: text(e[3]) }); });
  put('first', o.first_year); put('years', o.years);
  base = p; tune = null; sliders(); showList(); parText(); setMarker(true); climateNote();
}
onFile('setup-file', 'setup-error', t => openSetup(readSaved(t)));
$('par-save').addEventListener('click', () => save('forest_parameters.json', JSON.stringify({ format: FORMAT, version: 1, parameters: packParams() }, null, 1), 'application/json'));
onFile('par-file', 'par-error', function (t) { base = unpackParams(readSaved(t).parameters); tune = null; parText(); });

/* ---------- 9. Calibration and validation ---------- */

const TUNABLE = [['lue', 'Light use efficiency', true], ['resp', 'Respiration', true], ['woodShare', 'Share of growth for wood', true], ['mort', 'Mortality', true], ['temp', 'Best temperature for growth', false], ['g1', 'Stomata in dry air (g1)', false]];
TUNABLE.forEach(t => $('cal-parameters').append(make('label', { className: 'opt' }, make('input', { type: 'checkbox', value: t[0], checked: t[2] }), t[1])));

let data = null, worker = null, compared = null;                            // data: [{ v, year, value }], measurements of the user

function readMeasurements(text) {
  const f = C.readCsv(text), n = f.names.slice(), year = C.column(n, /^year|^yr/, /year|date/), cols = {}, note = [];
  if (year < 0) throw new Error('the column year is missing.');
  n[year] = '';
  const patterns = { agb: /agb|biomass/, ba: /basal|^ba(_|$)/, dbh: /dbh|diam|qmd/, height: /height/, trees: /tree|stem|densit|per_?ha/, lai: /^lai|leaf_?area/, gpp: /gpp/, npp: /npp/ };
  for (const v in patterns) { const i = C.column(n, patterns[v]); if (i >= 0) { cols[v] = { i: i, by: 1 }; if (v === 'agb' && /mg|ton|(^|_)t_?(per)?_?ha/.test(n[i])) { cols[v].by = 0.1; note.push('The AGB was changed from Mg/ha to kg/m².'); } n[i] = ''; } }
  if (!Object.keys(cols).length) throw new Error('there is no column that the model can use. The template shows the names.');
  const out = [];
  f.rows.forEach(function (r, i) {
    const y = parseInt(r[year], 10);
    if (!(y >= 1500 && y <= 2500)) throw new Error('line ' + (i + 2) + ': the year is not a number.');
    for (const v in cols) {
      const cell = r[cols[v].i], x = f.number(cell); if (cell === undefined || cell === '' || /^(na|nan|null)$/i.test(cell)) continue;
      if (!Number.isFinite(x) || (x < 0 && v !== 'npp')) throw new Error('line ' + (i + 2) + ': the value of ' + VARIABLES[v].name + ' is not valid.');
      out.push({ v: v, year: y, value: x * cols[v].by });
    }
  });
  if (!out.length) throw new Error('there are no values in the file.');
  if (out.some(d => d.v === 'agb' && d.value > 100)) throw new Error('the AGB is too high for a forest. The unit is kg/m² (1 kg/m² = 10 Mg/ha).');
  return { rows: out, note: note.join(' ') };
}
onFile('data-file', 'data-error', function (t, name) {
  const d = readMeasurements(t), years = Array.from(new Set(d.rows.map(x => x.year))).sort((a, b) => a - b), vars = Object.keys(VARIABLES).filter(v => d.rows.some(x => x.v === v)), cut = Math.ceil(years.length * 2 / 3);
  data = d.rows; compared = null; $('comparison').hidden = true; $('cal-var-row').hidden = true; $('no-comparison').hidden = false;
  $('data-note').textContent = name + ': ' + vars.map(v => VARIABLES[v].name).join(', ') + ', ' + (years.length > 1 ? years.length + ' years from ' + years[0] + ' to ' + years[years.length - 1] : 'year ' + years[0]) + '. ' + d.note;
  $('cal-from').value = years[0]; $('cal-to').value = years[Math.max(0, cut - 1)]; $('val-from').value = years[cut] || ''; $('val-to').value = years[cut] ? years[years.length - 1] : '';
  calNote();
});
$('data-template').addEventListener('click', () => save('measurements_template.csv', ['year'].concat(COLUMNS.map(v => VARIABLES[v].col)).join(',') + '\n', 'text/csv'));

const span = id => { const a = $(id + '-from'), b = $(id + '-to'), name = id === 'cal' ? 'Years for calibration' : 'Years for validation'; if (a.value === '' && b.value === '') return null; const x = num(a, name, 1500, 2500, true), y = num(b, name, x, 2500, true); return [x, y]; };
const within = (d, s) => s && d.year >= s[0] && d.year <= s[1];
const chosen = () => Array.from($('cal-parameters').querySelectorAll('input:checked')).map(b => b.value);

/* Advice before a calibration: enough measurements for the number of parameters? */
function calNote() {
  const only = $('val-only').checked; let text = '';
  ['cal-from', 'cal-to'].forEach(id => { $(id).disabled = only; });
  $('cal-parameters').querySelectorAll('input').forEach(b => { b.disabled = only; });
  $('cal-start').textContent = only ? 'Start validation' : 'Start calibration';
  if (data && !only) {
    let s = null; try { s = span('cal'); } catch (e) { /* shown at the start */ }
    const d = data.filter(x => within(x, s)), vars = new Set(d.map(x => x.v)), n = chosen().length;
    if (d.length < n) text = 'You have ' + d.length + (d.length === 1 ? ' value' : ' values') + ' for ' + n + ' parameters. Please choose fewer parameters.';
    else if (vars.size === 1 && n > 2) text = 'With ' + VARIABLES[d[0].v].name + ' alone, different parameters can give the same result. One or two parameters are enough, or add more measurements, such as DBH, trees per hectare, or GPP.';
  }
  $('cal-note').textContent = text;
}
['val-only', 'cal-from', 'cal-to', 'cal-parameters'].forEach(id => $(id).addEventListener('change', calNote));

function busy(on) { $('cal-start').disabled = on; $('cal-stop').hidden = !on; $('cal-bar').hidden = !on; $('cal-bar').firstElementChild.style.width = '0'; }

$('cal-start').addEventListener('click', async function () {
  say('cal-error', '');
  try {
    if (!data) throw new Error('Please upload your measurements first.');
    const only = $('val-only').checked, cal = only ? null : span('cal'), val = span('val'), use = chosen();
    if (!only && !cal) throw new Error('Please give the years for calibration.');
    if (only && !val) throw new Error('Please give the years for validation.');
    if (!only && !use.length) throw new Error('Please choose at least one parameter.');
    if (cal && val && cal[0] <= val[1] && val[0] <= cal[1]) throw new Error('The years for calibration and for validation overlap. Please separate them.');
    const inCal = data.filter(d => within(d, cal)), inVal = data.filter(d => within(d, val)), used = inCal.concat(inVal);
    if (cal && !inCal.length) throw new Error('There are no measurements in the years for calibration.');
    if (only && !inVal.length) throw new Error('There are no measurements in the years for validation.');
    const early = Math.min(...used.map(d => d.year)), first = num($('first'), 'First year (tab Simulation)', 1500, 2500, true);
    if (early < first) throw new Error('Your measurements start in ' + early + ', but the simulation starts in ' + first + '. Please set the first year in the tab Simulation to ' + early + ' or earlier, with the stand of that year.');
    busy(true);
    const s = await readSetup(Math.max(...used.map(d => d.year)));
    if (only) { busy(false); $('cal-bar').hidden = true; compare(s, cal, val, null); return; }
    let best = null;
    const start = base, finish = function (stopped, result) {
      if (worker) { worker.terminate(); worker = null; }
      busy(false);
      if (!best) return;
      base = start; tune = { factors: best, types: s.types }; parText(); calNote(); compare(s, cal, val, best);
      $('cal-note').textContent = (stopped ? 'Stopped. The best values so far are in use, in both tabs.' : 'Finished after ' + fmt(result.runs, 0) + ' simulations. The new values are in use, in both tabs.') + ' ' + $('cal-note').textContent;
    };
    worker = new Worker(new URL('worker.js' + new URL(HERE).search, HERE));
    worker.onmessage = function (e) {
      best = e.data.tune;
      if (e.data.done) finish(false, e.data); else $('cal-bar').firstElementChild.style.width = Math.round(e.data.part * 100) + '%';
    };
    worker.onerror = function (e) { best = null; finish(); say('cal-error', 'The calibration did not work: ' + (e.message || 'this browser cannot run it') + '.'); };
    $('cal-stop').onclick = () => finish(true);
    worker.postMessage({ cohorts: s.cohorts, events: s.events, years: s.years, climate: s.climate, params: base, types: s.types, use: use, data: inCal });
  } catch (e) { busy(false); problem('cal-error', e); }
});

/* Shows the simulation with the present parameters next to the measurements */
function compare(s, cal, val, factors) {
  const r = simulate(s, params(), false), plain = factors ? simulate(s, base, false) : null, vars = Object.keys(VARIABLES).filter(v => data.some(d => d.v === v && (within(d, cal) || within(d, val))));
  compared = { r: r, plain: plain, cal: cal, val: val, factors: factors };
  $('no-comparison').hidden = true; $('comparison').hidden = false; $('cal-var-row').hidden = vars.length < 2;
  const old = $('cal-var').value; $('cal-var').textContent = ''; $('cal-var').append(...options(vars.map(v => [v, VARIABLES[v].name]))); if (vars.indexOf(old) >= 0) $('cal-var').value = old;
  drawComparison();
}
function drawComparison() {
  const v = $('cal-var').value, q = compared, r = q.r, V = VARIABLES[v], digits = V.digits || 0, at = (x, y) => x.yearly[v][ALL][y - r.first], rows = data.filter(d => d.v === v && d.year >= r.first && d.year < r.first + r.years);
  const groups = [{ name: 'Measured, calibration years', color: K.amber, rows: rows.filter(d => within(d, q.cal)) }, { name: 'Measured, validation years', color: K.blue, rows: rows.filter(d => within(d, q.val)) }, { name: 'Measured, not used', color: '#b9c2bb', rows: rows.filter(d => !within(d, q.cal) && !within(d, q.val)) }].filter(g => g.rows.length);
  legend('cal-legend', [{ name: 'Simulated', color: K.green }].concat(groups.map(g => ({ name: g.name, color: g.color, dot: true }))));
  $('t-time').textContent = titled(v) + (v === 'lai' ? ', highest month' : /pp$/.test(v) ? '' : ', end of each year');
  const dots = (g, f) => ({ label: g.name, type: 'scatter', data: g.rows.map(f), backgroundColor: g.color, borderColor: '#fff', borderWidth: 1.5, pointRadius: 5.5, pointHoverRadius: 7, showLine: false, clip: 8 });
  const tip = { callbacks: { title: () => '', label: c => (c.raw.year || c.raw.x) + ': ' + (c.raw.year ? 'measured ' + fmt(c.raw.x, digits) + ', simulated ' + fmt(c.raw.y, digits) : c.dataset.label.split(',')[0].toLowerCase() + ' ' + fmt(c.raw.y, digits)) } };
  const axis = (extra) => Object.assign({ type: 'linear', grid: { color: K.grid }, border: { display: false }, ticks: { maxTicksLimit: 7 } }, extra);
  if (window.Chart) {
    ['c-time', 'c-one'].forEach(id => { if (charts[id]) charts[id].destroy(); });
    charts['c-time'] = new Chart($('c-time'), { type: 'line', data: { datasets: groups.map(g => dots(g, d => ({ x: d.year, y: d.value }))).concat({ label: 'Simulated', data: Array.from({ length: r.years }, (_, y) => ({ x: r.first + y, y: r.yearly[v][ALL][y] })), borderColor: K.green, backgroundColor: K.green, borderWidth: 2.5, pointRadius: r.years < 3 ? 3 : 0, pointHoverRadius: 4 }) },
      options: { animation: false, maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: false }, plugins: { legend: { display: false }, tooltip: tip }, scales: { x: axis({ grid: { display: false }, min: r.first, max: r.first + Math.max(1, r.years - 1), ticks: { precision: 0, maxTicksLimit: 12, callback: x => String(x) } }), y: axis({ beginAtZero: true }) } } });
    const all = rows.map(d => d.value).concat(rows.map(d => at(r, d.year))), most = Math.max(1e-6, ...all.map(Math.abs)) * 1.04, step = [1, 2, 2.5, 5, 10].map(k => k * Math.pow(10, Math.floor(Math.log10(most / 5)))).find(k => most / k <= 6);
    const top = Math.ceil(most / step) * step, low = Math.floor(Math.min(0, ...all) / step) * step, ticks = { stepSize: step };
    charts['c-one'] = new Chart($('c-one'), { type: 'scatter', data: { datasets: groups.map(g => dots(g, d => ({ x: d.value, y: at(r, d.year), year: d.year }))).concat({ label: '1:1', data: [{ x: low, y: low }, { x: top, y: top }], showLine: true, borderColor: '#a9b5ab', borderDash: [5, 5], borderWidth: 1.5, pointRadius: 0, pointHitRadius: 0 }) },
      options: { animation: false, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: tip }, scales: { x: axis({ min: low, max: top, ticks: ticks, title: { display: true, text: 'Measured' } }), y: axis({ min: low, max: top, ticks: ticks, title: { display: true, text: 'Simulated' } }) } } });
  }
  const pairs = (x, s) => rows.filter(d => within(d, s)).map(d => [d.value, at(x, d.year)]), e = [M.errors(pairs(r, q.cal)), M.errors(pairs(r, q.val))], old = q.plain && M.errors(pairs(q.plain, q.cal)), u = V.unit ? ' (' + V.unit + ')' : '', dg = digits + 1;
  const t = $('error-table'); t.textContent = '';
  t.append(make('thead', {}, row('th', ['', 'Calibration', 'Validation'])), make('tbody', {}, ...[['Number of values', x => String(x.n)], ['RMSE' + u, x => fmt(x.rmse, dg)], ['Bias' + u, x => fmt(x.bias, dg)], ['R²', x => fmt(x.r2, 2)]].map(l => row('td', [l[0]].concat(e.map(x => (x ? l[1](x) : '\u2013')))))));
  if (old) t.tBodies[0].append(make('tr', {}, make('td', { colSpan: 3 }, 'RMSE before the calibration, same years: ' + fmt(old.rmse, dg))));
  $('cal-values').hidden = !q.factors;
  if (q.factors) {
    const b = $('tune-table'); b.textContent = '';
    b.append(make('thead', {}, row('th', ['Parameter', 'Change'])), make('tbody', {}, ...TUNABLE.filter(k => q.factors[k[0]] !== undefined).map(function (k) {
      const x = q.factors[k[0]], m = M.TUNE[k[0]], edge = m.shift ? Math.abs(x) > m.hi * 0.98 : x > m.hi * 0.97 || x < m.lo * 1.03;
      return row('td', [k[1], (m.shift ? (x < 0 ? '\u2212' : '+') + fmt(Math.abs(x), 1) + ' °C' : '\u00d7 ' + fmt(x, 2)) + (edge ? ' (at the limit)' : '')]);
    })));
  }
}
$('cal-var').addEventListener('change', drawComparison);

/* ---------- 10. Tables of the tab "About the model" ---------- */

function aboutTables() {
  const t = $('about-species'), g = $('about-general');
  if (t) t.append(make('thead', {}, row('th', ['Plant functional type', 'Species in our inventory'])), make('tbody', {}, ...M.TYPES.map((x, i) => row('td', [x.name, SPECIES.filter(s => s[0] === i).map((s, k) => (k ? s[1][0].toLowerCase() + s[1].slice(1) : s[1])).join(', ').replace(/american|norway/g, w => w[0].toUpperCase() + w.slice(1))]))));
  if (g) g.append(make('thead', {}, row('th', ['Value for all types', 'Number', 'Source'])), make('tbody', {}, ...Object.keys(M.GENERAL_VALUES).map(function (k) { const v = M.GENERAL_VALUES[k]; return row('td', [v[1], v[0] + (v[2] ? ' ' + v[2] : ''), source(v[3])]); })));
}
toAbout(document.querySelector('#stand-note ~ p a[href="#about"]'), 'about-types');

aboutTables(); sliders(); showList(); parText(); climateNote(); calNote();
document.addEventListener('pagetab', function (e) { if (e.detail.tab === 'simulation') startMap(); });       // the map needs a visible box; js/site.js sends the first event
})();
