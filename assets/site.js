/* Linchi website: a small brush on the try-writing sheet, tear into the wastebasket, replay, and the study switch.
   The brush is a sketch of the app's idea (each hair carries its own ink; slow = wide, a pause presses and bleeds,
   dry hairs leave flying white). The app itself uses a Metal engine; this is only for trying the feel on the web. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- study switch ----------------------------------------------------------
  var study = document.getElementById("study");
  document.querySelectorAll(".study-switch button").forEach(function (b) {
    b.addEventListener("click", function () {
      study.dataset.style = b.dataset.style;
      document.querySelectorAll(".study-switch button").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    });
  });

  // ---- tear demo (the real torn sheet) --------------------------------------
  var tearDemo = document.getElementById("tear-demo");
  if (tearDemo) tearDemo.addEventListener("click", function () {
    var fig = document.querySelector(".torn"), balls = document.querySelector(".balls");
    if (!fig || fig.classList.contains("crumple")) return;
    fig.classList.add("crumple");
    setTimeout(function () {
      var b = document.querySelector(".ball").cloneNode();
      b.className = "ball new";
      b.style.left = (30 + Math.random() * 90) + "px"; b.style.top = (Math.random() * 14) + "px";
      b.style.width = (44 + Math.random() * 14) + "px"; b.style.transform = "rotate(" + (Math.random() * 120 - 60) + "deg)";
      balls.appendChild(b);
      setTimeout(function () { fig.classList.remove("crumple"); }, 500);
    }, reduce ? 0 : 780);
  });

  // ---- the sheet -------------------------------------------------------------
  var canvas = document.getElementById("pad");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var sheet = canvas.parentElement, desk = document.getElementById("try");
  var inkBar = document.querySelector(".inkline i"), inkOut = document.getElementById("ink-pct");
  var basketN = document.getElementById("basket-n"), basket = document.getElementById("basket");
  var COLORS = { black: [24, 20, 17], cinnabar: [178, 40, 30], gold: [190, 145, 50] };
  var SIZES = [0.012, 0.022, 0.036, 0.055, 0.085];   // brush radius as a share of the sheet
  var brush = 2, color = "black", W = 0, dpr = 1;
  var hairs = [], N = 26;
  var log = [];            // [t, type, x, y]  for replay (x, y in 0..1)
  var torn = 0;

  function resize() {
    var r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var img = W ? ctx.getImageData(0, 0, canvas.width, canvas.height) : null;
    W = r.width;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (img) redrawFromLog();
  }

  function makeHairs() {
    hairs = [];
    for (var i = 0; i < N; i++) {
      var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random());
      hairs.push({ ox: Math.cos(a) * d, oy: Math.sin(a) * d, ink: 1, thirst: 0.6 + Math.random() * 0.8, w: 0.5 + Math.random() * 0.9, px: null, py: null });
    }
  }
  makeHairs();

  function inkLevel() { var s = 0; hairs.forEach(function (h) { s += h.ink; }); return s / hairs.length; }
  function showInk() { var v = inkLevel(); if (inkBar) inkBar.style.width = Math.max(4, v * 100) + "%"; if (inkOut) inkOut.textContent = Math.round(v * 100) + "%"; }

  function dip() { hairs.forEach(function (h) { h.ink = 1; }); showInk(); }

  var st = null;   // current stroke state
  function down(x, y) { st = { x: x, y: y, r: 0.2, last: performance.now(), still: 0 }; var R0 = SIZES[brush] * W * dpr * 0.2; hairs.forEach(function (h) { h.px = x * W * dpr + h.ox * R0; h.py = y * W * dpr + h.oy * R0; }); dab(x, y, 0.35); }

  function dab(x, y, press) {           // a soft press where the brush lands or pauses
    var R = SIZES[brush] * W * dpr * press, c = COLORS[color], k = inkLevel();
    if (k < 0.05) return;
    ctx.fillStyle = "rgba(" + c + "," + (0.05 * k) + ")";
    for (var i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x * W * dpr + (Math.random() - .5) * R * .3, y * W * dpr + (Math.random() - .5) * R * .3, R * (0.8 + i * 0.12), 0, 7); ctx.fill(); }
  }

  function move(x, y, dt) {
    var dx = (x - st.x) * W, dy = (y - st.y) * W, dist = Math.hypot(dx, dy);
    var speed = dist / Math.max(dt, 1);                       // px per ms
    var target = Math.max(0.18, Math.min(1, 1.15 - speed * 0.55));   // slow = wide
    st.r += (target - st.r) * 0.35;
    var R = SIZES[brush] * W * dpr * st.r, c = COLORS[color];
    var ang = Math.atan2(dy, dx), tx = -Math.sin(ang), ty = Math.cos(ang);
    var X = x * W * dpr, Y = y * W * dpr;
    ctx.lineCap = "round";
    hairs.forEach(function (h) {
      var off = h.ox * tx + h.oy * ty;                        // spread across the stroke direction
      var hx = X + tx * off * R, hy = Y + ty * off * R;
      if (h.px !== null && h.ink > 0.02) {
        var dry = h.ink < 0.25 ? Math.random() < (0.25 - h.ink) * 4 : false;   // flying white
        if (!dry) {
          ctx.strokeStyle = "rgba(" + c + "," + Math.min(0.95, 0.35 + h.ink * 0.7) + ")";
          ctx.lineWidth = Math.max(0.6, R * 0.32 * h.w);
          ctx.beginPath(); ctx.moveTo(h.px, h.py); ctx.lineTo(hx, hy); ctx.stroke();
        }
        h.ink = Math.max(0, h.ink - dist * 0.00042 * h.thirst * (0.4 + st.r));
      }
      h.px = hx; h.py = hy;
    });
    st.x = x; st.y = y;
    showInk();
  }

  function pause() { if (st) dab(st.x, st.y, Math.min(1.25, st.r + 0.35)); }   // ink bleeds where the brush rests

  // ---- input -------------------------------------------------------------------
  var drawing = false, t0 = 0, stillTimer = null, replaying = false;
  function pos(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; }
  function rec(type, p) { log.push([performance.now() - t0, type, p ? +p[0].toFixed(4) : 0, p ? +p[1].toFixed(4) : 0, brush, color]); }
  function armStill() { clearTimeout(stillTimer); stillTimer = setTimeout(function () { if (drawing) { pause(); rec("p"); armStill(); } }, 260); }

  canvas.addEventListener("pointerdown", function (e) {
    if (replaying) return;
    e.preventDefault(); canvas.setPointerCapture(e.pointerId);
    if (!log.length) t0 = performance.now();
    drawing = true; var p = pos(e); down(p[0], p[1]); rec("d", p); armStill();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drawing) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    evs.forEach(function (ev) { var p = pos(ev), now = performance.now(); move(p[0], p[1], now - st.last); st.last = now; rec("m", p); });
    armStill();
  });
  function up() { if (!drawing) return; drawing = false; clearTimeout(stillTimer); rec("u"); }
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);

  // ---- controls ---------------------------------------------------------------
  document.getElementById("dip").addEventListener("click", function () {
    var s = this; dip(); rec("i"); s.classList.remove("dipping"); void s.offsetWidth; s.classList.add("dipping");
  });
  document.querySelectorAll(".brush").forEach(function (b) {
    b.addEventListener("click", function () {
      brush = +b.dataset.brush; document.querySelectorAll(".brush").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    });
  });
  document.querySelectorAll(".dish").forEach(function (b) {
    b.addEventListener("click", function () {
      color = b.dataset.ink; dip(); rec("i");
      document.querySelectorAll(".dish").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    });
  });

  function clear() { ctx.clearRect(0, 0, canvas.width, canvas.height); }

  function hint() {
    var old = desk.querySelector(".desk-hint"), txt = old.textContent;
    old.textContent = desk.dataset.empty; setTimeout(function () { old.textContent = txt; }, 1600);
  }

  document.getElementById("tear").addEventListener("click", function () {
    if (!log.length) { hint(); return; }
    if (replaying) return;
    sheet.classList.add("crumple");
    setTimeout(function () {
      sheet.classList.remove("crumple"); clear(); log = []; dip();
      torn++; basketN.textContent = torn; basket.classList.remove("bump"); void basket.offsetWidth; basket.classList.add("bump");
    }, reduce ? 0 : 760);
  });

  // replay: run the same brush again over the recorded points, pauses shortened (like the app, at most 0.35 s)
  function redrawFromLog(instant) {
    clear(); var b0 = brush, c0 = color; makeHairs(); lastT = 0;
    log.forEach(function (ev) { play(ev); });
    brush = b0; color = c0; showInk();
  }
  var lastT = 0;
  function play(ev) {
    brush = ev[4]; color = ev[5];
    if (ev[1] === "d") down(ev[2], ev[3]);
    else if (ev[1] === "m" && st) { move(ev[2], ev[3], Math.max(1, ev[0] - lastT)); }
    else if (ev[1] === "p") pause();
    else if (ev[1] === "i") dip();
    lastT = ev[0];
  }
  var replayBtn = document.getElementById("replay");
  replayBtn.addEventListener("click", function () {
    if (!log.length) { hint(); return; }
    if (replaying) return;
    replaying = true; replayBtn.disabled = true;
    var b0 = brush, c0 = color, events = log.slice();
    clear(); makeHairs(); lastT = 0;
    // compress pauses: virtual time with gaps capped at 350 ms
    var vt = 0, prev = events[0][0], times = events.map(function (ev) { vt += Math.min(350, ev[0] - prev); prev = ev[0]; return vt; });
    var i = 0, start = performance.now();
    (function step() {
      var now = performance.now() - start;
      while (i < events.length && times[i] <= now) { play(events[i]); i++; }
      if (i < events.length) requestAnimationFrame(step);
      else { replaying = false; replayBtn.disabled = false; brush = b0; color = c0; }
    })();
  });

  new ResizeObserver(function () { if (Math.abs(canvas.getBoundingClientRect().width - W) > 1) resize(); }).observe(canvas);
  resize(); showInk();
})();
