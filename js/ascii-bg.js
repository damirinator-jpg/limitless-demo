/* ============================================================
   LIMITLESS — animated dither background
   Recreates the 21st.dev "ascii / dither" effect on Canvas2D.
   Params (from brief): renderMode dither, bgMode blur(60),
   cellSize 9, contrast 158, density 20, coverage 100,
   animated pulse (speed 100, intensity 60). Source: swan photo.
   Sits behind all content; the hero (opaque video) covers it,
   so it only shows on the inner sections.
   ============================================================ */
(function () {
  'use strict';

  var canvas = document.getElementById('asciiBg');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- parameters ----
  var P = {
    cellSize: 9,
    contrast: 158,     // 100 = neutral
    density: 20,       // dot weight
    bgBlur: 60,        // 0-100
    bgOpacity: 100,    // 0-100
    animSpeed: 100,    // 0-100
    animIntensity: 60, // 0-100
    invert: false,
    veil: 0.5          // dark overlay for text legibility
  };

  // Bayer 4x4 ordered-dither thresholds (0..1)
  var BAYER = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5].map(function (v) { return (v + 0.5) / 16; });

  var img = new Image();
  var ready = false;
  img.onload = function () { ready = true; resize(); };
  img.onerror = function () { ready = false; };
  img.src = 'assets/swan.webp';

  var sample = document.createElement('canvas');
  var sctx = sample.getContext('2d', { willReadFrequently: true });
  var bg = document.createElement('canvas');
  var bgctx = bg.getContext('2d');

  var W = 0, H = 0, cell = P.cellSize, cols = 0, rows = 0;
  var lum = null;

  function cover(iw, ih, cw, ch) {
    var s = Math.max(cw / iw, ch / ih);
    var w = iw * s, h = ih * s;
    return { x: (cw - w) / 2, y: (ch - h) / 2, w: w, h: h };
  }

  function resize() {
    W = canvas.clientWidth || window.innerWidth;
    H = canvas.clientHeight || window.innerHeight;
    canvas.width = W; canvas.height = H;
    cell = P.cellSize;
    cols = Math.ceil(W / cell);
    rows = Math.ceil(H / cell);
    if (!ready) return;

    // sample average colour per cell by downscaling the source
    sample.width = cols; sample.height = rows;
    var r = cover(img.width, img.height, cols, rows);
    sctx.clearRect(0, 0, cols, rows);
    sctx.drawImage(img, r.x, r.y, r.w, r.h);
    var d = sctx.getImageData(0, 0, cols, rows).data;

    lum = new Float32Array(cols * rows);
    var c = P.contrast / 100;
    for (var i = 0; i < cols * rows; i++) {
      var l = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
      l = (l - 0.5) * c + 0.5;              // contrast around mid
      if (P.invert) l = 1 - l;
      lum[i] = l < 0 ? 0 : l > 1 ? 1 : l;
    }

    // pre-blurred background copy (bgMode: blur)
    bg.width = W; bg.height = H;
    var br = cover(img.width, img.height, W, H);
    bgctx.clearRect(0, 0, W, H);
    bgctx.filter = 'blur(' + (P.bgBlur / 100 * 26) + 'px)';
    bgctx.globalAlpha = P.bgOpacity / 100;
    bgctx.drawImage(img, br.x, br.y, br.w, br.h);
    bgctx.filter = 'none';
    bgctx.globalAlpha = 1;

    if (reduce) render(0);                  // single static frame
  }

  function render(pulse) {
    if (!ready || !lum) return;
    ctx.clearRect(0, 0, W, H);

    // blurred photo backdrop + dark veil for legibility
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0);
    ctx.fillStyle = 'rgba(7,7,9,' + P.veil + ')';
    ctx.fillRect(0, 0, W, H);

    // dither dots
    var dotMax = cell * 0.5 * (0.7 + P.density / 100 * 1.3);
    for (var gy = 0; gy < rows; gy++) {
      var py = gy * cell + cell / 2;
      var row = gy * cols;
      var brow = (gy & 3) * 4;
      for (var gx = 0; gx < cols; gx++) {
        var L = lum[row + gx] + pulse;
        if (L <= 0) continue;
        var th = BAYER[brow + (gx & 3)];
        if (L <= th) continue;
        var s = (L - th) / (1 - th + 1e-4);
        if (s > 1) s = 1;
        var size = s * dotMax;
        if (size < 0.8) continue;
        var tone = (165 + s * 80) | 0;
        ctx.fillStyle = 'rgba(' + tone + ',' + tone + ',' + (tone + 8) + ',' + (0.45 + 0.55 * s) + ')';
        var px = gx * cell + cell / 2;
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
    }
  }

  // ---- animation loop (pulse) ----
  var t0 = performance.now();
  var last = 0;
  var visible = true;
  function tick(now) {
    requestAnimationFrame(tick);
    if (!visible || !ready) return;
    if (now - last < 33) return;            // ~30fps cap
    last = now;
    var t = (now - t0) / 1000;
    var speed = 0.25 + (P.animSpeed / 100) * 0.9;
    var amp = (P.animIntensity / 100) * 0.26;
    render(amp * Math.sin(t * speed * Math.PI * 2));
  }

  function vis() { visible = !document.hidden && !reduce; }
  document.addEventListener('visibilitychange', vis);
  vis();

  if (!reduce) requestAnimationFrame(tick);

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(resize, 150);
  });
})();
