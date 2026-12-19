/* Fit-to-screen math. */
window.Scale = (function () {
  var GAP = 16;       // gap between cards (matches CSS)
  var PADDING = 32;   // canvas padding left+right / top+bottom
  var HEAD = 30;      // approx card header height

  function dims(f) {
    return f.rotated ? { w: f.height, h: f.width } : { w: f.width, h: f.height };
  }

  /**
   * Returns a function (frame) => scale for the current state.
   * zoom: "fit" or a number. layout: "row" or "single".
   */
  function make(state, availW, availH) {
    if (state.zoom !== "fit") {
      var z = Number(state.zoom) || 1;
      return function () { return z; };
    }

    availW = Math.max(200, availW - PADDING);
    availH = Math.max(200, availH - PADDING - HEAD);

    if (state.layout === "single") {
      return function (f) {
        var d = dims(f);
        return Math.min(1, availW / d.w, availH / d.h);
      };
    }

    // Row layout: one shared scale so relative sizes stay comparable.
    var total = 0, maxH = 0;
    state.frames.forEach(function (f) {
      var d = dims(f);
      total += d.w;
      maxH = Math.max(maxH, d.h);
    });
    var gaps = Math.max(0, state.frames.length - 1) * GAP;
    var s = 1;
    if (total > 0) s = Math.min(1, (availW - gaps) / total);
    if (maxH > 0) s = Math.min(s, availH / maxH);
    // Allow wrapping-free layout but never go absurdly small.
    s = Math.max(0.1, s);
    return function () { return s; };
  }

  return { make: make, dims: dims };
})();
