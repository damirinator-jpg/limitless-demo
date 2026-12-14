/* ============================================================
   LIMITLESS — particle-dissolve reveal
   A cloud of small particles (dust) converges and dissolves
   straight into the crisp photo — the real image fades in as
   the particles arrive, so there is no blocky low-res stage.
   Targets elements with .preveal.
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var targets = Array.prototype.slice.call(document.querySelectorAll('.preveal'));
  if (!targets.length) return;

  function show(el) {
    var im = el.querySelector('img');
    if (im) { im.style.transition = 'opacity .4s ease'; im.style.opacity = '1'; }
    el.dataset.prDone = '1';
  }

  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(show);
    return;
  }

  setTimeout(function () {
    targets.forEach(function (el) { if (!el.dataset.prDone) show(el); });
  }, 7000);

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      run(e.target);
    });
  }, { threshold: 0.22, rootMargin: '0px 0px -5% 0px' });

  targets.forEach(function (el) { io.observe(el); });

  function drawCover(c, img, w, h) {
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return false;
    var s = Math.max(w / iw, h / ih);
    var dw = iw * s, dh = ih * s;
    c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return true;
  }

  function smooth(x, a, b) {
    if (b <= a) return x >= b ? 1 : 0;
    var t = (x - a) / (b - a);
    if (t < 0) t = 0; else if (t > 1) t = 1;
    return t * t * (3 - 2 * t);
  }

  function run(el) {
    var img = el.querySelector('img');
    if (!img) { return; }

    var go = function () {
      var w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) { show(el); return; }

      var off = document.createElement('canvas');
      off.width = w; off.height = h;
      if (!drawCover(off.getContext('2d'), img, w, h)) { show(el); return; }

      // fine grid -> small particles (dust), not big blocks
      var cs = Math.max(4, Math.round(Math.min(w, h) / 48));
      var cols = Math.ceil(w / cs), rows = Math.ceil(h / cs);
      while (cols * rows > 7200 && cs < 16) { cs++; cols = Math.ceil(w / cs); rows = Math.ceil(h / cs); }

      var small = document.createElement('canvas');
      small.width = cols; small.height = rows;
      var sctx = small.getContext('2d', { willReadFrequently: true });
      sctx.drawImage(off, 0, 0, cols, rows);
      var d = sctx.getImageData(0, 0, cols, rows).data;

      var dot = Math.max(1.5, cs * 0.46);
      var parts = [];
      for (var gy = 0; gy < rows; gy++) {
        for (var gx = 0; gx < cols; gx++) {
          var i = (gy * cols + gx) * 4;
          if (d[i + 3] < 8) continue;
          var hx = gx * cs + cs / 2, hy = gy * cs + cs / 2;
          var ang = Math.random() * Math.PI * 2;
          var dist = 26 + Math.random() * 80;
          parts.push({
            hx: hx, hy: hy,
            sx: hx + Math.cos(ang) * dist,
            sy: hy + Math.sin(ang) * dist,
            dl: Math.random() * 0.3,
            c: 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')'
          });
        }
      }

      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.className = 'pr-canvas';
      var cx = cv.getContext('2d');
      el.appendChild(cv);

      var DUR = 0.62;                     // per-particle flight
      var total = 0.3 + DUR;              // max stagger + flight
      var t0 = performance.now();

      function frame(now) {
        var t = (now - t0) / 1000;

        // the real photo fades in as particles arrive -> crisp from the start
        img.style.opacity = smooth(t, 0.26 * total, 0.9 * total).toString();

        // particles fade out over the final stretch so the photo is left clean
        var gOut = t < 0.6 * total ? 1 : 1 - (t - 0.6 * total) / (0.4 * total);
        if (gOut < 0) gOut = 0;

        cx.clearRect(0, 0, w, h);
        var dh = dot;
        for (var k = 0; k < parts.length; k++) {
          var p = parts[k];
          var lt = (t - p.dl) / DUR;
          if (lt < 0) continue;
          if (lt > 1) lt = 1;
          var e = 1 - Math.pow(1 - lt, 3);               // easeOutCubic
          var fly = lt * 1.7; if (fly > 1) fly = 1;       // quick fade-in
          var a = fly < gOut ? fly : gOut;
          if (a <= 0.01) continue;
          cx.globalAlpha = a;
          cx.fillStyle = p.c;
          var x = p.sx + (p.hx - p.sx) * e;
          var y = p.sy + (p.hy - p.sy) * e;
          cx.fillRect(x - dh / 2, y - dh / 2, dh, dh);
        }

        if (t < total) { requestAnimationFrame(frame); }
        else {
          img.style.opacity = '1';
          if (cv.parentNode) cv.parentNode.removeChild(cv);
          el.dataset.prDone = '1';
        }
      }
      requestAnimationFrame(frame);
    };

    if (img.complete && img.naturalWidth) { go(); }
    else {
      img.addEventListener('load', go, { once: true });
      img.addEventListener('error', function () { show(el); }, { once: true });
    }
  }
})();
