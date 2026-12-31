/* ============================================================
   DigiSylva - stand model
   A simple process-based model of one forest stand, with a monthly time step.

   This file holds only the model, no page code: the page (page.js), the web
   worker of the calibration (worker.js), and Node (for tests) all load it.

   Units inside the model: carbon in kg per tree; GPP, NPP, and respiration in
   g C per m2; biomass (AGB) in kg of dry matter per m2; trees per hectare;
   DBH in cm; height in m.
   ============================================================ */

(function (root) {
'use strict';

const HA = 10000;                                      // m2 in a hectare
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const daysIn = (year, month) => (month === 1 && (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : DAYS[month]);

/* ---------- 1. Plant functional types and default parameters ---------- */

const TYPES = [
  { key: 'NET', name: 'Needleleaf evergreen, temperate', evergreen: true },
  { key: 'NEB', name: 'Needleleaf evergreen, boreal', evergreen: true },
  { key: 'BDT', name: 'Broadleaf deciduous, temperate', evergreen: false },
  { key: 'BDB', name: 'Broadleaf deciduous, boreal', evergreen: false }
];

/* Parameters of the types. key: [name, unit, values in the order of TYPES, lowest and highest value that the page accepts, source] */
const PARAMETERS = {
  lue:       ['Light use efficiency, highest', 'g C/MJ', [0.96, 0.67, 1.27, 1.5], 0.05, 6, 'fit'],
  tStart:    ['Day temperature at which photosynthesis starts', '\u00b0C', [-2, -4, -2, -4], -30, 20, 'lpj'],
  tLow:      ['Best day temperature, from', '\u00b0C', [15, 10, 15, 10], -10, 40, 'lpj'],
  tHigh:     ['Best day temperature, to', '\u00b0C', [25, 25, 25, 25], 0, 45, 'lpj'],
  tStop:     ['Day temperature at which photosynthesis stops', '\u00b0C', [38, 38, 38, 38], 10, 60, 'lpj'],
  g1:        ['Stomata: g1 of the Medlyn equation (a low value: the stomata close early in dry air)', '\u221akPa', [2.35, 2.35, 4.45, 4.45], 0.2, 20, 'clm'],
  waterLow:  ['Water limits photosynthesis when evaporation is below this share of the potential evaporation', '', [0.67, 0.67, 0.67, 0.67], 0.05, 1, 'fit'],
  rLeaf:     ['Respiration of leaves at 20 \u00b0C', 'g C per kg C and day', [6.04, 6.04, 7.78, 7.78], 0, 50, 'mod17'],
  rRoot:     ['Respiration of fine roots at 20 \u00b0C', 'g C per kg C and day', [5.19, 5.19, 5.19, 5.19], 0, 50, 'mod17'],
  rWood:     ['Respiration of living wood at 20 \u00b0C', 'g C per kg C and day', [3.97, 3.97, 3.71, 3.71], 0, 50, 'mod17'],
  liveWood:  ['Living wood, compared with the leaves', 'kg C per kg C', [0.182, 0.182, 0.203, 0.203], 0, 5, 'mod17'],
  resp:      ['Factor for all respiration of living parts', '', [1.31, 1.31, 1.49, 1.49], 0, 10, 'fit'],
  sla:       ['Leaf area per carbon in the leaves', 'm\u00b2/kg C', [15, 15, 24.7, 24.7], 2, 100, 'mod17'],
  leafLife:  ['Life span of leaves', 'years', [3, 4, 1, 1], 0.5, 20, 'fit'],
  reserve:   ['Carbon reserve of a healthy tree, compared with its leaves', 'kg C per kg C', [1.2, 1.2, 2, 2], 0.3, 10, 'set'],
  woodShare: ['Share of the growth for wood (the rest: fine roots)', '', [0.7, 0.7, 0.7, 0.7], 0, 0.98, 'clm'],
  mort:      ['Trees that die every year without a special reason', '%', [2, 2, 2, 2], 0, 50, 'clm'],
  sdiMax:    ['Highest density (trees with a DBH of 25.4 cm)', 'trees/ha', [1230, 1120, 700, 700], 100, 5000, 'inventory'],
  agbA:      ['AGB of a tree: a in ln(AGB) = a + b ln(DBH)', '', [-2.3541, -2.1884, -2.0807, -2.2311], -6, 2, 'inventory'],
  agbB:      ['AGB of a tree: b', '', [2.3794, 2.3315, 2.4015, 2.4354], 1.5, 3.5, 'inventory'],
  hMax:      ['Tree height: h in 1.3 + h (1 \u2212 exp(\u2212c DBH))', 'm', [36.1, 33.8, 31.3, 31.3], 3, 120, 'laser'],
  hB:        ['Tree height: c', '1/cm', [0.0253, 0.0253, 0.0253, 0.0253], 0.002, 0.3, 'laser'],
  crownA:    ['Crown area: a in a (DBH in m)^1.6', '', [150, 150, 250, 250], 10, 2000, 'lpj'],
  crownMax:  ['Crown area, largest', 'm\u00b2', [50, 50, 50, 50], 2, 500, 'lpj'],
  leafA:     ['Leaves, share of the AGB: a in exp(a + b / DBH)', '', [-2.9584, -2.9584, -4.0813, -4.0813], -10, 0, 'jenkins'],
  leafB:     ['Leaves, share of the AGB: b', '', [4.4766, 4.4766, 5.8816, 5.8816], -5, 30, 'jenkins'],
  crootA:    ['Coarse roots, compared with the AGB: a in exp(a + b / DBH)', '', [-1.5619, -1.5619, -1.6911, -1.6911], -10, 1, 'jenkins'],
  crootB:    ['Coarse roots, compared with the AGB: b', '', [0.6614, 0.6614, 0.8160, 0.8160], -5, 30, 'jenkins'],
  carbon:    ['Carbon in the biomass', 'kg C/kg', [0.491, 0.486, 0.483, 0.496], 0.3, 0.7, 'usfs']
};

/* Values that are the same for all types. key: [value, name, unit, source] */
const GENERAL_VALUES = {
  parShare:   [0.45, 'Share of the sunlight that plants can use', '', 'mod17'],
  k:          [0.5, 'Extinction of light in the crowns', '', 'mod17'],
  kn:         [0.3, 'Leaves in the shade are thinner: decrease of their mass per area', '', 'clm'],
  crownB:     [1.6, 'Crown area: power of the DBH', '', 'lpj'],
  spread:     [0.1, 'Differences in height between the trees of one group', '', 'set'],
  growthResp: [0.25, 'Respiration for growth, share of the NPP', '', 'mod17'],
  q10:        [2, 'Increase of the respiration of roots and wood for 10 \u00b0C', '', 'mod17'],
  acclim:     [0.024, 'Adaptation of respiration to the mean temperature of the year', '1/\u00b0C', 'clm'],
  acclimT:    [10, 'Mean temperature without this adaptation', '\u00b0C', 'set'],
  rootLife:   [1.43, 'Life span of fine roots', 'years', 'lpj'],
  starve:     [0.6, 'Mortality in one year of trees without any reserve', '', 'set'],
  growT:      [5, 'Months colder than this have no growth', '\u00b0C', 'set'],
  sdiB:       [1.605, 'Power of the DBH in the density of a stand', '', 'reineke'],
  co2Ref:     [370, 'CO2 for which the light use efficiency is valid', 'ppm', 'set'],
  vpdRef:     [0.65, 'Dry air (VPD) for which the light use efficiency is valid', 'kPa', 'mod17'],
  omega:      [2.6, 'Fu\u2019s equation of evaporation: this number gives the curve of Budyko', '', 'fu'],
  plantDbh:   [2, 'DBH of planted trees', 'cm', 'set']
};

/* { types: [{lue, ...} for each type], general: {...} } */
function defaultParams() {
  const general = {};
  for (const key in GENERAL_VALUES) general[key] = GENERAL_VALUES[key][0];
  const types = TYPES.map(function (t, i) {
    const p = { evergreen: t.evergreen };
    for (const key in PARAMETERS) p[key] = PARAMETERS[key][2][i];
    return p;
  });
  return { types: types, general: general };
}

/* ---------- 2. Size of a tree ---------- */

const treeAgb = (p, d) => Math.exp(p.agbA + p.agbB * Math.log(d));                    // kg of dry matter
const leafShare = (p, d) => Math.min(0.5, Math.exp(p.leafA + p.leafB / d));           // leaves, share of the AGB
const crootShare = (p, d) => Math.exp(p.crootA + p.crootB / d);                       // coarse roots, compared with the AGB
const treeHeight = (p, d) => 1.3 + p.hMax * (1 - Math.exp(-p.hB * d));
const leafTarget = (p, d) => p.carbon * treeAgb(p, d) * leafShare(p, d);              // kg C of all leaves of a tree
const woodCarbon = (p, d) => p.carbon * treeAgb(p, d) * (1 - leafShare(p, d) + crootShare(p, d));   // stem, branches, coarse roots
const crownArea = (p, d, g) => Math.min(p.crownMax, p.crownA * Math.pow(d / 100, g.crownB));   // m2
const basalArea = d => Math.PI / 40000 * d * d;                                       // m2

/* DBH of a tree after its wood (stem, branches, coarse roots) has grown by dw kg C */
function growDbh(p, d, dw) {
  const target = woodCarbon(p, d) + dw;
  for (let i = 0; i < 20; i++) {
    const b = treeAgb(p, d), f = leafShare(p, d), r = crootShare(p, d);
    const slope = p.carbon * (p.agbB * b / d * (1 - f + r) + b * ((f < 0.5 ? p.leafB * f : 0) - p.crootB * r) / (d * d));
    const step = (target - p.carbon * b * (1 - f + r)) / slope;
    d += step;
    if (Math.abs(step) < 1e-10 * d) break;
  }
  return d;
}

/* ---------- 3. Climate: everything that does not depend on the stand ---------- */

const satPressure = t => 610.7 * Math.exp(17.38 * t / (239 + t));                     // Pa

/* Limit of photosynthesis by the day temperature: 0 at a, 1 between b and c, 0 at d */
function tempLimit(t, a, b, c, d) {
  if (t <= a || t >= d) return 0;
  const low = 1 / (1 + Math.exp(2 * Math.log(1 / 0.99 - 1) / (a - b) * ((a + b) / 2 - t)));
  const high = 1 - 0.01 * Math.exp(Math.log(99) / (d - c) * (t - c));
  return Math.max(0, low * high);
}

/* Effect of CO2 (ppm) and dry air (VPD in kPa) on the light use efficiency, compared with the reference values.
   The stomata (g1) set the CO2 inside the leaf, and this CO2 sets how well the leaf uses the light. */
function airEffect(ca, vpd, t, g1, g) {
  const gamma = 42.75 * Math.exp(37830 * (t - 25) / (298.15 * 8.314 * (t + 273.15)));
  const use = function (c, d) { const ci = c * g1 / (g1 + Math.sqrt(Math.max(0.05, d))); return Math.max(0, ci - gamma) / (ci + 2 * gamma); };
  return use(ca, vpd) / use(g.co2Ref, g.vpdRef);
}

/* Share of the leaves of a deciduous tree that are present, mean of each month.
   Leaves open after enough warm days and take 30 days; they fall within 15 days when the days get short. */
function leafSeason(c, meanT) {
  const n = c.t.length, out = new Float64Array(n), rad = Math.PI / 180, crit = Math.exp(4.8 + 0.13 * meanT);
  const limit = 39300 / 3600, tanLat = Math.tan(Math.max(-89, Math.min(89, c.lat)) * rad), south = c.lat < 0;
  let leaf = 0, state = 'off', gdd = 0, before = -1, doy = 0;
  for (let i = 0; i < n; i++) {
    const nd = daysIn(c.year[i], c.month[i]); let sum = 0;
    if (c.month[i] === 0) doy = 0;
    for (let q = 0; q < nd; q++) {
      const x = (q + 0.5) / nd - 0.5, j = Math.max(0, Math.min(n - 1, i + (x < 0 ? -1 : 1)));
      const t = c.t[i] + (c.t[j] - c.t[i]) * Math.abs(x);
      doy++;
      const dec = -23.45 * Math.cos(2 * Math.PI * (doy + 10) / 365) * rad;
      const len = 24 / Math.PI * Math.acos(Math.max(-1, Math.min(1, -tanLat * Math.tan(dec))));
      const longer = south ? (doy > 172 && doy <= 355) : (doy <= 172 || doy > 355);    // the days get longer
      if (longer !== (before === 1)) { gdd = 0; before = longer ? 1 : 0; }
      if (state === 'off' && longer) { if (t > 0) gdd += t; if (gdd > crit) state = 'open'; }
      if (state === 'open') { leaf = Math.min(1, leaf + 1 / 30); if (leaf >= 1) state = 'on'; }
      if ((state === 'on' || state === 'open') && !longer && len < limit) state = 'fall';
      if (state === 'fall') { leaf = Math.max(0, leaf - 1 / 15); if (leaf <= 0) state = 'off'; }
      sum += leaf;
    }
    out[i] = sum / nd;
  }
  return out;
}

/* climate: { lat, lead, year[], month[] (0-11), t, tx, tn, td (deg C), rain (mm per month), solar (MJ per m2 and day), co2 (ppm) }.
   The first `lead` months are only used for the running means. */
function prepareClimate(c, g) {
  const n = c.t.length, F = () => new Float64Array(n);
  const o = { n: n, lead: c.lead || 0, lat: c.lat, year: c.year, month: c.month, t: c.t, days: F(), tDay: F(), vpd: F(), par: F(), pet: F(), rain: c.rain, water: F(), qLeaf: F(), qRoot: F(), co2: c.co2, solar: c.solar };
  let mean = 0;
  for (let i = 0; i < n; i++) {
    const d = o.days[i] = daysIn(c.year[i], c.month[i]), t = c.t[i];
    o.tDay[i] = t + 0.45 * (c.tx[i] - t);
    o.vpd[i] = Math.max(0, satPressure(o.tDay[i]) - satPressure(Math.min(c.td[i], t))) / 1000;     // kPa
    o.par[i] = g.parShare * c.solar[i] * d;
    o.pet[i] = Math.max(0, 0.0135 * (t + 17.8) * c.solar[i] / 2.45) * d;               // Hargreaves
    mean += t / n;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 11), b = Math.max(i, Math.min(n - 1, 11)); let r = 0, e = 0, m = 0;
    for (let j = a; j <= b; j++) { r += c.rain[j]; e += o.pet[j]; m += c.t[j]; }
    const x = r / Math.max(1, e);
    o.water[i] = 1 + x - Math.pow(1 + Math.pow(x, g.omega), 1 / g.omega);                          // Fu: evaporation / potential evaporation
    const adapt = Math.exp(-g.acclim * (m / (b - a + 1) - g.acclimT)), z = (c.t[i] - 20) / 10;
    o.qLeaf[i] = Math.pow(3.22 - 0.046 * c.t[i], z) * adapt * o.days[i];
    o.qRoot[i] = Math.pow(g.q10, z) * adapt * o.days[i];
  }
  o.leaves = leafSeason(c, mean);
  return o;
}

/* g C fixed per MJ of absorbed light, for each type and month */
function efficiency(b, params) {
  return params.types.map(function (p) {
    const e = new Float64Array(b.n);
    for (let i = 0; i < b.n; i++) e[i] = p.lue * tempLimit(b.tDay[i], p.tStart, p.tLow, p.tHigh, p.tStop) * airEffect(b.co2[i], b.vpd[i], b.tDay[i], p.g1, params.general) * Math.min(1, b.water[i] / p.waterLow);
    return e;
  });
}

/* The leaf area (m2 per m2) at which one more leaf costs as much carbon as it earns, for each type and year.
   Mean of the last five years. Leaves deeper in the canopy than this do not pay for themselves.
   Leaves in the shade are thinner: their mass per area decreases downward (kn). `thin` is the mass per area of
   the lowest leaves, compared with the mean of all leaves above and with them. */
function leafLimit(b, params, eff) {
  const g = params.general, years = Math.floor(b.n / 12);
  return params.types.map(function (p, j) {
    const gain = new Float64Array(years), cost = new Float64Array(years), out = new Float64Array(years);
    for (let y = 0; y < years; y++) for (let i = y * 12; i < y * 12 + 12; i++) {
      const on = p.evergreen ? 1 : b.leaves[i];
      gain[y] += eff[j][i] * b.par[i] * on; cost[y] += p.resp * p.rLeaf / p.sla * b.qLeaf[i] * on;
    }
    for (let y = 0; y < years; y++) {
      const a = Math.max(0, y - 4), n = y - a + 1; let up = 0, down = 0;
      for (let q = a; q <= y; q++) { up += gain[q] / n; down += cost[q] / n; }
      const thin = x => { const z = g.kn * x; return z < 1e-6 ? 1 : z / (Math.exp(z) - 1); };
      const net = x => g.k * up * Math.exp(-g.k * x) - thin(x) * (down + (1 + g.growthResp) * 1000 / (p.sla * p.leafLife));
      let lo = 0, hi = 15;
      if (net(0) <= 0) { out[y] = 0; continue; }
      for (let k = 0; k < 40; k++) { const x = (lo + hi) / 2; if (net(x) > 0) lo = x; else hi = x; }
      out[y] = lo;
    }
    return out;
  });
}

/* ---------- 4. The simulation ---------- */

const VARS = ['agb', 'lai', 'dbh', 'height', 'trees', 'ba', 'gpp', 'npp'];

/* s: { cohorts: [{type, trees, dbh}], climate: result of prepareClimate, params, events: [{kind, year, type, amount}], years, monthly }
   type is 0-3; in an event, type -1 means all types; amount is a percentage of the trees (wind: of the basal area), or trees per hectare for planting. */
function simulate(s) {
  const P = s.params.types, G = s.params.general, B = s.climate, lead = B.lead, years = s.years, nt = P.length;
  const eff = efficiency(B, s.params), limit = leafLimit(B, s.params, eff), growthShare = G.growthResp / (1 + G.growthResp), firstYear = B.year[lead];
  if (lead + years * 12 > B.n) throw new Error('The climate is shorter than the simulation.');

  const flux = { gpp: 0, resp: 0, litter: 0, dead: 0, harvest: 0, planted: 0 };       // kg C per hectare
  let deadAgb = 0, cutAgb = 0;                                                        // kg of dry matter per hectare
  let co = [];

  function newTree(type, trees, dbh) {
    const p = P[type], lt = leafTarget(p, dbh);
    return { type: type, n: trees, d: dbh, h: treeHeight(p, dbh), wood: woodCarbon(p, dbh), lt: lt, leaf: lt, act: p.evergreen ? lt : 0, on: 0, root: 0.5 * lt, store: p.reserve * lt,
      best: p.reserve * lt, full: lt, top: lt, ca: 0, u: 1, la: 0, fa: 0, gpp: 0, npp: 0 };
  }
  const treeCarbon = c => c.wood + c.act + c.root + c.store;
  const stock = () => co.reduce((a, c) => a + c.n * treeCarbon(c), 0);
  function kill(c, share, cut) {
    const n = c.n * share;
    if (!(n > 0)) return;
    c.n -= n;
    if (cut) { flux.harvest += n * treeCarbon(c); cutAgb += n * treeAgb(P[c.type], c.d); }
    else { flux.dead += n * treeCarbon(c); deadAgb += n * treeAgb(P[c.type], c.d); }
  }

  /* The two layers of the stand, once a year. Every tree takes the area of its crown. When the crowns need more
     than the whole area, the shorter trees go to the lower layer (u: share of a group in the upper layer).
     Then the leaves: a tree has the leaves of its size, but none that would be too deep in the shade. */
  function layers(y) {
    let sum = 0, above = 0;
    for (const c of co) { c.ca = c.n * crownArea(P[c.type], c.d, G) / HA; c.u = 1; sum += c.ca; }
    if (sum > 1) {
      const u = (c, z) => 1 / (1 + Math.exp((1 - c.h / z) / G.spread));
      let lo = 0.1, hi = 200;
      for (let k = 0; k < 50; k++) { const z = (lo + hi) / 2; let q = 0; for (const c of co) q += c.ca * u(c, z); if (q > 1) lo = z; else hi = z; }
      for (const c of co) c.u = u(c, hi);
    }
    for (const c of co) {
      const p = P[c.type]; c.full = leafTarget(p, c.d); c.top = Math.min(c.full, limit[c.type][y] * c.ca / c.n * HA / p.sla);
      above += c.u * c.n * c.top * p.sla / HA;                                          // leaf area of the upper layer
    }
    for (const c of co) {
      const p = P[c.type], low = Math.min(c.full, Math.max(0, limit[c.type][y] - above) * c.ca / c.n * HA / p.sla);
      c.lt = Math.max(0.1 * c.full, c.u * c.top + (1 - c.u) * low);
    }
  }

  /* Light of one month. fa: share of the light above the forest that a group absorbs */
  function shareLight() {
    let light = 1, low = 0;
    for (const c of co) {
      c.la = c.n * c.act * P[c.type].sla / HA; c.fa = 0;
      if (!(c.la > 0)) continue;
      c.fa = c.u * c.ca * (1 - Math.exp(-G.k * c.la / c.ca)); light -= c.fa; low += (1 - c.u) * c.la;
    }
    if (low > 1e-9) {
      const take = light * (1 - Math.exp(-G.k * low)) / low;
      for (const c of co) c.fa += take * (1 - c.u) * c.la;
    }
  }

  /* One month. fixed: the trees keep their size and number (used before the first year) */
  function month(i, fixed) {
    const share = B.leaves[i], warm = B.t[i] >= G.growT;
    for (const c of co) {                                                              // leaves of the deciduous types
      if (P[c.type].evergreen) continue;
      if (share > c.on) {
        if (c.on <= 0) c.leaf = Math.min(c.lt, 0.9 * c.store);
        const add = Math.min(c.leaf * (share - c.on), c.store);
        c.act += add; c.store -= add;
      } else if (share < c.on) {
        const fall = c.act * (1 - share / c.on);
        c.act -= fall; flux.litter += c.n * fall;
      }
      c.on = share;
    }
    shareLight();
    for (const c of co) {
      const p = P[c.type], perTree = c.n > 0 ? 1 / c.n : 0;
      const gpp = eff[c.type][i] * B.par[i] * c.fa * 10;                               // kg C per hectare (1 g/m2 = 10 kg/ha)
      let resp = p.resp * c.n * (p.rLeaf * c.act * B.qLeaf[i] + (p.rRoot * c.root + p.rWood * p.liveWood * c.leaf) * B.qRoot[i]) / 1000;
      let net = gpp - resp;
      const have = c.n * c.store;
      if (have + net < 0) { net = -have; resp = gpp + have; }                          // a tree cannot use more carbon than it has
      const grow = net > 0 ? net * growthShare : 0;
      c.store = Math.max(0, c.store + (net - grow) * perTree);
      c.gpp = gpp / 10; c.npp = (net - grow) / 10;                                     // g C per m2
      flux.gpp += gpp; flux.resp += resp + grow;

      const lostRoot = c.root / (12 * G.rootLife);
      c.root -= lostRoot; flux.litter += c.n * lostRoot;
      if (p.evergreen) { const old = c.act / (12 * p.leafLife); c.act -= old; flux.litter += c.n * old; }
      if (warm) {
        if (p.evergreen) {                                                             // new leaves first
          const add = Math.min(c.lt - c.act, Math.max(0, c.store - 0.3 * c.lt));
          if (add > 0) { c.act += add; c.store -= add; }
          c.leaf = c.act;
        }
        const extra = c.store - p.reserve * c.lt;
        if (extra > 0) {                                                               // then wood and fine roots
          c.store -= extra;
          c.root += (1 - p.woodShare) * extra;
          if (!fixed) {
            c.d = growDbh(p, c.d, p.woodShare * extra);
            c.wood = woodCarbon(p, c.d); c.h = treeHeight(p, c.d);
          } else flux.litter += c.n * p.woodShare * extra;
        }
      }
      if (c.store > c.best) c.best = c.store;
      if (!fixed) kill(c, 1 - Math.pow(1 - Math.min(99, p.mort) / 100, 1 / 12));
    }
  }

  /* At the end of a year: trees without reserves die, and a stand that is too dense gets thinner */
  function yearEnd() {
    for (const c of co) kill(c, G.starve * Math.max(0, 1 - c.best / c.lt));
    const load = () => co.reduce((a, c) => a + c.n * Math.pow(c.d / 25.4, G.sdiB) / P[c.type].sdiMax, 0);
    if (load() > 1) {
      const part = co.map(c => ({ w: 1.1 - c.u, x: c.n * Math.pow(c.d / 25.4, G.sdiB) / P[c.type].sdiMax }));
      let lo = 0, hi = 1;
      const left = q => part.reduce((a, v) => a + v.x * Math.exp(-q * v.w), 0);
      while (left(hi) > 1) hi *= 2;
      for (let k = 0; k < 60; k++) { const q = (lo + hi) / 2; if (left(q) > 1) lo = q; else hi = q; }
      co.forEach((c, j) => kill(c, 1 - Math.exp(-hi * part[j].w)));
    }
    for (const c of co) { c.best = 0; if (c.n < 0.01) kill(c, 1); }
    co = co.filter(c => c.n > 0);
  }

  /* Events happen at the start of their year */
  function runEvent(e) {
    if (e.kind === 'planting') {
      if (e.type < 0 || !(e.amount > 0)) return;
      const c = newTree(e.type, e.amount, G.plantDbh);
      c.on = 0; co.push(c); flux.planted += c.n * treeCarbon(c);
      return;
    }
    const hit = co.filter(c => e.type < 0 || c.type === e.type), share = Math.max(0, Math.min(100, e.amount)) / 100;
    if (!hit.length || !share) return;
    const tall = Math.max.apply(null, hit.map(c => c.h));
    const w = hit.map(c => (e.kind === 'wind' ? Math.pow(c.h / tall, 2) : e.kind === 'fire' ? 1 / c.d : 1));
    const size = hit.map(c => c.n * (e.kind === 'wind' ? basalArea(c.d) : 1)), all = size.reduce((a, x) => a + x, 0);
    const killed = q => size.reduce((a, x, j) => a + x * Math.min(1, q * w[j]), 0);
    let lo = 0, hi = 1 / Math.min.apply(null, w);
    for (let k = 0; k < 60; k++) { const q = (lo + hi) / 2; if (killed(q) < share * all) lo = q; else hi = q; }
    hit.forEach((c, j) => kill(c, Math.min(1, hi * w[j]), e.kind === 'harvest'));
    co = co.filter(c => c.n > 1e-9);
  }

  /* Results: for every variable one list for each type, then one for all types together */
  const nv = VARS.length, table = n => VARS.map(() => Array.from({ length: nt + 1 }, () => new Float64Array(n)));
  const byYear = table(years), byMonth = s.monthly === false ? null : table(years * 12);
  const dead = new Float64Array(years), cut = new Float64Array(years), resp = new Float64Array(years);
  const named = t => { const o = {}; VARS.forEach((v, k) => { o[v] = t[k]; }); return o; };
  const now = new Float64Array(nv * (nt + 1));
  function look() {                                                                     // the stand as it is now, in the order of VARS
    now.fill(0);
    for (const c of co) {
      const p = P[c.type], agb = c.n * treeAgb(p, c.d) / HA, lai = c.n * c.act * p.sla / HA, ba = c.n * basalArea(c.d);
      for (let q = 0; q < 2; q++) {
        const j = (q ? nt : c.type) * nv;
        now[j] += agb; now[j + 1] += lai; now[j + 2] += c.n * c.d; now[j + 3] += c.n * c.h; now[j + 4] += c.n; now[j + 5] += ba; now[j + 6] += c.gpp; now[j + 7] += c.npp;
      }
    }
    for (let j = 0; j < now.length; j += nv) if (now[j + 4] > 0) { now[j + 2] /= now[j + 4]; now[j + 3] /= now[j + 4]; }
  }

  /* Start. The first year runs three times with trees of a fixed size, so that leaves, roots, and reserves fit the climate */
  for (const c of s.cohorts) if (c.trees > 0 && c.dbh > 0) co.push(newTree(c.type, c.trees, c.dbh));
  const events = (s.events || []).slice();
  if (co.length) for (let k = 0; k < 3; k++) { layers(lead / 12); for (let m = 0; m < 12; m++) month(lead + m, true); }
  for (const c of co) c.best = 0;
  for (const v in flux) flux[v] = 0;
  look();
  const start = named(VARS.map((v, k) => Array.from({ length: nt + 1 }, (_, j) => now[j * nv + k])));
  const stock0 = stock();

  let i = lead;
  for (let y = 0; y < years; y++) {
    const d0 = deadAgb, c0 = cutAgb, r0 = flux.resp;
    events.filter(e => e.year === firstYear + y).forEach(runEvent);
    layers(lead / 12 + y);
    for (let m = 0; m < 12; m++, i++) {
      month(i, false);
      if (m === 11) yearEnd();
      look();
      for (let k = 0; k < nv; k++) for (let j = 0; j <= nt; j++) {
        const x = now[j * nv + k], a = byYear[k][j];
        if (byMonth) byMonth[k][j][y * 12 + m] = x;
        if (k > 5) a[y] += x; else if (k !== 1 || x > a[y]) a[y] = x;                  // GPP and NPP: sum; LAI: highest month; others: end of the year
      }
    }
    dead[y] = (deadAgb - d0) / HA; cut[y] = (cutAgb - c0) / HA; resp[y] = (flux.resp - r0) / 10;
  }
  const change = stock() - stock0, sum = flux.gpp - flux.resp - flux.litter - flux.dead - flux.harvest + flux.planted;
  return { first: firstYear, years: years, start: start, yearly: Object.assign(named(byYear), { dead: dead, cut: cut, resp: resp }), monthly: byMonth && named(byMonth), balance: { change: change, sum: sum, error: change - sum, flux: Object.assign({}, flux) } };
}

/* ---------- 5. Climate of the simulated years ---------- */

/* measured: { lat, first, t, tx, tn, td, rain, solar } with complete years from January of `first`.
   o: { first, years, change(year, month) -> {t, p, h} or null, dt (deg C), rain (factor), co2(year) -> ppm }.
   Years after the measured ones repeat the last measured years (up to 30), with the change of the climate added. */
function buildClimate(measured, o) {
  const have = Math.floor(measured.t.length / 12), last = measured.first + have - 1, loop = Math.min(30, have);
  const names = ['t', 'tx', 'tn', 'td', 'rain', 'solar', 'co2'], c = { lat: measured.lat, lead: 12, year: [], month: [], source: [] };
  names.forEach(v => { c[v] = []; });
  if (o.first < measured.first) throw new Error('The climate starts in ' + measured.first + '.');
  for (let y = o.first - 1; y < o.first + o.years; y++) {
    const w = y < measured.first ? measured.first : y > last ? last - loop + 1 + ((y - last - 1) % loop) : y;      // the measured year in use
    for (let m = 0; m < 12; m++) {
      const j = (w - measured.first) * 12 + m;
      let t = measured.t[j], d = 0, rain = measured.rain[j], rh = Math.min(1, satPressure(Math.min(measured.td[j], t)) / satPressure(t));
      if (o.change && y > last) {
        const a = o.change(y, m), b = o.change(w, m);
        d = a.t - b.t; rain *= a.p / b.p; rh = Math.max(0.05, Math.min(1, rh + (a.h - b.h) / 100));
      }
      d += o.dt || 0; rain *= o.rain === undefined ? 1 : o.rain; t += d;
      const e = Math.log(rh * satPressure(t) / 610.7);
      c.year.push(y); c.month.push(m); c.source.push(w);
      c.t.push(t); c.tx.push(measured.tx[j] + d); c.tn.push(measured.tn[j] + d); c.td.push(239 * e / (17.38 - e));
      c.rain.push(rain); c.solar.push(measured.solar[j]); c.co2.push(o.co2(y));
    }
  }
  return c;
}

/* ---------- 6. Comparison with measurements, and calibration ---------- */

/* pairs: [measured, simulated]. R2 = 1 - sum of the squared errors / variation of the measured values */
function errors(pairs) {
  const n = pairs.length;
  if (!n) return null;
  let mean = 0, bias = 0, se = 0, all = 0;
  for (const p of pairs) mean += p[0] / n;
  for (const p of pairs) { bias += (p[1] - p[0]) / n; se += (p[1] - p[0]) * (p[1] - p[0]); all += (p[0] - mean) * (p[0] - mean); }
  return { n: n, rmse: Math.sqrt(se / n), bias: bias, r2: n > 2 && all > 0 ? 1 - se / all : NaN };
}

/* What the calibration can change: a factor between lo and hi (searched as its logarithm), or a shift in degrees C.
   sd: how uncertain the default value is, before any measurement (0.3 = about 30%) */
const TUNE = {
  lue: { lo: 0.4, hi: 2.5, sd: 0.3 }, resp: { lo: 0.3, hi: 3, sd: 0.4 }, woodShare: { lo: 0.5, hi: 1.5, sd: 0.15 }, mort: { lo: 0.1, hi: 6, sd: 0.7 },
  temp: { lo: -8, hi: 8, sd: 3, shift: true }, g1: { lo: 0.4, hi: 2.5, sd: 0.3 }
};

/* Parameters after the calibration. tune: {lue: 1.1, temp: -2, ...}; types: the types that change */
function applyTuning(params, tune, types) {
  return { general: params.general, types: params.types.map(function (p, i) {
    const q = Object.assign({}, p);
    if (types.indexOf(i) < 0) return q;
    for (const key in tune) {
      if (key === 'temp') ['tStart', 'tLow', 'tHigh', 'tStop'].forEach(function (k) { q[k] = p[k] + tune.temp; });
      else q[key] = p[key] * tune[key];
    }
    q.woodShare = Math.min(0.98, q.woodShare); q.mort = Math.min(50, q.mort);
    return q;
  }) };
}

/* Finds the values with the smallest error (differential evolution, always with the same random numbers).
   job: { cohorts, climate (from buildClimate), params, events, years, types, use: ['lue', ...], data: [{ v: 'agb', year, value }] }.
   Every variable counts the same: its squared errors are compared with its own variation. A second cost keeps the parameters
   near the values they started from; it gets smaller with the number of measurements. report({ part, tune }) runs after every round. */
function calibrate(job, report) {
  const climate = prepareClimate(job.climate, job.params.general), first = climate.year[climate.lead], keys = job.use, n = keys.length, nt = job.params.types.length;
  const lo = keys.map(k => (TUNE[k].shift ? TUNE[k].lo : Math.log(TUNE[k].lo))), hi = keys.map(k => (TUNE[k].shift ? TUNE[k].hi : Math.log(TUNE[k].hi)));
  const vars = VARS.map(v => job.data.filter(d => d.v === v)).filter(r => r.length).map(function (rows) {
    const mean = rows.reduce((a, d) => a + d.value, 0) / rows.length, sd = Math.sqrt(rows.reduce((a, d) => a + Math.pow(d.value - mean, 2), 0) / rows.length);
    return { rows: rows, scale: Math.max(sd, 0.05 * Math.abs(mean), 1e-9) };
  });
  const toTune = x => { const t = {}; keys.forEach((k, j) => { t[k] = TUNE[k].shift ? x[j] : Math.exp(x[j]); }); return t; };
  let runs = 0;
  function cost(x) {
    const o = simulate({ cohorts: job.cohorts, climate: climate, params: applyTuning(job.params, toTune(x), job.types), events: job.events, years: job.years, monthly: false }).yearly;
    let sum = 0, far = 0; runs++;
    for (const v of vars) { let s2 = 0; for (const d of v.rows) s2 += Math.pow((o[d.v][nt][d.year - first] - d.value) / v.scale, 2); sum += s2 / v.rows.length / vars.length; }
    x.forEach((q, j) => { far += Math.pow(q / TUNE[keys[j]].sd, 2); });
    return sum + 0.05 * far / job.data.length;
  }
  let seed = 20260;
  const random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const size = Math.max(16, 8 * n), rounds = 80, pop = [];
  for (let i = 0; i < size; i++) { const x = keys.map((k, j) => (i ? lo[j] + random() * (hi[j] - lo[j]) : 0)); pop.push({ x: x, cost: cost(x) }); }
  const before = pop[0].cost;
  let best = pop.reduce((a, b) => (b.cost < a.cost ? b : a));
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < size; i++) {
      const a = pop[Math.floor(random() * size)], b = pop[Math.floor(random() * size)], f = 0.5 + 0.4 * random(), keep = Math.floor(random() * n), old = pop[i];
      const x = keys.map(function (k, j) {
        if (j !== keep && random() > 0.9) return old.x[j];
        const v = old.x[j] + f * (best.x[j] - old.x[j]) + f * (a.x[j] - b.x[j]);
        return v < lo[j] ? (old.x[j] + lo[j]) / 2 : v > hi[j] ? (old.x[j] + hi[j]) / 2 : v;
      });
      const c = cost(x);
      if (c <= old.cost) { pop[i] = { x: x, cost: c }; if (c < best.cost) best = pop[i]; }
    }
    const worst = pop.reduce((a, b) => Math.max(a, b.cost), 0), done = worst - best.cost < 1e-4 * (0.01 + best.cost);
    if (report) report({ part: done ? 1 : (r + 1) / rounds, tune: toTune(best.x) });
    if (done) break;
  }
  return { tune: toTune(best.x), before: before, after: best.cost, runs: runs };
}

root.StandModel = {
  TYPES: TYPES, PARAMETERS: PARAMETERS, GENERAL_VALUES: GENERAL_VALUES, VARS: VARS, TUNE: TUNE, defaultParams: defaultParams,
  treeAgb: treeAgb, treeHeight: treeHeight, leafTarget: leafTarget, woodCarbon: woodCarbon, basalArea: basalArea, growDbh: growDbh, crownArea: crownArea,
  satPressure: satPressure, tempLimit: tempLimit, airEffect: airEffect, leafSeason: leafSeason,
  buildClimate: buildClimate, prepareClimate: prepareClimate, efficiency: efficiency, leafLimit: leafLimit,
  simulate: simulate, errors: errors, applyTuning: applyTuning, calibrate: calibrate
};
if (typeof module !== 'undefined' && module.exports) module.exports = root.StandModel;
})(typeof self !== 'undefined' ? self : globalThis);
