/* The moving picture on the home page: a laser scan of a forest that turns slowly.
   It draws every laser return in the data file as one dot, with WebGL. A return is one 32-bit number:
   bits 0-9 east and bits 10-19 north (0-1023 = 0-50 m), bits 20-29 height above the ground
   (0-1023 = 0-32 m), bit 30 = a return from the ground.
   If the browser cannot draw it, the still picture in the page stays. */
(function () {
'use strict';

const SECONDS_PER_TURN = 70, FIRST_ANGLE = 0.55, TILT = 0.2;      // angles in radians

const VERTEX = `
attribute vec4 a;                    // east, north, height (0-1), and 1 for a return from the ground
uniform float turn, tilt, size; uniform vec2 scale; uniform vec3 paper;
varying vec3 color;
void main() {
  vec2 p = (a.xy - 0.5) * 50.0;
  float up = a.z * 32.0 - 12.5, s = sin(turn), c = cos(turn);
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  float far = p.y * cos(tilt) - up * sin(tilt), near = 170.0 / (170.0 + far);
  gl_Position = vec4(vec2(p.x, up * cos(tilt) + p.y * sin(tilt)) * near * scale, far / 100.0, 1.0);
  gl_PointSize = size * near;
  vec3 k = mix(vec3(0.10, 0.29, 0.19), vec3(0.15, 0.45, 0.26), smoothstep(0.0, 0.32, a.z));
  k = mix(k, vec3(0.42, 0.62, 0.22), smoothstep(0.30, 0.62, a.z));
  k = mix(k, vec3(0.82, 0.62, 0.12), smoothstep(0.62, 0.92, a.z));
  k = mix(k, vec3(0.56, 0.47, 0.35), a.w);
  color = mix(k, paper, clamp((far + 26.0) / 70.0, 0.0, 1.0) * 0.48);        // dots far away are paler
}`;
const FRAGMENT = `
precision mediump float;
varying vec3 color;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  if (dot(d, d) > 0.27) discard;     // round dots
  gl_FragColor = vec4(color, 1.0);
}`;

const box = document.getElementById('cloud');
if (!box || !window.IntersectionObserver || !window.ResizeObserver) return;
const view = box.querySelector('.cloud-view'), canvas = box.querySelector('canvas'), button = box.querySelector('button');
let gl = null, at = {}, count = 0, angle = FIRST_ANGLE, last = 0, frame = 0, drag = null, seen = false;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function setUp(points) {
  const g = canvas.getContext('webgl');
  if (!g) return false;
  const program = g.createProgram();
  [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, FRAGMENT]].forEach(function (x) {
    const s = g.createShader(x[0]);
    g.shaderSource(s, x[1]); g.compileShader(s); g.attachShader(program, s);
  });
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) return false;
  g.useProgram(program);
  ['turn', 'tilt', 'size', 'scale', 'paper'].forEach(function (n) { at[n] = g.getUniformLocation(program, n); });
  count = points.length;
  const v = new Uint16Array(4 * count);
  for (let i = 0; i < count; i++) {
    const p = points[i];
    v[4 * i] = (p & 1023) * 64; v[4 * i + 1] = (p >>> 10 & 1023) * 64; v[4 * i + 2] = (p >>> 20 & 1023) * 64; v[4 * i + 3] = p >>> 30 & 1 ? 65535 : 0;
  }
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW);
  const a = g.getAttribLocation(program, 'a');
  g.enableVertexAttribArray(a);
  g.vertexAttribPointer(a, 4, g.UNSIGNED_SHORT, true, 0, 0);
  g.enable(g.DEPTH_TEST);
  g.clearColor(0, 0, 0, 0);
  const paper = getComputedStyle(view).backgroundColor.match(/[\d.]+/g).map(Number);
  g.uniform3f(at.paper, paper[0] / 255, paper[1] / 255, paper[2] / 255);
  g.uniform1f(at.tilt, TILT);
  gl = g;
  return true;
}

function draw() {
  const dots = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(view.clientWidth * dots), h = Math.round(view.clientHeight * dots);
  if (!gl || !w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  const perMeter = Math.min(w / 73, h / 49);
  gl.uniform2f(at.scale, 2 * perMeter / w, 2 * perMeter / h);
  gl.uniform1f(at.size, Math.max(perMeter * 0.23, 1.6));
  gl.uniform1f(at.turn, angle);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.drawArrays(gl.POINTS, 0, count);
}

function step(now) {
  frame = 0;
  if (last) angle += Math.min(now - last, 100) / 1000 * 2 * Math.PI / SECONDS_PER_TURN;
  last = now;
  draw();
  run();
}
/* it turns only while it is on the screen */
function run() {
  const move = gl && playing && seen && !drag && !document.hidden;
  if (move) { if (!frame) frame = requestAnimationFrame(step); return; }
  cancelAnimationFrame(frame);
  frame = last = 0;
}
function label() { button.textContent = playing ? 'Pause' : 'Play'; }

async function load() {
  const r = await fetch(box.getAttribute('data-file'));
  if (!r.ok || !setUp(new Uint32Array(await r.arrayBuffer()))) return;
  draw();
  view.classList.add('on');                                  // the canvas takes the place of the still picture
  button.hidden = false;
  label();
  new ResizeObserver(draw).observe(view);
  button.addEventListener('click', function () { playing = !playing; label(); run(); });
  document.addEventListener('visibilitychange', run);
  canvas.addEventListener('webglcontextlost', function () { view.classList.remove('on'); button.hidden = true; gl = null; run(); });
  /* drag to turn it by hand */
  canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, angle: angle }; canvas.setPointerCapture(e.pointerId); run(); });
  canvas.addEventListener('pointermove', function (e) { if (drag) { angle = drag.angle + (e.clientX - drag.x) * 0.008; draw(); } });
  ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function () { drag = null; run(); }); });
  run();
}

/* the data are read when the picture comes near the screen; it turns only while it can be seen */
new IntersectionObserver(function (list, near) {
  if (list[list.length - 1].isIntersecting) { near.disconnect(); load().catch(function () {}); }
}, { rootMargin: '200px' }).observe(view);
new IntersectionObserver(function (list) { seen = list[list.length - 1].isIntersecting; run(); }).observe(view);

})();
