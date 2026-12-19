/* Creates, updates and removes frame cards without reloading iframes needlessly. */
window.Frames = (function () {
  var cards = {}; // id -> { el, iframe, stage, title }
  var canvas, emptyEl;
  var handlers = {};

  function init(canvasEl, emptyElement, h) {
    canvas = canvasEl;
    emptyEl = emptyElement;
    handlers = h;
  }

  function btn(label, title, cls) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.className = cls;
    return b;
  }

  function create(f) {
    var el = document.createElement("section");
    el.className = "card";

    var head = document.createElement("div");
    head.className = "card-head";

    var title = document.createElement("span");
    title.className = "card-title";

    var actions = document.createElement("div");
    actions.className = "card-actions";
    var rotate = btn("⟳", "Rotate", "rotate");
    var refresh = btn("↻", "Refresh", "refresh");
    var open = btn("↗", "Open in new tab", "open");
    var remove = btn("✕", "Remove", "remove");
    actions.append(rotate, refresh, open, remove);

    head.append(title, actions);

    var stage = document.createElement("div");
    stage.className = "stage";
    var iframe = document.createElement("iframe");
    iframe.title = f.name;
    iframe.setAttribute("loading", "lazy");
    iframe.setAttribute("referrerpolicy", "no-referrer");
    stage.appendChild(iframe);

    el.append(head, stage);
    canvas.appendChild(el);

    rotate.addEventListener("click", function () { handlers.onRotate(f.id); });
    refresh.addEventListener("click", function () { reload(f.id); });
    open.addEventListener("click", function () { handlers.onOpen(); });
    remove.addEventListener("click", function () { handlers.onRemove(f.id); });

    cards[f.id] = { el: el, iframe: iframe, stage: stage, title: title, src: "" };
  }

  function reload(id) {
    var c = cards[id];
    if (!c || !c.src) return;
    c.iframe.src = "about:blank";
    setTimeout(function () { c.iframe.src = c.src; }, 30);
  }

  /** Bring DOM in line with state. scaleFor: frame => number. */
  function sync(state, scaleFor) {
    var ids = {};
    state.frames.forEach(function (f) {
      ids[f.id] = true;
      if (!cards[f.id]) create(f);
      var c = cards[f.id];
      var d = Scale.dims(f);
      var s = scaleFor(f);

      c.stage.style.width = Math.round(d.w * s) + "px";
      c.stage.style.height = Math.round(d.h * s) + "px";
      c.iframe.style.width = d.w + "px";
      c.iframe.style.height = d.h + "px";
      c.iframe.style.transform = "scale(" + s + ")";

      c.title.textContent = f.name;
      var small = document.createElement("small");
      small.textContent = d.w + "×" + d.h + (s < 1 || s > 1 ? " @ " + Math.round(s * 100) + "%" : "");
      c.title.appendChild(small);

      if (c.src !== state.url) {
        c.src = state.url;
        c.iframe.src = state.url || "about:blank";
      }
    });

    Object.keys(cards).forEach(function (id) {
      if (!ids[id]) {
        cards[id].el.remove();
        delete cards[id];
      }
    });

    // Keep the cards in state order.
    state.frames.forEach(function (f) { canvas.appendChild(cards[f.id].el); });

    emptyEl.hidden = state.frames.length > 0;
    if (!emptyEl.hidden && emptyEl.parentNode !== canvas) canvas.appendChild(emptyEl);
  }

  return { init: init, sync: sync };
})();
