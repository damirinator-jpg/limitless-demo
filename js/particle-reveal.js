/* ============================================================
   LIMITLESS — particle-assemble reveal
   Photos scatter in as particles and assemble into the image
   when they scroll into view. Targets elements with .preveal.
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

  // failsafe: never leave an image hidden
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

  function run(el) {
    var img = el.querySelector('img');
    if (!img) { return; }

    var go = function () {
      var w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) { show(el); return; }

      // render image, then sample into a cell grid
      var off = document.createElement('canvas');
      off.width = w; off.height = h;
      if (!drawCover(off.getContext('2d'), img, w, h)) { show(el); return; }

      var cs = Math.max(7, Math.round(Math.min(w, h) / 28));
      var cols = Math.ceil(w / cs), rows = Math.ceil(h / cs);
      var small = document.createElement('canvas');
      small.width = cols; small.height = rows;
      var sctx = small.getContext('2d', { willReadFrequently: true });
      sctx.drawImage(off, 0, 0, cols, rows);
      var d = sctx.getImageData(0, 0, cols, rows).data;

      var parts = [];
      for (var gy = 0; gy < rows; gy++) {
        for (var gx = 0; gx < cols; gx++) {
          var i = (gy * cols + gx) * 4;
          if (d[i + 3] < 8) continue;
          var hx = gx * cs, hy = gy * cs;
          var ang = Math.random() * Math.PI * 2;
          var dist = 36 + Math.random() * 90;
          parts.push({
            hx: hx, hy: hy,
            sx: hx + Math.cos(ang) * dist,
            sy: hy + Math.sin(ang) * dist,
            dl: Math.random() * 0.4,
            c: 'rgb(' + d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ')'
          });
        }
      }

      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      cv.className = 'pr-canvas';
      el.appendChild(cv);
      var cx = cv.getContext('2d');

      var DUR = 0.9, t0 = performance.now();
      function frame(now) {
        var t = (now - t0) / 1000;
        cx.clearRect(0, 0, w, h);
        var done = true;
        for (var k = 0; k < parts.length; k++) {
          var p = parts[k];
          var lt = (t - p.dl) / DUR;
          if (lt < 0) { done = false; continue; }
          if (lt < 1) done = false; else lt = 1;
          var e = 1 - Math.pow(1 - lt, 3);           // easeOutCubic
          cx.globalAlpha = lt;
          cx.fillStyle = p.c;
          cx.fillRect(p.sx + (p.hx - p.sx) * e, p.sy + (p.hy - p.sy) * e, cs + 0.6, cs + 0.6);
        }
        if (!done) { requestAnimationFrame(frame); }
        else {
          img.style.opacity = '1';
          cv.style.transition = 'opacity .35s ease';
          cv.style.opacity = '0';
          setTimeout(function () { if (cv.parentNode) cv.parentNode.removeChild(cv); }, 420);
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
