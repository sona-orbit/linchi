/* Linchi website: the try-writing sheet, tear into the wastebasket, replay, and the study switch.
   The brush is the app's own engine (App/Sources/InkCanvas.swift) ported line by line: a bundle of hairs in a
   teardrop head, each hair with its own ink, a slow spring for the tip, flying white, swelling and bleeding on a
   pause, a flick when the stroke ends fast. Same constants as the app; pressure comes from speed (the app's
   "speed and dwell" mode), since a web page cannot read how hard a finger presses. Keep the two in step. */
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

  // ---- the brush engine (same maths and constants as the app) -----------------
  var SZ = [{ maxR: 5, n: 50, cap: 0.7 }, { maxR: 11, n: 80, cap: 0.85 }, { maxR: 19, n: 120, cap: 1.0 }, { maxR: 28, n: 150, cap: 1.25 }, { maxR: 42, n: 190, cap: 1.6 }];
  var RGB = { black: [0.085, 0.075, 0.068], cinnabar: [0.78, 0.22, 0.12], gold: [0.80, 0.64, 0.30] };
  var BLEED = 1.0;          // raw xuan paper, the sheet shown here
  var BASE = 0.85;          // the app uses 0.72 for a light finger and 0.95 for a heavy one
  var DIFFICULTY = 1;       // one dip writes about two characters, the app's default
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hash01(a, b) {
    var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h & 0xFFFFFF) / 0xFFFFFF;
  }
  function noise1(seed, x) {
    var i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    return lerp(hash01(seed, i), hash01(seed, i + 1), s);
  }
  function makeBrush(si) {
    var S = SZ[si], hairs = [], i = 0, n = 0, B = 0.68;
    while (i < S.n) {
      n++;
      var a = hash01(11 + si * 3, n) * 2 - 1, b = (hash01(23, n + si * 997) * 2 - 1) * B;
      var hw = B * Math.sqrt(Math.max(0, 1 - a * a)) * (0.55 + 0.45 * (a + 1) / 2);
      if (Math.abs(b) > hw) continue;
      var clump = noise1(97, (a + 1) * 2.2 + (b / B + 1) * 3.1) * 2 - 1;
      var edge = clamp(Math.hypot(a, b / B), 0, 1);
      var cap = clamp(1 + 0.3 * clump + 0.1 * (hash01(31, n) * 2 - 1) - 0.15 * edge * edge + 0.2 * Math.max(0, -a), 0.55, 1.4);
      hairs.push({ a: a, b: b, cap: cap, drain: 0.7 + 0.6 * hash01(41, n), wf: 0.75 + 0.5 * hash01(53, n), tone: hash01(67, n) * 2 - 1, seed: 1000 + n, ink: cap });
      i++;
    }
    return { size: S, hairs: hairs };
  }
  function level(br) { var s = 0; br.hairs.forEach(function (h) { s += h.ink / h.cap; }); return s / br.hairs.length; }
  function refill(br) { br.hairs.forEach(function (h) { h.ink = h.cap; }); }

  // ---- the sheet -------------------------------------------------------------
  var canvas = document.getElementById("pad");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var sheet = canvas.parentElement, desk = document.getElementById("try");
  var inkBar = document.querySelector(".inkline i"), inkOut = document.getElementById("ink-pct");
  var basketN = document.getElementById("basket-n"), basket = document.getElementById("basket");
  var brushes = [], bi = 2, color = "black", W = 0, dpr = 1, unit = 1;
  var log = [];            // [ms, type, x, y, brush, color]  (x, y in 0..1 of the sheet width)
  var torn = 0;
  function makeBrushes() { brushes = [0, 1, 2, 3, 4].map(makeBrush); }
  makeBrushes();

  function resize() {
    var r = canvas.getBoundingClientRect();
    if (r.width < 1) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    W = r.width; unit = W / 349;      // the app sizes its brushes for a 349 pt cell
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    if (log.length) redrawFromLog();
  }

  function showInk() { var v = level(brushes[bi]); if (inkBar) inkBar.style.width = Math.max(4, v * 100) + "%"; if (inkOut) inkOut.textContent = Math.round(v * 100) + "%"; }
  function dip() { refill(brushes[bi]); showInk(); }

  // drawing: capsule lines and convex fills laid over one another, as the app's ink surface does
  function css(c) { return "rgba(" + Math.round(c[0] * 255) + "," + Math.round(c[1] * 255) + "," + Math.round(c[2] * 255) + "," + c[3].toFixed(3) + ")"; }
  function line(ax, ay, bx, by, w, c) {
    ctx.strokeStyle = css(c); ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  function polygon(pts, c) {
    ctx.fillStyle = css(c); ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fill();
  }
  function disc(cx, cy, r, c) { ctx.fillStyle = css(c); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill(); }

  function inkRGBA(dry, tone) {
    var c = RGB[color], lift = (0.012 + 0.05 * dry) * tone + 0.10 * dry;
    return [clamp(c[0] + lift, 0, 1), clamp(c[1] + lift * 0.88, 0, 1), clamp(c[2] + lift * 0.8, 0, 1), 0.86 + 0.1 * (1 - dry)];
  }

  // stroke state
  var bx = 0, by = 0, tx = 0, ty = 0, tvx = 0, tvy = 0, lastT = 0, startT = 0, speed = 0, vx = 0, vy = 0;
  var pressure = 0, dwell = 0, arc = 0, prev = [], swellDrawn = 0, strokeSeed = 0, live = false;
  function maxR() { return brushes[bi].size.maxR * unit; }

  function targetPressure(since) {
    var p = BASE * lerp(0.18, 1.08, 1 / (1 + Math.pow(speed / 900, 1.3)));
    p += Math.min(0.15, dwell * 0.4);
    if (since < 0.1) p += 0.22 * (1 - since / 0.1);
    return p;
  }
  var AX = 0, AY = 0, PX = 0, PY = 0;
  function axis() {
    var x = bx - tx, y = by - ty, l = Math.hypot(x, y);
    if (l > 0.01) { AX = x / l; AY = y / l; } else { AX = 0.7071; AY = 0.7071; }
    PX = -AY; PY = AX;
  }

  function begin(x, y, t) {
    var br = brushes[bi];
    bx = x; by = y; startT = t; lastT = t; speed = 0; vx = 0; vy = 0; dwell = 0; arc = 0; swellDrawn = 0;
    strokeSeed = Math.trunc(x * 7 + y * 13);
    tx = x - 0.7071 * maxR() * 0.35; ty = y - 0.7071 * maxR() * 0.35; tvx = 0; tvy = 0;
    pressure = BASE * 0.5;
    var R = maxR() * pressure;
    axis();
    prev = [];
    for (var i = 0; i < br.hairs.length; i++) {
      var h = br.hairs[i], along = (h.a - 0.35) * R * 1.15, across = h.b * R;
      prev.push(bx + AX * along + PX * across, by + AY * along + PY * across);
    }
    var lv = level(br);
    if (lv > 0.08) drawCore(R * 0.9, 0.9 * Math.min(1, lv * 1.5), 0);
    live = true;
  }

  function move(x, y, t) {
    var dt = Math.max(0.0005, t - lastT);
    var d = Math.hypot(x - bx, y - by);
    var nx = (x - bx) / dt, ny = (y - by) / dt, k = Math.min(1, dt / 0.035);
    vx += (nx - vx) * k; vy += (ny - vy) * k;
    speed = Math.hypot(vx, vy) / Math.max(unit, 0.3);
    if (speed < 45) dwell += dt; else { dwell = Math.max(0, dwell - dt * 3); swellDrawn = 0; }
    var goal = targetPressure(t - startT);
    pressure += (goal - pressure) * Math.min(1, dt / 0.06);
    bx = x; by = y; arc += d;
    var R = maxR() * clamp(pressure, 0.08, 1.35);
    axis();
    var rx = bx - AX * R * 0.9, ry = by - AY * R * 0.9;
    var sub = Math.min(400, Math.max(1, Math.floor(dt / 0.001))), h = dt / sub;
    for (var i = 0; i < sub; i++) {            // the tip follows on a slow spring
      tvx += (180 * (rx - tx) - 22 * tvx) * h; tvy += (180 * (ry - ty) - 22 * tvy) * h;
      tx += tvx * h; ty += tvy * h;
    }
    var tl = Math.hypot(bx - tx, by - ty);
    if (tl > R * 1.5) { tx = bx - (bx - tx) / tl * R * 1.5; ty = by - (by - ty) / tl * R * 1.5; }
    drawStep(R, d);
    lastT = t;
  }

  function drawStep(R, dist) {
    var br = brushes[bi], hairs = br.hairs, n = hairs.length, u = Math.max(unit, 0.3);
    axis();
    var tr = 1 / (1 + Math.pow(speed / 1100, 2.2));
    var p = clamp(pressure, 0, 1.35), lv = level(br);
    var wet = clamp((lv * 1.15 - Math.max(0, speed / 900 - 0.6) * 0.8 - 0.35) / 0.5, 0, 1);
    if (wet > 0.02) drawCore(R * (0.55 + 0.4 * wet), 0.88 * wet, 0);
    var cap = br.size.cap, thin = Math.sqrt(120 / n);
    for (var i = 0; i < n; i++) {
      var hr = hairs[i];
      var along = (hr.a - 0.35) * R * 1.15, across = hr.b * R;
      var hx = bx + AX * along + PX * across, hy = by + AY * along + PY * across;
      var lane = noise1(strokeSeed + 5, (hr.b / 0.68 + 1) * 9);
      var grain = 0.7 * lane + 0.3 * noise1(hr.seed, arc * 0.045 / u);
      var tipHold = hr.a < -0.4 ? clamp((0.35 - p) / 0.35, 0, 1) * 0.5 * Math.min(1, hr.ink * 3) : 0;
      var eff = hr.ink / hr.cap * tr + tipHold;
      if (dist > 0.25 * unit && eff - 0.6 * grain > 0.12) {
        var e1 = clamp(eff, 0, 1);
        line(prev[i * 2], prev[i * 2 + 1], hx, hy, Math.max(0.3 * unit, R * 0.085 * hr.wf * (0.55 + 0.45 * e1) * thin), inkRGBA(1 - e1, hr.tone));
      }
      var edge = clamp(Math.hypot(hr.a, hr.b / 0.68), 0, 1);
      hr.ink = Math.max(0, hr.ink - dist / u * 0.00042 * DIFFICULTY / cap * p * hr.drain * (0.8 + 0.5 * edge) * (0.4 + 0.6 * tr));
      prev[i * 2] = hx; prev[i * 2 + 1] = hy;
    }
    // a pause: the head swells round and the ink creeps out along the paper fibres
    if (dwell > 0.06 && lv > 0.1) {
      var q = 1 - Math.exp(-dwell / 0.45), r = R * (0.8 + 0.25 * q);
      if (r > swellDrawn + 1.5 * unit) {
        var bleed = BLEED * clamp(lv, 0, 1), c = inkRGBA(0, 0), j, ang;
        for (j = 0; j < 12; j++) {
          ang = j / 12 * 2 * Math.PI;
          var rr = r * (0.42 + 0.12 * hash01(strokeSeed + 13, j)) * (0.6 + 0.4 * q);
          disc(bx + Math.cos(ang) * r * 0.62, by + Math.sin(ang) * r * 0.62, rr, [c[0], c[1], c[2], 0.06 * bleed]);
        }
        for (j = 0; j < 120; j++) {
          ang = j / 120 * 2 * Math.PI + (hash01(strokeSeed + 3, j) - 0.5) * 0.25;
          var reach = r * (0.05 + 0.3 * Math.pow(hash01(strokeSeed + 5, j), 3) * q) * bleed;
          var s0 = r * 0.72, wob = (hash01(strokeSeed + 7, j) - 0.5) * 0.15;
          line(bx + Math.cos(ang) * s0, by + Math.sin(ang) * s0, bx + Math.cos(ang + wob) * (s0 + reach), by + Math.sin(ang + wob) * (s0 + reach),
            (0.4 + 0.5 * hash01(strokeSeed + 11, j)) * unit, [c[0], c[1], c[2], (0.07 + 0.08 * hash01(strokeSeed + 9, j)) * Math.min(1, bleed * 1.5)]);
        }
        drawCore(r, 0.88 * Math.max(0.25, lv), 0.6);
        swellDrawn = r;
      }
    }
  }

  function drawCore(R, alpha, round) {         // the wet heart of the head, a teardrop along the tip
    if (R <= 0.3 * unit) return;
    var pts = [], len = R * 1.15 * (1 - 0.4 * round);
    for (var s = 0; s <= 24; s++) {
      var th = s / 24 * 2 * Math.PI, a = Math.cos(th);
      var hw = 0.62 * Math.sqrt(Math.max(0, 1 - a * a)) * (0.55 + 0.45 * (a + 1) / 2 + 0.3 * round) * (Math.sin(th) >= 0 ? 1 : -1);
      var along = (a - 0.35) * len, across = hw * R;
      pts.push(bx + AX * along + PX * across, by + AY * along + PY * across);
    }
    var c = inkRGBA(0, 0);
    polygon(pts, [c[0], c[1], c[2], alpha]);
  }

  function finish() {                          // lifted while moving fast: the stroke runs out to a point
    if (!live) return;
    live = false;
    if (speed > 120) {
      var sp = Math.hypot(vx, vy), dx = vx / Math.max(sp, 0.001), dy = vy / Math.max(sp, 0.001);
      for (var i = 0; i < 14; i++) {
        sp *= 0.86; pressure *= 0.78; speed = sp / Math.max(unit, 0.3);
        var nx = bx + dx * sp * 0.005, ny = by + dy * sp * 0.005, d = Math.hypot(nx - bx, ny - by);
        bx = nx; by = ny; tx += dx * d; ty += dy * d; arc += d;
        drawStep(maxR() * Math.max(0.04, pressure), d);
      }
    }
    showInk();
  }

  // ---- input -------------------------------------------------------------------
  var drawing = false, t0 = 0, stillTimer = null, replaying = false, useEventTime = true, lastMs = 0, lastP = null;
  function pos(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width]; }
  function stamp(e) {                          // each sample's own time where the browser gives one, never going backwards
    var t = useEventTime && e && e.timeStamp ? e.timeStamp : performance.now();
    if (t < lastMs) t = lastMs;
    lastMs = t; return t;
  }
  function rec(ms, type, p) { log.push([+(ms - t0).toFixed(2), type, p ? +p[0].toFixed(5) : 0, p ? +p[1].toFixed(5) : 0, bi, color]); }
  // a finger held still sends nothing; keep feeding the engine the same point so the pause can swell and bleed
  function armStill() {
    clearTimeout(stillTimer);
    stillTimer = setTimeout(function () {
      if (!drawing) return;
      // not before the stroke has got going: a browser may hold back the first moves of a touch, and that is not a pause
      if (arc > 3 * unit) { var ms = stamp(null); move(lastP[0] * W, lastP[1] * W, ms / 1000); rec(ms, "m", lastP); showInk(); }
      armStill();
    }, 50);
  }

  canvas.addEventListener("pointerdown", function (e) {
    if (replaying || drawing || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    useEventTime = Math.abs(performance.now() - e.timeStamp) < 5000;   // some old web views stamp events on another clock
    lastMs = 0;
    var ms = stamp(e);
    if (!log.length) t0 = ms;
    drawing = true; lastP = pos(e);
    begin(lastP[0] * W, lastP[1] * W, ms / 1000); rec(ms, "d", lastP); armStill();
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!drawing) return;
    e.preventDefault();
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    if (!evs || !evs.length) evs = [e];
    evs.forEach(function (ev) {
      var p = pos(ev), ms = stamp(ev);
      if (p[0] === lastP[0] && p[1] === lastP[1] && ms / 1000 - lastT < 0.004) return;
      lastP = p; move(p[0] * W, p[1] * W, ms / 1000); rec(ms, "m", p);
    });
    showInk(); armStill();
  });
  function up(e) { if (!drawing) return; drawing = false; clearTimeout(stillTimer); finish(); rec(stamp(null), "u"); }
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  // keep the page from scrolling or selecting while a finger writes (in-app browsers do not all honour touch-action)
  ["touchstart", "touchmove"].forEach(function (n) { canvas.addEventListener(n, function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); });

  // ---- controls ---------------------------------------------------------------
  document.getElementById("dip").addEventListener("click", function () {
    var s = this; dip(); rec(log.length ? stamp(null) : t0, "i"); s.classList.remove("dipping"); void s.offsetWidth; s.classList.add("dipping");
  });
  document.querySelectorAll(".brush").forEach(function (b) {
    b.addEventListener("click", function () {
      bi = +b.dataset.brush; document.querySelectorAll(".brush").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
      showInk();
    });
  });
  document.querySelectorAll(".dish").forEach(function (b) {
    b.addEventListener("click", function () {
      color = b.dataset.ink; dip(); rec(log.length ? stamp(null) : t0, "i");
      document.querySelectorAll(".dish").forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
    });
  });

  function clear() { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.restore(); }

  function hint() {
    var old = desk.querySelector(".desk-hint"), txt = old.textContent;
    old.textContent = desk.dataset.empty; setTimeout(function () { old.textContent = txt; }, 1600);
  }

  document.getElementById("tear").addEventListener("click", function () {
    if (!log.some(function (ev) { return ev[1] === "d"; })) { hint(); return; }
    if (replaying) return;
    sheet.classList.add("crumple");
    setTimeout(function () {
      sheet.classList.remove("crumple"); clear(); log = []; dip();
      torn++; basketN.textContent = torn; basket.classList.remove("bump"); void basket.offsetWidth; basket.classList.add("bump");
    }, reduce ? 0 : 760);
  });

  // replay: the same brush over the recorded samples with their own times, so the strokes come out the same
  function play(ev) {
    bi = ev[4]; color = ev[5];
    if (ev[1] === "d") begin(ev[2] * W, ev[3] * W, ev[0] / 1000);
    else if (ev[1] === "m" && live) move(ev[2] * W, ev[3] * W, ev[0] / 1000);
    else if (ev[1] === "u") finish();
    else if (ev[1] === "i") refill(brushes[bi]);
  }
  function redrawFromLog() {
    var b0 = bi, c0 = color, wasLive = live;
    clear(); makeBrushes(); live = false;
    log.forEach(play);
    live = wasLive && live; bi = b0; color = c0; showInk();
  }
  var replayBtn = document.getElementById("replay");
  replayBtn.addEventListener("click", function () {
    if (!log.some(function (ev) { return ev[1] === "d"; })) { hint(); return; }
    if (replaying || drawing) return;
    replaying = true; replayBtn.disabled = true;
    var b0 = bi, c0 = color, events = log.slice();
    clear(); makeBrushes(); live = false;
    // only the waits between strokes are shortened (at most 0.35 s, like the app); the brush still sees the real times
    var vt = 0, prevT = events[0][0], times = events.map(function (ev) { vt += Math.min(350, ev[0] - prevT); prevT = ev[0]; return vt; });
    var i = 0, start = performance.now();
    (function step() {
      var now = performance.now() - start;
      while (i < events.length && times[i] <= now) { play(events[i]); i++; }
      showInk();
      if (i < events.length) requestAnimationFrame(step);
      else { replaying = false; replayBtn.disabled = false; bi = b0; color = c0; showInk(); }
    })();
  });

  new ResizeObserver(function () { if (Math.abs(canvas.getBoundingClientRect().width - W) > 1) resize(); }).observe(canvas);
  resize(); showInk();
})();
