/* DigiSylva - runs the calibration of the stand model in the background, so that the page stays usable.
   The page sends one job (see calibrate in model.js) and gets the best values after every round. */
importScripts('model.js' + self.location.search);
self.onmessage = function (e) {
  const result = self.StandModel.calibrate(e.data, function (p) { self.postMessage(p); });
  self.postMessage(Object.assign({ done: true, part: 1 }, result));
};
