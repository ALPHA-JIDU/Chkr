/* App state + event wiring. */
(function () {
  var STORAGE_KEY = "responsive-checker:v1";

  var state = {
    url: "",
    zoom: "fit",
    layout: "row",
    theme: "light",
    nextId: 1,
    frames: []
  };

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $("canvas");
  var notice = $("notice");

  /* ---------- persistence ---------- */
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage may be unavailable */ }
    var params = new URLSearchParams();
    if (state.url) params.set("url", state.url);
    var devs = state.frames
      .map(function (f) { return f.width + "x" + f.height + (f.rotated ? "r" : "") + ":" + encodeURIComponent(f.name); })
      .join(",");
    if (devs) params.set("d", devs);
    var qs = params.toString();
    try {
      history.replaceState(null, "", qs ? "?" + qs : location.pathname);
    } catch (e) { /* file:// or sandboxed */ }
  }

  function load() {
    var params = new URLSearchParams(location.search);
    if (params.has("url") || params.has("d")) {
      state.url = params.get("url") || "";
      state.frames = [];
      (params.get("d") || "").split(",").filter(Boolean).forEach(function (part) {
        var m = part.match(/^(\d+)x(\d+)(r?):(.*)$/);
        if (!m) return;
        state.frames.push({
          id: state.nextId++,
          name: decodeURIComponent(m[4]) || "Custom",
          width: clamp(+m[1]), height: clamp(+m[2]), rotated: m[3] === "r"
        });
      });
      return;
    }
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved.frames)) {
        state = Object.assign(state, saved);
        state.nextId = state.frames.reduce(function (m, f) { return Math.max(m, f.id); }, 0) + 1;
      }
    } catch (e) { /* ignore corrupt storage */ }
  }

  /* ---------- helpers ---------- */
  function clamp(n) { return Math.min(4000, Math.max(200, Math.round(n) || 200)); }

  function normalizeUrl(raw) {
    raw = (raw || "").trim();
    if (!raw) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) {
      var local = /^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(raw);
      raw = (local ? "http://" : "https://") + raw;
    }
    try {
      var u = new URL(raw);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
      return u.href;
    } catch (e) {
      return "";
    }
  }

  function addFrame(name, w, h) {
    state.frames.push({ id: state.nextId++, name: name, width: clamp(w), height: clamp(h), rotated: false });
    render();
  }

  /* ---------- render ---------- */
  function render() {
    document.documentElement.setAttribute("data-theme", state.theme);
    canvas.className = "canvas " + state.layout;
    $("layout").textContent = "Layout: " + (state.layout === "row" ? "Row" : "Single");
    $("zoom").value = String(state.zoom);
    $("url").value = state.url;

    var scaleFor = Scale.make(state, canvas.clientWidth, canvas.clientHeight);
    Frames.sync(state, scaleFor);
    save();
  }

  function rescale() {
    var scaleFor = Scale.make(state, canvas.clientWidth, canvas.clientHeight);
    Frames.sync(state, scaleFor);
  }

  function showNotice(text) {
    if (text) notice.querySelector("span").textContent = text;
    notice.hidden = false;
  }

  /* ---------- wire up ---------- */
  Frames.init(canvas, $("empty"), {
    onRotate: function (id) {
      state.frames.forEach(function (f) { if (f.id === id) f.rotated = !f.rotated; });
      render();
    },
    onRemove: function (id) {
      state.frames = state.frames.filter(function (f) { return f.id !== id; });
      render();
    },
    onOpen: function () {
      if (state.url) window.open(state.url, "_blank", "noopener");
    }
  });

  // Device presets
  var select = $("device-select");
  window.DEVICES.forEach(function (d, i) {
    var o = document.createElement("option");
    o.value = i;
    o.textContent = d.name + " (" + d.width + "×" + d.height + ")";
    select.appendChild(o);
  });

  $("add-device").addEventListener("click", function () {
    var d = window.DEVICES[+select.value];
    addFrame(d.name, d.width, d.height);
  });

  $("add-custom").addEventListener("click", function () {
    var w = clamp(+$("custom-w").value), h = clamp(+$("custom-h").value);
    addFrame("Custom", w, h);
  });

  $("url-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var u = normalizeUrl($("url").value);
    if (!u) {
      showNotice("That doesn't look like a valid http(s) URL.");
      return;
    }
    state.url = u;
    var mixed = location.protocol === "https:" && /^http:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u);
    if (mixed) {
      showNotice("This page is served over https, so browsers will block http:// sites inside frames. Try the https:// version.");
    } else {
      showNotice("If a frame stays blank, the site probably blocks embedding. Use the ↗ button on a frame to open it in a new tab.");
    }
    if (state.frames.length === 0) {
      // Give a useful first view.
      [window.DEVICES[1], window.DEVICES[3], window.DEVICES[5]].forEach(function (d) {
        state.frames.push({ id: state.nextId++, name: d.name, width: d.width, height: d.height, rotated: false });
      });
    }
    render();
  });

  $("rotate-all").addEventListener("click", rotateAll);
  function rotateAll() {
    state.frames.forEach(function (f) { f.rotated = !f.rotated; });
    render();
  }

  $("zoom").addEventListener("change", function (e) {
    state.zoom = e.target.value === "fit" ? "fit" : Number(e.target.value);
    render();
  });

  $("layout").addEventListener("click", function () {
    state.layout = state.layout === "row" ? "single" : "row";
    render();
  });

  $("theme").addEventListener("click", function () {
    state.theme = state.theme === "dark" ? "light" : "dark";
    render();
  });

  $("notice-close").addEventListener("click", function () { notice.hidden = true; });

  document.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "r" || e.key === "R") rotateAll();
  });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (state.zoom === "fit") rescale(); }, 100);
  });

  /* ---------- start ---------- */
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) state.theme = "dark";
  load();
  render();
})();
