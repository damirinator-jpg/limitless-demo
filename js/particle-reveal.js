/* ============================================================
   LIMITLESS — particle-dissolve reveal
   A dense cloud of tiny particles converges and dissolves
   straight into the crisp photo — the real image fades in as
   the particles arrive, so there is no blocky low-res stage.
   Runs on every photo (.preveal) and on the 360 product stage.
   ============================================================ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var targets = Array.prototype.slice.call(document.querySelectorAll('.preveal'));

  // the product viewer (360 stage) is handled specially (contain-fit + rotation pause)
  var stageEl = document.getElementById('stage');

  function showImg(im) {
    if (im) { im.style.transition = 'opacity .4s ease'; im.style.opacity = '1'; }
  }
  function show(el) {
    showImg(el.querySelector('img'));
    el.dataset.prDone = '1';
  }
  function finishStage() {
    if (!stageEl) return;
    var im = stageEl.querySelector('img');
    if (im) im.style.opacity = '';            // hand opacity back to main.js (.is-active)
    window.__stageReveal = false;
    stageEl.dataset.prDone = '1';
    document.dispatchEvent(new Event('stageRevealDone'));
  }

  if (reduce || !('IntersectionObserver' in window)) {
    targets.forEach(show);
    return;                                    // leave the stage to main.js
  }

  // hide the stage's front frame up front and hold auto-rotate until it resolves
  if (stageEl) {
    var sImg = stageEl.querySelector('img');
    if (sImg) sImg.style.opacity = '0';
    window.__stageReveal = true;
  }

  setTimeout(function () {
    targets.forEach(function (el) { if (!el.dataset.prDone) show(el); });
    if (stageEl && !stageEl.dataset.prDone) finishStage();
  }, 8000);

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      run(e.target, e.target === stageEl);
    });
  }, { threshold: 0.22, rootMargin: '0px 0px -5% 0px' });

  targets.forEach(function (el) { io.observe(el); });
  if (stageEl) io.observe(stageEl);

  function drawFit(c, img, w, h, contain) {
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return false;
    var s = contain ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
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

  function run(el, isStage) {
    var img = el.querySelector('img');
    if (!img) { isStage ? finishStage() : show(el); return; }

    var go = function () {
      var w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) { isStage ? finishStage() : show(el); return; }

      var off = document.createElement('canvas');
      off.width = w; off.height = h;
      if (!drawFit(off.getContext('2d'), img, w, h, isStage)) {
        isStage ? finishStage() : show(el); return;
      }

      // dense, fine grid -> lots of tiny particles
      var cs = Math.max(3, Math.round(Math.min(w, h) / 70));
      var cols = Math.ceil(w / cs), rows = Math.ceil(h / cs);
      while (cols * rows > 16000 && cs < 18) { cs++; cols = Math.ceil(w / cs); rows = Math.ceil(h / cs); }

      var small = document.createElement('canvas');
      small.width = cols; small.height = rows;
      var sctx = small.getContext('2d', { willReadFrequently: true });
      sctx.drawImage(off, 0, 0, cols, rows);
      var d = sctx.getImageData(0, 0, cols, rows).data;

      var dot = Math.max(1.3, cs * 0.5);
      var parts = [];
      for (var gy = 0; gy < rows; gy++) {
        for (var gx = 0; gx < cols; gx++) {
          var i = (gy * cols + gx) * 4;
          if (d[i + 3] < 8) continue;                 // skip transparent (letterbox) cells
          var hx = gx * cs + cs / 2, hy = gy * cs + cs / 2;
          var ang = Math.random() * Math.PI * 2;
          var dist = 24 + Math.random() * 90;
          parts.push({
            hx: hx, hy: hy,
            sx: hx + Math.cos(ang) * dist,
            sy: hy + Math.sin(ang) * dist,
            dl: Math.random() * 0.5,
            c: 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')'
          });
        }
      }

      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.className = 'pr-canvas';
      var cx = cv.getContext('2d');
      el.appendChild(cv);

      var DUR = 0.95;                      // per-particle flight (slower)
      var total = 0.5 + DUR;               // max stagger + flight
      var t0 = performance.now();

      function frame(now) {
        var t = (now - t0) / 1000;

        // the real photo fades in as particles arrive -> crisp, never blocky
        img.style.opacity = smooth(t, 0.3 * total, 0.92 * total).toString();

        // particles fade out over the final stretch, leaving the clean photo
        var gOut = t < 0.62 * total ? 1 : 1 - (t - 0.62 * total) / (0.38 * total);
        if (gOut < 0) gOut = 0;

        cx.clearRect(0, 0, w, h);
        for (var k = 0; k < parts.length; k++) {
          var p = parts[k];
          var lt = (t - p.dl) / DUR;
          if (lt < 0) continue;
          if (lt > 1) lt = 1;
          var e = 1 - Math.pow(1 - lt, 3);              // easeOutCubic
          var fly = lt * 1.6; if (fly > 1) fly = 1;      // quick fade-in
          var a = fly < gOut ? fly : gOut;
          if (a <= 0.01) continue;
          cx.globalAlpha = a;
          cx.fillStyle = p.c;
          cx.fillRect(p.sx + (p.hx - p.sx) * e - dot / 2, p.sy + (p.hy - p.sy) * e - dot / 2, dot, dot);
        }

        if (t < total) { requestAnimationFrame(frame); }
        else {
          if (cv.parentNode) cv.parentNode.removeChild(cv);
          if (isStage) { finishStage(); } else { img.style.opacity = '1'; el.dataset.prDone = '1'; }
        }
      }
      requestAnimationFrame(frame);
    };

    if (img.complete && img.naturalWidth) { go(); }
    else {
      img.addEventListener('load', go, { once: true });
      img.addEventListener('error', function () { isStage ? finishStage() : show(el); }, { once: true });
    }
  }
})();
