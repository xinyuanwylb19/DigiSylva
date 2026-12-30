/* The moving world map on the home page: the picture shows the tree cover in 2000, and this script
   draws the tree cover loss since then over it, year by year.
   The data file (tree_cover_loss_<width>.bin) starts with its width and height, those of the picture.
   Then, for every year from 2001 on, it lists the pixels that move up one class: first how many, then
   each pixel as the distance from the one before (from the top left, row by row). The classes are 2, 5,
   10, 20, and 40 percent of the land lost since 2000. A number is stored in groups of 7 bits, the lowest
   first; the 8th bit says that another group follows.
   If the browser cannot draw it, the picture in the page stays. */
(function () {
'use strict';

const YEAR_TIME = 520, FIRST_TIME = 1600, LAST_TIME = 5000, FADE_TIME = 700;     // milliseconds
const COLORS = [[222, 86, 42, 0.38], [238, 100, 42, 0.62], [251, 124, 46, 0.82], [255, 154, 60, 0.95], [255, 196, 96, 1]];
const NEW = [255, 240, 200, 1];                                   // the loss of the year on show, for one step

const box = document.getElementById('world');
if (!box || !window.IntersectionObserver) return;
const picture = box.querySelector('img'), canvas = box.querySelector('canvas'), year = box.querySelector('.world-year'), button = box.querySelector('button');
let years = null, paint = null, image = null, dots = null, level = null;
let at = 0, phase = 'grow', timer = 0, seen = false;              // at = years drawn so far
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function color(c) { return (Math.round(c[3] * 255) << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; }
const CLASS = [0].concat(COLORS.map(color)), FRESH = color(NEW);

function read(bytes) {
  const out = { width: 0, height: 0, years: [] };
  let p = 0;
  const next = function () { let n = 0, s = 0, b; do { b = bytes[p++]; n |= (b & 127) << s; s += 7; } while (b > 127); return n; };
  out.width = next();
  out.height = next();
  while (p < bytes.length) {
    const list = new Uint32Array(next());
    for (let i = 0, last = 0; i < list.length; i++) list[i] = last += next();
    out.years.push(list);
  }
  return out;
}

/* one year further: the loss of the year before takes its class color, the new loss lights up */
function forward(light) {
  if (at) settle();
  const list = years[at++];
  for (let i = 0; i < list.length; i++) { level[list[i]]++; if (light) dots[list[i]] = FRESH; }
  if (!light) settle();
}
function settle() {
  const list = years[at - 1];
  for (let i = 0; i < list.length; i++) dots[list[i]] = CLASS[level[list[i]]];
}
function show() { paint.putImageData(image, 0, 0); year.textContent = 2000 + at; }

/* the next picture, and how long it stays: year by year, a rest on the last year, and from the start again */
function tick() {
  let stay = YEAR_TIME;
  if (at < years.length) forward(true);
  else if (phase === 'grow') { settle(); phase = 'rest'; stay = LAST_TIME; }
  else if (phase === 'rest') { canvas.style.opacity = 0; phase = 'fade'; stay = FADE_TIME; }
  else { at = 0; level.fill(0); dots.fill(0); canvas.style.opacity = ''; phase = 'grow'; stay = FIRST_TIME; }
  show();
  timer = setTimeout(tick, stay);
}

/* it moves only while it is on the screen */
function run() {
  const move = years && playing && seen && !document.hidden;
  if (move) { if (!timer) timer = setTimeout(tick, at ? YEAR_TIME : FIRST_TIME); return; }
  clearTimeout(timer);
  timer = 0;
  if (phase === 'fade') { phase = 'rest'; canvas.style.opacity = ''; }
  if (at) { settle(); show(); }
}
function label() { button.textContent = playing ? 'Pause' : 'Play'; }

async function load() {
  if (!picture.complete) await new Promise(function (ok, no) { picture.addEventListener('load', ok); picture.addEventListener('error', no); });
  const width = /_(\d+)\.webp/.exec(picture.currentSrc)[1];
  const r = await fetch(box.getAttribute('data-files').replace('WIDTH', width));
  if (!r.ok) return;
  const loss = read(new Uint8Array(await r.arrayBuffer()));
  canvas.width = loss.width;                                      // not picture.naturalWidth: with srcset that is not the width of the file
  canvas.height = loss.height;
  paint = canvas.getContext('2d');
  image = paint.createImageData(canvas.width, canvas.height);
  dots = new Uint32Array(image.data.buffer);
  level = new Uint8Array(dots.length);
  years = loss.years;
  if (!playing) { while (at < years.length) forward(false); phase = 'rest'; }     // less movement is wanted: the last year stands still
  show();
  box.classList.add('on');
  label();
  button.addEventListener('click', function () { playing = !playing; label(); run(); });
  document.addEventListener('visibilitychange', run);
  run();
}

new IntersectionObserver(function (list) { seen = list[list.length - 1].isIntersecting; run(); }).observe(canvas);
load().catch(function () {});

})();
