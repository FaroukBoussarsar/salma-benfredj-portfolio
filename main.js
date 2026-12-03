/* =========================================================
   Salma Benfredj — Portfolio · motion (vanilla JS, no deps)
   ========================================================= */
(() => {
  const root = document.documentElement;
  const body = document.body;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let vh = innerHeight, vw = innerWidth;

  /* ---------- text splitting ---------- */
  $$('.split-scrub').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
  });
  $$('.split-lines').forEach(el => {
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i)
      .map(l => `<span class="sl"><span>${l.trim()}</span></span>`).join('');
  });
  // accordion body wrapper
  $$('.drow__body').forEach(b => {
    const inner = document.createElement('div');
    inner.className = 'drow__inner';
    while (b.firstChild) inner.appendChild(b.firstChild);
    b.appendChild(inner);
  });

  /* ---------- loader ---------- */
  const loader = $('#loader');
  const countEl = $('#loadCount');
  $$('.loader__draw path').forEach((p, i) => {
    p.setAttribute('pathLength', '1');
    if (p.classList.contains('ln')) p.style.animationDelay = (i * 0.07) + 's';
  });
  body.classList.add('is-loading');

  const finishLoad = () => {
    loader.classList.add('is-done');
    body.classList.remove('is-loading');
    setTimeout(() => { body.classList.add('is-ready'); checkReveals(); }, 250);
    setTimeout(() => loader.remove(), 1400);
    startHeroSlides();
  };

  if (reduce) {
    countEl.textContent = '100';
    finishLoad();
  } else {
    const dur = 2300, t0 = performance.now();
    let imgsReady = false;
    const heroImg = $('.hero__slides img');
    if (heroImg.complete) imgsReady = true; else heroImg.addEventListener('load', () => imgsReady = true, { once: true });
    setTimeout(() => imgsReady = true, 5000);
    const tick = now => {
      let p = clamp((now - t0) / dur);
      if (!imgsReady) p = Math.min(p, .92);
      const e = 1 - Math.pow(1 - p, 3);
      countEl.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (p < 1) requestAnimationFrame(tick); else setTimeout(finishLoad, 250);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- hero slideshow ---------- */
  const captions = ['01 — Pays des Hommes Intègres', '03 — L’Acropole habitée', '04 — Hôtel de charme, Sidi Bou Saïd', '02 — Habiter la Nature'];
  function startHeroSlides() {
    const slides = $$('.hero__slides img');
    const cap = $('#heroCap');
    let i = 0;
    if (reduce) return;
    setInterval(() => {
      const prev = slides[i];
      i = (i + 1) % slides.length;
      slides.forEach(s => s.classList.remove('is-leaving'));
      prev.classList.remove('is-active');
      prev.classList.add('is-leaving');
      slides[i].classList.add('is-active');
      cap.textContent = captions[i];
    }, 4600);
  }

  /* ---------- cursor ---------- */
  const cursor = $('.cursor');
  const cH = $('.cursor__h'), cV = $('.cursor__v'), cDot = $('.cursor__dot'), cRing = $('.cursor__ring'), cXY = $('.cursor__xy');
  const cx = $('#cx'), cy = $('#cy');
  const mouse = { x: vw / 2, y: vh / 2 }, ring = { x: vw / 2, y: vh / 2 };
  if (fine && !reduce) {
    root.classList.add('has-cursor');
    addEventListener('pointermove', e => {
      mouse.x = e.clientX; mouse.y = e.clientY;
      cursor.classList.add('is-on');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    const label = $('.cursor__ring span');
    document.addEventListener('pointerover', e => {
      const t = e.target.closest('[data-hover], a, button, [data-lb]');
      if (!t) return;
      const l = t.dataset.hover || (t.hasAttribute('data-lb') ? 'Zoom' : '');
      cursor.classList.add('is-hover');
      if (l) { label.textContent = l; cursor.classList.add('is-hover-label'); }
    });
    document.addEventListener('pointerout', e => {
      const t = e.target.closest('[data-hover], a, button, [data-lb]');
      if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
      cursor.classList.remove('is-hover', 'is-hover-label');
    });
  }

  /* ---------- magnetic ---------- */
  $$('.magnetic').forEach(m => {
    if (!fine) return;
    m.addEventListener('pointermove', e => {
      const r = m.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      m.style.transform = `translate(${dx * .18}px, ${dy * .35}px)`;
    });
    m.addEventListener('pointerleave', () => { m.style.transition = 'transform .7s cubic-bezier(.16,1,.3,1)'; m.style.transform = ''; setTimeout(() => m.style.transition = '', 700); });
  });

  /* ---------- reveal on intersect ---------- */
  // (IntersectionObserver skips fully clip-pathed targets, so check geometry on scroll)
  let pending = $$('.reveal-img, .reveal-up, .split-lines, .tl, .stats');
  function checkReveals() {
    if (!pending.length) return;
    pending = pending.filter(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * .88 && r.bottom > 0) {
        el.classList.add('is-in');
        if (el.matches('.stats')) runCounters(el);
        return false;
      }
      return true;
    });
  }

  function runCounters(wrap) {
    $$('[data-count]', wrap).forEach((b, k) => {
      const to = +b.dataset.count, t0 = performance.now() + k * 120, d = 1400;
      const f = now => {
        const p = clamp((now - t0) / d);
        b.textContent = Math.round((1 - Math.pow(1 - p, 4)) * to);
        if (p < 1) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
  }

  /* ---------- horizontal pinned index ---------- */
  const index = $('.index'), track = $('.index__track'), indexHead = $('.index__head');
  let trackMax = 0;
  function sizeIndex() {
    trackMax = Math.max(0, track.scrollWidth - vw);
    index.style.height = (vh + trackMax) + 'px';
  }

  /* ---------- morph (project 02): gooey volumes ---------- */
  const morphSvg = $('.morph__svg');
  let morphRects = [], morphLabels = $$('.morph__labels span');
  if (morphSvg) {
    morphSvg.innerHTML = `
      <defs>
        <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/>
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g"/>
          <feComposite in="SourceGraphic" in2="g" operator="atop"/></filter>
        <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#1f3f8a" stroke-width="1.2" opacity=".55"/></pattern>
      </defs>
      <g filter="url(#goo)" class="morph__g"></g>
      <g class="morph__outline"></g>`;
    const g = morphSvg.querySelector('.morph__g'), o = morphSvg.querySelector('.morph__outline');
    for (let k = 0; k < 3; k++) {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      r.setAttribute('fill', '#1f3f8a');
      g.appendChild(r);
      const ro = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      ro.setAttribute('fill', 'none'); ro.setAttribute('stroke', '#15213d'); ro.setAttribute('stroke-dasharray', '4 6'); ro.setAttribute('stroke-width', '1');
      o.appendChild(ro);
      morphRects.push([r, ro]);
    }
    const bridge = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse');
    bridge.setAttribute('fill', '#1f3f8a'); g.appendChild(bridge);
    morphRects.bridge = bridge;
  }
  function updateMorph(p) {
    if (!morphRects.length) return;
    const e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const w = 200, h = 100, cy = 110;
    const centers = [160, 450, 740];
    morphRects.forEach(([r, ro], k) => {
      const c = lerp(centers[k], 450 + (k - 1) * 150, e);
      const rw = lerp(w, 230, e), rh = lerp(h, 120 - Math.abs(k - 1) * 30, e);
      const rad = lerp(0, 55, e);
      const yoff = (k - 1) * lerp(0, 18, e) * (k === 0 ? -1 : 1);
      [r, ro].forEach(el => {
        el.setAttribute('x', c - rw / 2); el.setAttribute('y', cy - rh / 2 + yoff);
        el.setAttribute('width', rw); el.setAttribute('height', rh);
        el.setAttribute('rx', rad);
      });
      ro.style.opacity = 1 - e;
    });
    const b = morphRects.bridge;
    b.setAttribute('cx', 450); b.setAttribute('cy', cy);
    b.setAttribute('rx', lerp(0, 300, e)); b.setAttribute('ry', lerp(0, 48, e));
    morphLabels.forEach((l, k) => l.classList.toggle('on', e >= k * .45 - .01 && (k === 2 ? e > .9 : e < (k + 1) * .45 + .2)));
  }

  /* ---------- ribbon path (project 03) ---------- */
  const ribbon = $('#ribbonPath');
  if (ribbon) { ribbon.setAttribute('pathLength', '1'); ribbon.style.strokeDasharray = '1'; ribbon.style.strokeDashoffset = '1'; }

  /* ---------- distinctions: hover preview + accordion ---------- */
  const prev = $('.dpreview'), prevImg = prev && prev.querySelector('img');
  const pv = { x: 0, y: 0, tx: 0, ty: 0 };
  $$('.drow').forEach(row => {
    row.addEventListener('pointerenter', () => {
      if (!fine) return;
      prevImg.src = row.dataset.img;
      if (!row.classList.contains('is-open')) prev.classList.add('on');
    });
    row.addEventListener('pointerleave', () => prev.classList.remove('on'));
    row.addEventListener('pointermove', e => { pv.tx = e.clientX; pv.ty = e.clientY; });
    row.addEventListener('click', () => {
      const open = row.classList.toggle('is-open');
      if (open) prev.classList.remove('on');
      $$('.drow').forEach(r => r !== row && r.classList.remove('is-open'));
    });
  });

  /* ---------- carnets drag strip ---------- */
  const strip = $('.strip');
  if (strip) {
    let down = false, sx = 0, sl = 0, v = 0, lx = 0, raf;
    strip.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return;
      down = true; sx = lx = e.clientX; sl = strip.scrollLeft; v = 0; cancelAnimationFrame(raf);
      strip.classList.add('is-drag'); strip.setPointerCapture(e.pointerId);
    });
    strip.addEventListener('pointermove', e => {
      if (!down) return;
      strip.scrollLeft = sl - (e.clientX - sx);
      v = e.clientX - lx; lx = e.clientX;
    });
    const up = () => {
      if (!down) return;
      down = false; strip.classList.remove('is-drag');
      const glide = () => { v *= .94; strip.scrollLeft -= v; if (Math.abs(v) > .4) raf = requestAnimationFrame(glide); };
      glide();
    };
    strip.addEventListener('pointerup', up);
    strip.addEventListener('pointercancel', up);
    strip.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    }, { passive: true });
  }
  const stripFigs = $$('.strip figure');
  let lastStripX = strip ? strip.scrollLeft : 0, stripSkew = 0;

  /* ---------- lightbox ---------- */
  const lb = $('#lightbox'), lbImg = lb.querySelector('img'), lbCap = lb.querySelector('.lightbox__cap');
  $$('[data-lb]').forEach(f => f.addEventListener('click', () => {
    const im = f.querySelector('img');
    lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
    lbCap.textContent = f.querySelector('figcaption')?.textContent || '';
    lb.classList.add('on'); lb.setAttribute('aria-hidden', 'false');
  }));
  const closeLb = () => { lb.classList.remove('on'); lb.setAttribute('aria-hidden', 'true'); };
  lb.addEventListener('click', e => { if (e.target !== lbImg) closeLb(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });

  /* ---------- nav behaviour ---------- */
  const nav = $('.nav'), bar = $('#progressBar'), sheetNum = $('#sheetNum');
  const sheets = $$('[data-sheet]');
  let lastY = scrollY;

  /* ---------- cache elements for scroll loop ---------- */
  const scrubTexts = $$('.split-scrub').map(el => ({ el, words: $$('.w', el) }));
  const projHeroes = $$('.project__hero').map(h => ({ h, bg: $('.project__bg', h), img: $('.project__bg img', h), inner: $('.project__hero-inner', h) }));
  const darkSec = $('[data-theme="dark"]');
  const phases = $('.phases'), phaseLine = $('.phases__line span'), phaseEls = $$('.phase');
  const tlAxis = $('.timeline__axis span'), timeline = $('.timeline');
  const heroFrame = $('.hero__frame'), heroTitle = $('.hero__title');
  const pcards = $$('.pcard');
  const morph = $('.morph');
  const ribbonWrap = $('.ribbon');

  const progRange = (el, from, to) => {
    // progress as element top moves from `from*vh` to `to*vh`
    const top = el.getBoundingClientRect().top;
    return clamp((from * vh - top) / ((from - to) * vh));
  };

  function onScroll() {
    const y = scrollY;
    const docH = document.documentElement.scrollHeight - vh;
    bar.style.transform = `scaleX(${clamp(y / docH)})`;

    // nav hide/show
    nav.classList.toggle('is-solid', y > 60);
    nav.classList.toggle('is-hidden', y > lastY && y > 400 && !body.classList.contains('lb-open'));
    lastY = y;

    // sheet number
    let current = '01';
    for (const s of sheets) if (s.getBoundingClientRect().top < vh * .5) current = s.dataset.sheet;
    if (sheetNum.textContent !== current) sheetNum.textContent = current;

    // dark chapter
    if (darkSec) {
      const r = darkSec.getBoundingClientRect();
      body.classList.toggle('theme-dark', r.top < vh * .55 && r.bottom > vh * .45);
    }

    if (body.classList.contains('is-ready') || reduce) checkReveals();

    if (reduce) { $$('.w').forEach(w => w.classList.add('on')); return; }

    // hero parallax
    if (y < vh * 1.2) {
      heroTitle.style.transform = `translate3d(0, ${y * .25}px, 0)`;
      heroFrame.style.transform = `translate3d(0, ${y * -.08}px, 0)`;
    }

    // scrub text
    scrubTexts.forEach(({ el, words }) => {
      const p = progRange(el, .9, .35);
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    });

    // horizontal index
    if (index) {
      const r = index.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - vh));
      track.style.transform = `translate3d(${-p * trackMax}px,0,0)`;
      indexHead.style.opacity = clamp(1 - p * 3.2);
      indexHead.style.transform = `translate3d(${-p * 120}px,0,0)`;
      pcards.forEach((c, k) => {
        const img = c.querySelector('.pcard__img img');
        if (!img) return;
        const cr = c.getBoundingClientRect();
        const cp = (cr.left + cr.width / 2 - vw / 2) / vw;
        img.style.objectPosition = `${50 + cp * 30}% 50%`;
      });
    }

    // project heroes: window opens + parallax
    projHeroes.forEach(({ h, bg, img, inner }) => {
      const r = h.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      const open = clamp((vh - r.top) / (vh * .9));        // 0 → 1 as it enters
      const e = 1 - Math.pow(1 - open, 3);
      const ix = lerp(16, 0, e), iy = lerp(14, 0, e);
      bg.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}%)`;
      const par = (r.top / vh);                             // -1 … 1
      img.style.transform = `translate3d(0, ${par * -8}%, 0) scale(${lerp(1.25, 1, e)})`;
      inner.style.transform = `translate3d(0, ${Math.max(0, r.top) * .25}px, 0)`;
      inner.style.opacity = clamp(e * 1.4 - .3);
    });

    // morph
    if (morph) updateMorph(progRange(morph, .95, .35));

    // ribbon
    if (ribbonWrap) ribbon.style.strokeDashoffset = 1 - progRange(ribbonWrap, 1, .3);

    // phases
    if (phases) {
      const p = progRange(phases, .85, .3);
      phaseLine.style.transform = `scaleX(${p})`;
      phaseEls.forEach((ph, k) => ph.classList.toggle('on', p > k * .38 + .02));
    }

    // timeline axis
    if (timeline) tlAxis.style.transform = `scaleY(${clamp((vh * .7 - timeline.getBoundingClientRect().top) / timeline.offsetHeight)})`;
  }

  /* ---------- rAF loop (cursor, preview, strip skew) ---------- */
  function loop() {
    // cursor
    if (fine && !reduce) {
      ring.x = lerp(ring.x, mouse.x, .18); ring.y = lerp(ring.y, mouse.y, .18);
      cH.style.transform = `translate3d(0,${mouse.y}px,0)`;
      cV.style.transform = `translate3d(${mouse.x}px,0,0)`;
      cDot.style.left = mouse.x + 'px'; cDot.style.top = mouse.y + 'px';
      cRing.style.left = ring.x + 'px'; cRing.style.top = ring.y + 'px';
      cXY.style.left = mouse.x + 'px'; cXY.style.top = mouse.y + 'px';
      cx.textContent = String(Math.round(mouse.x)).padStart(4, '0');
      cy.textContent = String(Math.round(mouse.y + scrollY)).padStart(4, '0');
      // hero frame tilt
      if (scrollY < vh && heroFrame) {
        const dx = (mouse.x / vw - .5), dy = (mouse.y / vh - .5);
        heroFrame.querySelector('.hero__slides').style.transform = `translate3d(${dx * -14}px, ${dy * -14}px, 0)`;
      }
    }
    // distinction preview follow
    if (prev) {
      pv.x = lerp(pv.x, pv.tx, .14); pv.y = lerp(pv.y, pv.ty, .14);
      prev.style.transform = `translate3d(${pv.x + 30}px, ${pv.y - 110}px, 0) rotate(${(pv.tx - pv.x) * .04}deg)`;
    }
    // strip skew by velocity
    if (strip && !reduce) {
      const d = strip.scrollLeft - lastStripX; lastStripX = strip.scrollLeft;
      stripSkew = lerp(stripSkew, clamp(d * -.35, -10, 10), .12);
      if (Math.abs(stripSkew) > .01) stripFigs.forEach(f => f.style.transform = `skewX(${stripSkew}deg)`);
    }
    requestAnimationFrame(loop);
  }

  /* ---------- init ---------- */
  function onResize() {
    vh = innerHeight; vw = innerWidth;
    sizeIndex();
    onScroll();
  }
  addEventListener('resize', onResize);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('load', onResize);
  onResize();
  requestAnimationFrame(loop);

  // smooth anchor jumps that land correctly on the pinned section
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = $(id);
    if (!t) return;
    e.preventDefault();
    const y = t.getBoundingClientRect().top + scrollY - (id === '#projets' ? 0 : 0);
    window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }));
})();
