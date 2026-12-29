/* ============================================================
   DigiSylva - look of the charts (Forest Map, Forest Prediction)
   Load it after Chart.js and before the page's own script.
   ============================================================ */

(function () {
'use strict';

/* The colors of the lines, in this order. They stay apart for color-blind readers. */
window.CHART_COLORS = { green: '#1a7346', amber: '#c77d12', blue: '#2f6fab', gray: '#7b877f', grid: '#e5eae4' };

if (!window.Chart) return;                          // Chart.js did not load: the pages work without charts
Chart.defaults.font.family = "'Source Sans 3', Arial, sans-serif";
Chart.defaults.font.size = 13;
Chart.defaults.color = '#55625a';
Chart.defaults.borderColor = '#e5eae4';
Chart.defaults.plugins.tooltip.cornerRadius = 3;
Chart.defaults.plugins.tooltip.titleFont = { weight: '600' };

/* A chart that was drawn before the font had arrived is drawn again */
if (document.fonts && document.fonts.load) {
  Promise.all(["13px 'Source Sans 3'", "600 13px 'Source Sans 3'"].map(function (f) { return document.fonts.load(f); })).then(function () {
    Object.keys(Chart.instances).forEach(function (id) { Chart.instances[id].update('none'); });
  }, function () { /* the fallback font stays */ });
}
})();
