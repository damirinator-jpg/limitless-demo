/* ============================================================
   LIMITLESS — interactions
   ============================================================ */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- INTRO ---------- */
  var intro = document.getElementById('intro');
  function hideIntro(){ if(intro){ intro.classList.add('done'); } }
  if (reduce){ hideIntro(); }
  else {
    window.addEventListener('load', function(){ setTimeout(hideIntro, 2500); });
    setTimeout(hideIntro, 3600); // safety
  }

  /* ---------- NAV solid on scroll ---------- */
  var nav = document.getElementById('nav');
  function onScroll(){
    if (window.scrollY > window.innerHeight * 0.75) nav.classList.add('solid');
    else nav.classList.remove('solid');
  }
  onScroll();
  window.addEventListener('scroll', onScroll, {passive:true});

  /* ---------- HERO VIDEO (play in view, pause when hidden) ---------- */
  var hv = document.getElementById('heroVideo');
  if (hv){
    var hvVisible = true;
    var hvUpdate = function(){
      if (reduce || document.hidden || !hvVisible){ hv.pause(); }
      else { var p = hv.play(); if (p && p.catch) p.catch(function(){}); }
    };
    document.addEventListener('visibilitychange', hvUpdate);
    if ('IntersectionObserver' in window){
      new IntersectionObserver(function(e){ hvVisible = e[0].isIntersecting; hvUpdate(); }).observe(hv);
    }
    hvUpdate();
  }

  /* ---------- REVEAL on view ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(e){
        if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, {threshold:0.12, rootMargin:'0px 0px -8% 0px'});
    reveals.forEach(function(el){ io.observe(el); });
  } else {
    reveals.forEach(function(el){ el.classList.add('in'); });
  }

  /* ============================================================
     PRODUCT 360 VIEWER
     frames: 0=front, 1=side, 2=back ; sequence loops f->s->b->s
     ============================================================ */
  var stage   = document.getElementById('stage');
  var framesW = document.getElementById('frames');
  var imgs    = framesW ? framesW.querySelectorAll('img') : [];
  var dots    = Array.prototype.slice.call(document.querySelectorAll('#dots .dot'));
  var angleEl = document.getElementById('angleName');
  var names   = ['Front','Side','Back'];
  var seq     = [0,1,2,1];       // pseudo-360 loop
  var seqPos  = 0;
  var cur     = 0;
  var auto    = null;
  var paused  = false;

  function show(i){
    cur = ((i % imgs.length) + imgs.length) % imgs.length;
    imgs.forEach(function(im){ im.classList.toggle('is-active', +im.dataset.i === cur); });
    dots.forEach(function(d){ d.classList.toggle('is-on', +d.dataset.i === cur); });
    if (angleEl) angleEl.textContent = names[cur];
  }
  function step(){
    seqPos = (seqPos + 1) % seq.length;
    show(seq[seqPos]);
  }
  function startAuto(){
    if (reduce || paused || auto || window.__stageReveal) return;
    auto = setInterval(step, 1500);
  }
  function stopAuto(){ if (auto){ clearInterval(auto); auto = null; } }
  function syncSeq(){ // align seq pointer to current frame
    var p = seq.indexOf(cur); if (p >= 0) seqPos = p;
  }

  if (imgs.length){
    show(0);

    // only auto-rotate while in view
    if ('IntersectionObserver' in window){
      var vo = new IntersectionObserver(function(es){
        es.forEach(function(e){
          if (e.isIntersecting && !paused) startAuto(); else stopAuto();
        });
      }, {threshold:0.3});
      vo.observe(stage);
    } else { startAuto(); }

    // start auto-rotate once the particle-dissolve reveal finishes
    document.addEventListener('stageRevealDone', function(){ startAuto(); });

    // dots
    dots.forEach(function(d){
      d.addEventListener('click', function(){ pauseUser(); show(+d.dataset.i); syncSeq(); });
    });
    // arrows
    var prev = document.getElementById('prev');
    var next = document.getElementById('next');
    if (prev) prev.addEventListener('click', function(){ pauseUser(); show(cur-1); syncSeq(); });
    if (next) next.addEventListener('click', function(){ pauseUser(); show(cur+1); syncSeq(); });

    function pauseUser(){
      paused = true; stopAuto(); stage.classList.add('touched');
    }

    /* ---------- DRAG to rotate ---------- */
    var dragging = false, startX = 0, acc = 0;
    var THRESH = 46; // px per frame change

    function down(x){
      dragging = true; startX = x; acc = 0;
      pauseUser(); stage.classList.add('dragging');
    }
    function move(x){
      if (!dragging) return;
      var dx = x - startX; startX = x; acc += dx;
      while (acc > THRESH){ show(cur+1); syncSeq(); acc -= THRESH; }
      while (acc < -THRESH){ show(cur-1); syncSeq(); acc += THRESH; }
    }
    function up(){ dragging = false; stage.classList.remove('dragging'); }

    stage.addEventListener('mousedown', function(e){ e.preventDefault(); down(e.clientX); });
    window.addEventListener('mousemove', function(e){ move(e.clientX); });
    window.addEventListener('mouseup', up);

    stage.addEventListener('touchstart', function(e){ down(e.touches[0].clientX); }, {passive:true});
    stage.addEventListener('touchmove', function(e){ move(e.touches[0].clientX); }, {passive:true});
    stage.addEventListener('touchend', up);

    // keyboard
    stage.setAttribute('tabindex','0');
    stage.addEventListener('keydown', function(e){
      if (e.key === 'ArrowRight'){ pauseUser(); show(cur+1); syncSeq(); }
      if (e.key === 'ArrowLeft'){ pauseUser(); show(cur-1); syncSeq(); }
    });
  }

  /* ---------- SIZE picker ---------- */
  var sizes = document.getElementById('sizes');
  if (sizes){
    sizes.addEventListener('click', function(e){
      var b = e.target.closest('.size'); if (!b) return;
      sizes.querySelectorAll('.size').forEach(function(s){ s.classList.remove('is-on'); });
      b.classList.add('is-on');
    });
  }

  /* ---------- ADD TO CART ---------- */
  var add = document.getElementById('addcart');
  if (add){
    add.addEventListener('click', function(){
      if (add.classList.contains('added')) return;
      add.classList.add('added');
      setTimeout(function(){ add.classList.remove('added'); }, 2200);
    });
  }

  /* ---------- LIGHTBOX ---------- */
  var lb    = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var lbClose = document.getElementById('lbClose');
  function openLB(src, alt){
    if (!lb || !src) return;
    lbImg.src = src; lbImg.alt = alt || '';
    lb.classList.add('on'); lb.setAttribute('aria-hidden','false');
    document.documentElement.style.overflow = 'hidden';
  }
  function closeLB(){
    if (!lb) return;
    lb.classList.remove('on'); lb.setAttribute('aria-hidden','true');
    document.documentElement.style.overflow = '';
  }
  if (lb){
    // product zoom button -> current frame
    var zoom = document.getElementById('zoom');
    if (zoom && imgs.length){
      zoom.addEventListener('click', function(e){
        e.stopPropagation();
        openLB(imgs[cur].src, 'Limitless jeans');
      });
    }
    // any element with data-zoom
    document.querySelectorAll('[data-zoom]').forEach(function(el){
      var src = el.getAttribute('data-zoom');
      var im  = el.querySelector('img');
      el.addEventListener('click', function(){ openLB(src, im ? im.alt : ''); });
      el.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); openLB(src, im ? im.alt : ''); }
      });
    });
    lb.addEventListener('click', closeLB);
    if (lbClose) lbClose.addEventListener('click', function(e){ e.stopPropagation(); closeLB(); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeLB(); });
  }
})();
