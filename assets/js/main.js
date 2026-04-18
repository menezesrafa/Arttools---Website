/* ── Features section animations ───────────────────────────────── */
(function () {
  'use strict';

  /* ─── ENTRANCE ANIMATIONS (ScrollTrigger) ─── */
  const featTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#features',
      start: 'top 72%',
      toggleActions: 'play none none none',
    },
    defaults: { ease: 'power3.out' },
  });

  // Eyebrow
  featTl.to('#feat-eyebrow', { opacity: 1, y: 0, duration: .9 }, 0);

  // Headline lines
  featTl.to('.feat-hl-inner', {
    y: '0%', opacity: 1, duration: 1.1, stagger: .1, ease: 'power4.out',
  }, .15);

  // Intro paragraph
  featTl.to('#feat-intro', { opacity: 1, y: 0, duration: 1 }, .55);

  // Accordion items stagger
  featTl.to('.acc-item', {
    opacity: 1, y: 0, duration: .75, stagger: .08, ease: 'power2.out',
  }, .7);

  // Image wrap
  featTl.to('#feat-image-wrap', {
    opacity: 1, x: 0, scale: 1, duration: 1.3, ease: 'expo.out',
  }, .2);

  // Badges
  featTl.to(['#fb-1', '#fb-2', '#fb-3'], {
    opacity: 1, duration: .8, stagger: .12, ease: 'power2.out',
  }, 1.2);

  // Corner label
  featTl.to('.feat-corner-label', { opacity: 1, duration: .8 }, 1.4);

  /* ─── IMAGE PARALLAX ─── */
  gsap.to('#feat-image', {
    scrollTrigger: {
      trigger: '#features',
      start: 'top bottom',
      end: 'bottom top',
      scrub: 1.2,
    },
    y: -60,
    ease: 'none',
  });

  /* ─── BADGE FLOAT MICROANIMATION ─── */
  gsap.to('#fb-1', {
    y: -10, duration: 3.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0,
  });
  gsap.to('#fb-2', {
    y: 10, duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: .8,
  });
  gsap.to('#fb-3', {
    y: -7, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.5,
  });

  /* ─── EXIT ANIMATION (ao sair da viewport) ─── */
  // fromTo com immediateRender:false:
  //   • "from" define o estado em progress=0 (para o scrub saber para onde
  //     reverter ao subir), mas NÃO é aplicado ao elemento na criação do tween.
  //   • Sem isso, gsap.to() captura opacity:0 do CSS (antes da entrada rodar)
  //     e ao rolar para cima "reverte" para 0 — fazendo o elemento sumir.
  gsap.fromTo('#feat-left',
    { y: 0, opacity: 1 },
    {
      immediateRender: false,
      scrollTrigger: {
        trigger: '#features',
        start: 'bottom 40%',
        end: 'bottom top',
        scrub: 1,
      },
      y: -40,
      opacity: 0,
      ease: 'none',
    }
  );

  gsap.fromTo('#feat-image-wrap',
    { y: 0, opacity: 1 },
    {
      immediateRender: false,
      scrollTrigger: {
        trigger: '#features',
        start: 'bottom 40%',
        end: 'bottom top',
        scrub: 1,
      },
      y: -30,
      opacity: 0,
      ease: 'none',
    }
  );

  /* ─── ACCORDION LOGIC ─── */
  document.querySelectorAll('.acc-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item     = btn.closest('.acc-item');
      const isOpen   = item.classList.contains('is-open');
      const allItems = document.querySelectorAll('.acc-item');

      // Close all
      allItems.forEach((el) => el.classList.remove('is-open'));

      // Open clicked (if it was closed)
      if (!isOpen) {
        item.classList.add('is-open');

        // Pulse the image badge nearest to this item
        const idx = parseInt(item.dataset.index, 10);
        const badges = ['#fb-1', '#fb-3', '#fb-2', '#fb-1', '#fb-3', '#fb-2'];
        gsap.fromTo(badges[idx] || '#fb-1',
          { scale: 1 },
          { scale: 1.1, duration: .25, yoyo: true, repeat: 1, ease: 'power2.out' }
        );
      }
    });
  });

  // Open first item on entrance
  ScrollTrigger.create({
    trigger: '#features',
    start: 'top 60%',
    once: true,
    onEnter() {
      document.querySelector('.acc-item[data-index="0"]').classList.add('is-open');
    },
  });

})();

/* ============================================================ */

(function () {
  'use strict';

  /* ════════════════════════════════════════════════════════════════════
     PERFORMANCE STACK
     ─────────────────────────────────────────────────────────────────
     Problem with direct video.currentTime = scrollProgress:
       • Each seek is async → browser decodes in a worker thread
       • Scroll fires faster than decoding → frames queue up → jank
       • No control over when the decoded frame actually paints

     Solution used here:
       1. Canvas as display surface (not <video> element)
       2. requestVideoFrameCallback (rVFC) — fires ONLY when a real
          decoded frame is ready, perfectly timed with the compositor
       3. Lerp in GSAP ticker — scroll updates only a targetTime,
          the ticker smoothly interpolates currentTime toward it at 60fps
          This decouples the "fast" scroll events from the "slow" decode
       4. Fallback RAF loop for browsers without rVFC
  ════════════════════════════════════════════════════════════════════ */

  gsap.registerPlugin(ScrollTrigger);

  /* ─── 1. LENIS SMOOTH SCROLL ─────────────────────────────────────── */
  const lenis = new Lenis({
    duration: 1.4,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  /* ─── 2. CANVAS SETUP ────────────────────────────────────────────── */
  const canvas    = document.getElementById('hero-canvas');
  const video     = document.getElementById('hero-video');
  const progFill  = document.getElementById('video-progress-fill');

  // 2d context with alpha:false = faster compositing (no alpha blending)
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false });

  // Physical pixel size — only resize when needed
  let cW = 0, cH = 0;

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w   = canvas.offsetWidth;
    const h   = canvas.offsetHeight;
    if (w === cW && h === cH) return;
    canvas.width  = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);
    cW = w; cH = h;
  }

  // Run once immediately, and on resize (debounced)
  resizeCanvas();
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 150);
  });

  /* ─── 3. COVER-FIT DRAW ──────────────────────────────────────────── */
  // Replicates CSS object-fit: cover on canvas
  function drawCover() {
    if (!video.videoWidth || !video.videoHeight) return;

    const dW = canvas.offsetWidth;
    const dH = canvas.offsetHeight;
    const vAR = video.videoWidth  / video.videoHeight;
    const dAR = dW / dH;

    let sx, sy, sw, sh;
    if (vAR > dAR) {
      // Video is wider → crop sides
      sh = video.videoHeight;
      sw = sh * dAR;
      sx = (video.videoWidth - sw) / 2;
      sy = 0;
    } else {
      // Video is taller → crop top/bottom
      sw = video.videoWidth;
      sh = sw / dAR;
      sx = 0;
      sy = (video.videoHeight - sh) / 2;
    }

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dW, dH);
  }

  /* ─── 4. FRAME-CALLBACK LOOP ─────────────────────────────────────── */
  // requestVideoFrameCallback fires exactly when a new decoded frame
  // is available and about to be composited — zero wasted paints
  const supportsRVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;

  if (supportsRVFC) {
    const onFrame = () => {
      drawCover();
      video.requestVideoFrameCallback(onFrame);
    };
    video.requestVideoFrameCallback(onFrame);
  } else {
    // Fallback: plain RAF — still draws whenever a frame might be ready
    const fallback = () => {
      if (video.readyState >= 2) drawCover();
      requestAnimationFrame(fallback);
    };
    requestAnimationFrame(fallback);
  }

  /* ─── 5. SEEK GATE ENGINE ───────────────────────────────────────────
     Problem: sending currentTime writes faster than the browser decodes
     builds a seek queue → frames arrive late → stutter in middle/end.

     Solution: "seek gate"
       • Only ONE seek in flight at a time
       • While seeking, store only the LATEST target (discard intermediates)
       • On 'seeked', immediately dispatch the pending target (if any)
       • Use fastSeek() where available → snaps to nearest keyframe,
         orders of magnitude faster than exact seeks
  ─────────────────────────────────────────────────────────────────── */
  let targetTime  = 0;
  let isSeeking   = false;
  let pendingTime = null; // only the most recent queued target

  function doSeek(t) {
    if (!video.duration) return;
    const clamped = Math.max(0, Math.min(t, video.duration - 0.001));

    if (isSeeking) {
      // Drop any older queued seek — keep only the freshest
      pendingTime = clamped;
      return;
    }

    isSeeking = true;
    // fastSeek() → nearest keyframe (much faster); falls back to currentTime
    if (typeof video.fastSeek === 'function') {
      video.fastSeek(clamped);
    } else {
      video.currentTime = clamped;
    }
  }

  // When the browser finishes decoding, dispatch the pending seek (if any)
  video.addEventListener('seeked', () => {
    isSeeking = false;
    if (pendingTime !== null) {
      const t    = pendingTime;
      pendingTime = null;
      doSeek(t);
    }
  });

  // GSAP ticker checks if we need to seek (> 2 frames of drift)
  gsap.ticker.add(() => {
    if (!video.duration) return;
    if (Math.abs(targetTime - video.currentTime) > 0.033) {
      doSeek(targetTime);
    }
  });

  /* ─── 6. PRE-BUFFER TRICK ────────────────────────────────────────────
     Seeking to the very end forces the browser to download and cache
     the full file. After that, ALL seeks hit RAM — no disk/network lag.
     A loading overlay hides this operation from the user.
  ─────────────────────────────────────────────────────────────────── */
  const loadingEl = document.getElementById('hero-loading');

  function preBuffer() {
    // Seek to near end → forces browser to download & cache the full file
    video.currentTime = video.duration - 0.05;

    video.addEventListener('seeked', () => {
      // Reset to beginning
      video.currentTime = 0;

      video.addEventListener('seeked', () => {
        // All frames are now in browser cache → seeks will be instant
        if (loadingEl) {
          gsap.to(loadingEl, {
            opacity: 0, duration: 0.6, ease: 'power2.out',
            onComplete: () => loadingEl.remove(),
          });
        }
        initScrub();

        // Trigger entry animation now that canvas is ready
        if (typeof window.__heroReady === 'function') {
          window.__heroReady();
        }
      }, { once: true });

    }, { once: true });
  }

  /* ─── 7. SCROLLTRIGGER — VIDEO SCRUB ─────────────────────────────── */
  function initScrub() {
    ScrollTrigger.create({
      trigger: '#hero-scene',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate(self) {
        const p = self.progress;

        // Only update the target — seek gate handles the rest
        if (video.duration) targetTime = p * video.duration;

        // Progress bar
        if (progFill) progFill.style.width = (p * 100) + '%';

        // Fade scroll hint
        gsap.set('#scroll-indicator', { opacity: Math.max(0, 1 - p * 8) });
      },
    });

    // Parallax on separate slower track (doesn't affect video decode)
    ScrollTrigger.create({
      trigger: '#hero-scene',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1.6,
      onUpdate(self) {
        const p = self.progress;

        gsap.set('.hero-content',  { y: p * -55 });
        gsap.set('#chip-material', { y: p * -90 });
        gsap.set('#chip-weight',   { y: p * -60 });
        gsap.set('#chip-series',   { y: p * -75 });
        gsap.set('#hero-canvas',   { scale: 1 + p * 0.035 });

        const fs = 0.78;
        const fo = p > fs ? Math.max(0, 1 - (p - fs) / (1 - fs)) : 1;
        gsap.set('.hero-content', { opacity: fo });
      },
    });
  }

  // Kick off pre-buffer once duration is known
  function onMetadata() {
    preBuffer();
  }

  if (video.readyState >= 1) {
    onMetadata();
  } else {
    video.addEventListener('loadedmetadata', onMetadata, { once: true });
  }

  /* ─── 8. ENTRY ANIMATIONS ────────────────────────────────────────── */
  // Called after pre-buffer completes (canvas is already warm)
  function playEntryAnimation() {
    drawCover();

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.to('#nav', { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, 0);
    tl.to('#hero-canvas', { opacity: 1, scale: 1, duration: 1.8, ease: 'expo.out' }, 0.1);
    tl.to('#hero-eyebrow', { opacity: 1, y: 0, duration: 1 }, 0.5);
    tl.to(['#hl-1', '#hl-2', '#hl-3'], {
      y: '0%', opacity: 1, duration: 1.15, stagger: 0.11, ease: 'power4.out',
    }, 0.65);
    tl.to('#hero-subtitle',    { opacity: 1, y: 0, duration: 1 }, 1.05);
    tl.to('#hero-actions-col', { opacity: 1, y: 0, duration: 1 }, 1.1);
    tl.to('#chip-material', { opacity: 1, x: 0, duration: 1, ease: 'expo.out' }, 1.3);
    tl.to('#chip-weight',   { opacity: 1, x: 0, duration: 1, ease: 'expo.out' }, 1.45);
    tl.to('#chip-series',   { opacity: 1, x: 0, duration: 1, ease: 'expo.out' }, 1.35);
    tl.to('#scroll-indicator', { opacity: 1, duration: 1 }, 1.6);
  }

  // Expose so preBuffer() can call it after the warm-up seek completes
  window.__heroReady = playEntryAnimation;

  /* ─── 8. NAV STATE ───────────────────────────────────────────────── */
  ScrollTrigger.create({
    trigger: 'body',
    start: '60px top',
    onEnter:     () => document.getElementById('nav').classList.add('scrolled'),
    onLeaveBack: () => document.getElementById('nav').classList.remove('scrolled'),
  });

  /* ─── 9. MAGNETIC BUTTONS ────────────────────────────────────────── */
  document.querySelectorAll('.btn-primary, .btn-secondary').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const r  = btn.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width  / 2) * 0.2;
      const dy = (e.clientY - r.top  - r.height / 2) * 0.2;
      gsap.to(btn, { x: dx, y: dy, duration: 0.4, ease: 'power2.out' });
    });
    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1, 0.5)' });
    });
  });

  /* ─── 10. CHIP HOVER ─────────────────────────────────────────────── */
  document.querySelectorAll('.detail-chip').forEach((chip) => {
    chip.addEventListener('mouseenter', () =>
      gsap.to(chip, { scale: 1.05, duration: 0.35, ease: 'power2.out' }));
    chip.addEventListener('mouseleave', () =>
      gsap.to(chip, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' }));
  });

  /* ─── 11. AFTER-HERO REVEAL ──────────────────────────────────────── */
  gsap.from('.after-hero-content > *', {
    scrollTrigger: {
      trigger: '.after-hero',
      start: 'top 80%',
      toggleActions: 'play none none none',
    },
    opacity: 0, y: 28, filter: 'blur(10px)',
    duration: 1.1, stagger: 0.14, ease: 'power3.out',
  });

})();

/* ============================================================ */

/* ── Terceira dobra — animações ─────────────────────────────────── */
(function () {
  'use strict';

  /* ── STATS SECTION ─────────────────────────────────────────── */

  // Eyebrow + headline
  const statsTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#stats',
      start: 'top 72%',
      toggleActions: 'play none none none',
    },
    defaults: { ease: 'power3.out' },
  });

  statsTl.to('.stats-eyebrow', { opacity: 1, y: 0, duration: .9 }, 0);
  statsTl.to('.s-inner', { y: '0%', opacity: 1, duration: 1.1, stagger: .1, ease: 'power4.out' }, .15);
  statsTl.to('.stat-card', { opacity: 1, y: 0, duration: .85, stagger: .1, ease: 'power2.out' }, .55);

  // Animated number counters
  function animateCounter(el, target) {
    const obj = { val: 0 };
    gsap.to(obj, {
      val: target, duration: 2.2, ease: 'power2.out',
      onUpdate() { el.textContent = Math.round(obj.val); },
    });
  }

  ScrollTrigger.create({
    trigger: '#stats-grid',
    start: 'top 75%',
    once: true,
    onEnter() {
      document.querySelectorAll('.stat-card[data-count]').forEach((card) => {
        const target = parseInt(card.dataset.count, 10);
        const valEl  = card.querySelector('.stat-value');
        if (valEl) animateCounter(valEl, target);
      });
    },
  });

  /* ── VERDICT SECTION ───────────────────────────────────────── */

  // Quote mark
  gsap.to('.vd-quote-mark', {
    scrollTrigger: { trigger: '#verdict', start: 'top 75%', toggleActions: 'play none none none' },
    opacity: 1, scale: 1, duration: 1.2, ease: 'expo.out',
  });

  // Quote text — split by words
  const quoteEl = document.getElementById('vd-quote');
  if (typeof SplitType !== 'undefined' && quoteEl) {
    const split = new SplitType(quoteEl, { types: 'words' });
    gsap.set(split.words, { opacity: 0, y: 18, filter: 'blur(6px)' });
    gsap.to(split.words, {
      scrollTrigger: { trigger: '#verdict', start: 'top 68%', toggleActions: 'play none none none' },
      opacity: 1, y: 0, filter: 'blur(0px)',
      duration: .8, stagger: .035, ease: 'power3.out', delay: .3,
    });
  }

  // Attribution + stars
  gsap.to('#vd-attr', {
    scrollTrigger: { trigger: '#verdict', start: 'top 65%', toggleActions: 'play none none none' },
    opacity: 1, y: 0, duration: .9, ease: 'power2.out', delay: .9,
  });

  // Stars stagger
  gsap.to('#vd-stars', {
    scrollTrigger: { trigger: '#verdict', start: 'top 65%', toggleActions: 'play none none none' },
    opacity: 1, duration: .1, delay: 1.2,
    onComplete() {
      gsap.to('#vd-stars span', {
        opacity: 1, scale: 1,
        duration: .4, stagger: .08, ease: 'back.out(2)',
      });
    },
  });

  // Marquee
  gsap.to('#vd-marquee', {
    scrollTrigger: { trigger: '#vd-marquee', start: 'top 85%', toggleActions: 'play none none none' },
    opacity: 1, duration: 1, ease: 'power2.out',
  });

  // Divider
  gsap.from('.vd-divider', {
    scrollTrigger: { trigger: '.vd-divider', start: 'top 85%', toggleActions: 'play none none none' },
    scaleX: 0, duration: 1.2, ease: 'power3.out',
    onStart() { gsap.set('.vd-divider', { opacity: 1 }); },
  });

  // Pricing label
  gsap.to('.vd-pricing-label', {
    scrollTrigger: { trigger: '#vd-pricing', start: 'top 82%', toggleActions: 'play none none none' },
    opacity: 1, duration: .8, ease: 'power2.out',
  });

  // Price cards
  gsap.to(['#vdc-1', '#vdc-2'], {
    scrollTrigger: { trigger: '#vd-pricing', start: 'top 78%', toggleActions: 'play none none none' },
    opacity: 1, y: 0, duration: 1, stagger: .15, ease: 'power3.out', delay: .2,
  });

  // Footnote
  gsap.to('.vd-footnote', {
    scrollTrigger: { trigger: '.vd-footnote', start: 'top 92%', toggleActions: 'play none none none' },
    opacity: 1, duration: .8, ease: 'power2.out',
  });

  /* ── FLASHLIGHT ON CARDS ───────────────────────────────────── */
  document.querySelectorAll('.vd-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ── MAGNETIC CARD BUTTONS ─────────────────────────────────── */
  document.querySelectorAll('.vdc-btn').forEach((btn) => {
    btn.addEventListener('mousemove', (e) => {
      const r  = btn.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width / 2) * 0.18;
      const dy = (e.clientY - r.top - r.height / 2) * 0.18;
      gsap.to(btn, { x: dx, y: dy, duration: .4, ease: 'power2.out' });
    });
    btn.addEventListener('mouseleave', () => {
      gsap.to(btn, { x: 0, y: 0, duration: .65, ease: 'elastic.out(1,0.5)' });
    });
  });

  /* ── STAT CARDS HOVER PARALLAX ─────────────────────────────── */
  document.querySelectorAll('.stat-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const r  = card.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width  - .5) * 10;
      const dy = ((e.clientY - r.top)  / r.height - .5) * 8;
      gsap.to(card, { rotationX: -dy, rotationY: dx, duration: .5,
        ease: 'power2.out', transformPerspective: 800 });
    });
    card.addEventListener('mouseleave', () => {
      gsap.to(card, { rotationX: 0, rotationY: 0, duration: .7, ease: 'elastic.out(1,.5)' });
    });
  });

  /* ── MARQUEE PAUSE ON HOVER ────────────────────────────────── */
  const marqContent = document.querySelector('.vd-marquee-content');
  if (marqContent) {
    marqContent.addEventListener('mouseenter', () => {
      marqContent.style.animationPlayState = 'paused';
    });
    marqContent.addEventListener('mouseleave', () => {
      marqContent.style.animationPlayState = 'running';
    });
  }

  /* ── DUPLICATE MARQUEE FOR SEAMLESS LOOP ───────────────────── */
  const track = document.querySelector('.vd-marquee-track');
  if (track && marqContent) {
    const clone = marqContent.cloneNode(true);
    track.appendChild(clone);
  }

})();

/* ============================================================ */

/* ── Quarta dobra — animações ───────────────────────────────────── */
(function () {
  'use strict';

  /* ─── Entrance timeline ─────────────────────────────────── */
  const mfTl = gsap.timeline({
    scrollTrigger: {
      trigger: '#manifesto',
      start: 'top 68%',
      toggleActions: 'play none none none',
    },
    defaults: { ease: 'power3.out' },
  });

  // Eyebrow
  mfTl.to('#mf-eyebrow', { opacity: 1, y: 0, duration: .9 }, 0);

  // Card wrap — escala e sobe
  mfTl.to('#mf-card-wrap', {
    opacity: 1, scale: 1, y: 0, duration: 1.4, ease: 'expo.out',
  }, .15);

  // Badge
  mfTl.to('#mf-badge', { opacity: 1, y: 0, duration: .8 }, .6);

  // Headline lines (masked)
  mfTl.to('.mf-hl-inner', {
    y: '0%', opacity: 1, duration: 1.1, stagger: .1, ease: 'power4.out',
  }, .75);

  // Body
  mfTl.to('#mf-body', { opacity: 1, y: 0, duration: 1 }, 1.1);

  // Dots
  mfTl.to('#mf-div-dots', { opacity: 1, duration: .6 }, 1.3);

  // Stats
  mfTl.to('#mf-stats', { opacity: 1, y: 0, duration: .9 }, 1.35);

  // CTA
  mfTl.to('#mf-cta', { opacity: 1, y: 0, duration: .9 }, 1.5);

  // Footer
  mfTl.to('#mf-footer', { opacity: 1, duration: .8 }, 1.7);

  /* ─── Subtle parallax no vídeo de fundo ─────────────────── */
  gsap.to('.mf-video', {
    scrollTrigger: {
      trigger: '#manifesto',
      start: 'top bottom',
      end: 'bottom top',
      scrub: 1.5,
    },
    y: 80, ease: 'none',
  });

  /* ─── Card hover 3D tilt ────────────────────────────────── */
  const cardWrap = document.getElementById('mf-card-wrap');
  if (cardWrap) {
    cardWrap.addEventListener('mousemove', (e) => {
      const r  = cardWrap.getBoundingClientRect();
      const dx = ((e.clientX - r.left)  / r.width  - .5) * 7;
      const dy = ((e.clientY - r.top)   / r.height - .5) * 5;
      gsap.to(cardWrap, {
        rotationY: dx, rotationX: -dy,
        duration: .6, ease: 'power2.out',
        transformPerspective: 1000,
      });
    });
    cardWrap.addEventListener('mouseleave', () => {
      gsap.to(cardWrap, {
        rotationX: 0, rotationY: 0,
        duration: 1, ease: 'elastic.out(1,.5)',
      });
    });
  }

  /* ─── CTA button magnetic ───────────────────────────────── */
  const ctaBtn = document.querySelector('.mf-cta-btn');
  if (ctaBtn) {
    ctaBtn.addEventListener('mousemove', (e) => {
      const r  = ctaBtn.getBoundingClientRect();
      const dx = (e.clientX - r.left - r.width  / 2) * 0.22;
      const dy = (e.clientY - r.top  - r.height / 2) * 0.22;
      gsap.to(ctaBtn, { x: dx, y: dy, duration: .4, ease: 'power2.out' });
    });
    ctaBtn.addEventListener('mouseleave', () => {
      gsap.to(ctaBtn, { x: 0, y: 0, duration: .7, ease: 'elastic.out(1,.5)' });
    });
  }

  /* ─── Beam speed acelera no hover do card ───────────────── */
  const beam = document.querySelector('.mf-beam');
  if (beam && cardWrap) {
    cardWrap.addEventListener('mouseenter', () => {
      beam.style.animationDuration = '2s';
    });
    cardWrap.addEventListener('mouseleave', () => {
      beam.style.animationDuration = '4s';
    });
  }

  /* ─── Exit fade ─────────────────────────────────────────── */
  gsap.fromTo('#mf-inner',
    { y: 0, opacity: 1 },
    {
      immediateRender: false,
      scrollTrigger: {
        trigger: '#manifesto',
        start: 'bottom 60%',
        end: 'bottom top',
        scrub: 1,
      },
      y: -40, opacity: 0, ease: 'none',
    }
  );

})();

/* ============================================================ */

(function () {
  'use strict';

  /* ─── 1. CUSTOM CURSOR ──────────────────────────────────────── */
  const cursorDot  = document.getElementById('cursor-dot');
  const cursorRing = document.getElementById('cursor-ring');
  const isTouch    = window.matchMedia('(pointer: coarse)').matches;

  if (!isTouch && cursorDot && cursorRing) {
    let mx = -100, my = -100;
    let rx = -100, ry = -100;

    // Dot follows instantly
    document.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      gsap.set(cursorDot, { x: mx, y: my });
    });

    // Ring lerps behind with GSAP ticker
    gsap.ticker.add(() => {
      rx += (mx - rx) * 0.1;
      ry += (my - ry) * 0.1;
      gsap.set(cursorRing, { x: rx, y: ry });
    });

    // Scale on interactives
    const interactives = 'a, button, .acc-trigger, .vdc-btn, .mf-cta-btn, .stat-card, .vd-card, .detail-chip, .feat-badge';
    document.querySelectorAll(interactives).forEach((el) => {
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    });

    // Dark cursor on dark sections
    const darkSections = ['#verdict', '#manifesto'];
    darkSections.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 50%',
        end: 'bottom 50%',
        onEnter:     () => document.body.classList.add('cursor-dark'),
        onLeave:     () => document.body.classList.remove('cursor-dark'),
        onEnterBack: () => document.body.classList.add('cursor-dark'),
        onLeaveBack: () => document.body.classList.remove('cursor-dark'),
      });
    });

    // Show ring when mouse enters page
    document.addEventListener('mouseenter', () => gsap.to(cursorRing, { opacity: 1, duration: .3 }));
    document.addEventListener('mouseleave', () => gsap.to(cursorRing, { opacity: 0, duration: .3 }));
  }

  /* ─── 2. SCROLL PROGRESS BAR ────────────────────────────────── */
  const progressBar = document.getElementById('scroll-progress');
  if (progressBar) {
    // Show bar after first scroll
    let barShown = false;
    ScrollTrigger.create({
      trigger: 'body',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate(self) {
        progressBar.style.width = (self.progress * 100) + '%';
        if (!barShown && self.progress > 0.01) {
          gsap.to(progressBar, { opacity: 1, duration: .5 });
          barShown = true;
        }
      },
    });
  }

  /* ─── 3. SECTION HUD ────────────────────────────────────────── */
  const hud     = document.getElementById('section-hud');
  const hudNum  = document.getElementById('hud-num');
  const sections = [
    { el: '#hero-scene', num: '01', dark: false },
    { el: '#features',   num: '02', dark: false },
    { el: '#stats',      num: '03', dark: false },
    { el: '#verdict',    num: '03', dark: true  },
    { el: '#manifesto',  num: '04', dark: true  },
  ];

  // Show HUD after scrolling past hero
  ScrollTrigger.create({
    trigger: '#features',
    start: 'top 80%',
    onEnter:     () => { hud.classList.add('visible'); },
    onLeaveBack: () => { hud.classList.remove('visible'); },
  });

  sections.forEach(({ el, num, dark }) => {
    const target = document.querySelector(el);
    if (!target) return;
    ScrollTrigger.create({
      trigger: target,
      start: 'top 50%',
      end: 'bottom 50%',
      onEnter()     { animateHudNum(num); hud.classList.toggle('hud-dark', dark); },
      onEnterBack() { animateHudNum(num); hud.classList.toggle('hud-dark', dark); },
    });
  });

  function animateHudNum(n) {
    if (!hudNum) return;
    gsap.fromTo(hudNum,
      { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: .4, ease: 'power2.out',
        onStart() { hudNum.textContent = n; } }
    );
  }

  /* ─── 4. NAV HIDE / SHOW ON SCROLL DIRECTION ────────────────── */
  let lastScroll = 0;
  let navHidden  = false;
  const nav      = document.getElementById('nav');

  lenis && lenis.on('scroll', ({ scroll }) => {
    const delta = scroll - lastScroll;
    lastScroll  = scroll;

    // Only hide after scrolling past hero (200px)
    if (scroll < 200) {
      if (navHidden) { nav.classList.remove('nav-hidden'); navHidden = false; }
      return;
    }

    if (delta > 4 && !navHidden) {
      nav.classList.add('nav-hidden');
      navHidden = true;
    } else if (delta < -4 && navHidden) {
      nav.classList.remove('nav-hidden');
      navHidden = false;
    }
  });

  /* ─── 5. STAR PARTICLE CANVAS ───────────────────────────────── */
  const starCanvas = document.getElementById('star-canvas');
  if (starCanvas) {
    const sCtx = starCanvas.getContext('2d');
    let stars   = [];
    let sW = 0, sH = 0;

    function resizeStars() {
      sW = starCanvas.width  = starCanvas.offsetWidth;
      sH = starCanvas.height = starCanvas.offsetHeight;
      createStars();
    }

    function createStars() {
      stars = [];
      const count = Math.floor((sW * sH) / 10000); // density
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * sW,
          y: Math.random() * sH,
          r: Math.random() * 1.1 + 0.2,
          a: Math.random(),       // current opacity
          da: (Math.random() - .5) * 0.004, // flicker speed
          baseA: Math.random() * .35 + .05,
        });
      }
    }

    function drawStars() {
      sCtx.clearRect(0, 0, sW, sH);
      stars.forEach((s) => {
        s.a += s.da;
        if (s.a > s.baseA + .15 || s.a < s.baseA - .15) s.da *= -1;
        sCtx.beginPath();
        sCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        sCtx.fillStyle = `rgba(255,255,255,${Math.max(0, s.a)})`;
        sCtx.fill();
      });
      requestAnimationFrame(drawStars);
    }

    resizeStars();
    drawStars();
    window.addEventListener('resize', () => {
      clearTimeout(window._starResize);
      window._starResize = setTimeout(resizeStars, 200);
    });
  }

  /* ─── 6. GOLD ACCENT LINE ON EYEBROWS ──────────────────────── */
  ['.feat-eyebrow', '.mf-eyebrow'].forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 80%',
      once: true,
      onEnter() { el.classList.add('accent-ready'); },
    });
  });

  /* ─── 7. PARALLAX DEPTH on section textures ─────────────────── */
  gsap.to('.feat-dot-grid', {
    scrollTrigger: {
      trigger: '#features',
      start: 'top bottom', end: 'bottom top', scrub: 1,
    },
    y: 40, ease: 'none',
  });

  gsap.to('.stats-stripe', {
    scrollTrigger: {
      trigger: '#stats',
      start: 'top bottom', end: 'bottom top', scrub: 1.5,
    },
    y: 60, ease: 'none',
  });

  /* ─── 8. SECTION BRIDGE PARALLAX ───────────────────────────── */
  gsap.fromTo('.section-bridge',
    { scaleY: 1 },
    {
      scrollTrigger: {
        trigger: '.section-bridge',
        start: 'top bottom', end: 'bottom top', scrub: 1,
      },
      scaleY: 1.15, ease: 'none',
      transformOrigin: 'top center',
    }
  );

  /* ─── 9. STAT CARDS micro-float ─────────────────────────────── */
  document.querySelectorAll('.stat-card').forEach((card, i) => {
    gsap.to(card, {
      y: -6,
      duration: 2.5 + i * 0.4,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: i * 0.3,
    });
  });

  /* ─── 10. VD-CARDS staggered glow pulse ─────────────────────── */
  document.querySelectorAll('.vd-card').forEach((card, i) => {
    gsap.to(card, {
      boxShadow: i === 1
        ? '0 0 40px rgba(212,175,55,.08), 0 20px 50px rgba(0,0,0,.3)'
        : '0 0 20px rgba(255,255,255,.03), 0 20px 40px rgba(0,0,0,.25)',
      duration: 3 + i,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: i * 1.2,
    });
  });

  /* ─── 11. HERO chips occasional twinkle ─────────────────────── */
  function twinkleChip(id, delay) {
    const el = document.getElementById(id);
    if (!el) return;
    gsap.to(el, {
      boxShadow: '0 0 20px rgba(255,255,255,.12)',
      duration: .6,
      delay,
      ease: 'power2.inOut',
      yoyo: true,
      repeat: 1,
      onComplete() {
        setTimeout(() => twinkleChip(id, Math.random() * 6 + 4), 0);
      },
    });
  }
  setTimeout(() => { twinkleChip('chip-material', 0); }, 2000);
  setTimeout(() => { twinkleChip('chip-weight',   0); }, 3500);
  setTimeout(() => { twinkleChip('chip-series',   0); }, 5000);

  /* ─── 12. BADGE dot color cycle (manifesto) ─────────────────── */
  gsap.to('.mf-badge-dot', {
    backgroundColor: 'rgba(255,255,255,.6)',
    duration: 3, ease: 'sine.inOut',
    yoyo: true, repeat: -1, delay: 2,
  });

  /* ─── 13. ACCORDION gold shimmer on open ────────────────────── */
  document.querySelectorAll('.acc-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.acc-item');
      if (item.classList.contains('is-open')) {
        gsap.fromTo(item,
          { backgroundImage: 'linear-gradient(to right, rgba(212,175,55,.04), transparent)' },
          { backgroundImage: 'linear-gradient(to right, transparent, transparent)',
            duration: 1.2, ease: 'power2.out' }
        );
      }
    });
  });

})();