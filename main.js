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


  /* ---------- depth-of-field lettering (blurred 3D text) ----------
     every letter sits at its own depth and leans in its own direction; a focus plane sweeps through,
     so parts of one glyph are crisp while the rest dissolves — two masked layers per letter */
  function makeDOF(el) {
    const txt = el.textContent, out = [];
    el.textContent = '';
    [...txt].forEach((ch, i) => {
      if (ch === ' ') { el.appendChild(document.createTextNode(' ')); return; }
      const c = document.createElement('span'); c.className = 'dof';
      const ang = [90, 270, 180, 0, 135, 225, 45, 315][(i * 5 + txt.length) % 8] + (Math.random() * 30 - 15);
      c.style.setProperty('--a', ang.toFixed(0) + 'deg');
      c.innerHTML = `<span class="dof__a">${ch}</span><span class="dof__b" aria-hidden="true">${ch}</span>`;
      el.appendChild(c);
      out.push({ c, z: Math.random(), t: (Math.random() * .9 + .3) * (Math.random() < .5 ? -1 : 1) });
    });
    let last = '';
    return {
      el,
      // A = aperture (0 = everything sharp), f = focus depth, g = extra uniform blur (em)
      set(A, f, g = 0) {
        const key = A.toFixed(3) + '|' + f.toFixed(3) + '|' + g.toFixed(3);
        if (key === last) return; last = key;
        out.forEach(L => {
          const ba = g + A * .2 * Math.abs(L.z - L.t / 2 - f), bb = g + A * .2 * Math.abs(L.z + L.t / 2 - f);
          L.c.style.setProperty('--ba', ba.toFixed(3) + 'em');
          L.c.style.setProperty('--bb', bb.toFixed(3) + 'em');
        });
      },
    };
  }
  const homeDOF = $$('.home__t1, .home__t2').map(makeDOF);
  const apDOF = $$('.approche__l, .approche__r').map(makeDOF);
  let readyAt = 0;
  homeDOF.forEach(d => d.set(1, -1.3));
  apDOF.forEach(d => d.set(1, -1));

  /* ---------- loader = home title (blurred while loading, clears when ready) ---------- */
  const countEl = $('#loadCount');
  body.classList.add('is-loading');

  const finishLoad = () => setTimeout(() => {
    body.classList.remove('is-loading');
    body.classList.add('is-ready'); checkReveals();
    readyAt = performance.now();
    window.__sbReady = true;
    window.dispatchEvent(new Event('sb:ready'));
  }, 60);

  if (reduce) {
    countEl.textContent = '100';
    finishLoad();
  } else {
    const dur = 1700, t0 = performance.now();
    let imgsReady = false;
    // wait for the 3D module (or give up after 5s)
    if (window.__sb3dReady) imgsReady = true;
    window.addEventListener('sb:3d', () => imgsReady = true, { once: true });
    setTimeout(() => imgsReady = true, 3500);
    const tick = now => {
      let p = clamp((now - t0) / dur);
      if (!imgsReady) p = Math.min(p, .92);
      const e = 1 - Math.pow(1 - p, 3);
      countEl.textContent = String(Math.round(e * 100)).padStart(3, '0');
      if (p < 1) requestAnimationFrame(tick); else setTimeout(finishLoad, 250);
    };
    requestAnimationFrame(tick);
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


  /* ---------- hand-drawn sketch line (overshooting ends, slight wobble) ---------- */
  const rnd = (a, b) => a + Math.random() * (b - a);
  function sketchLine(x1, y1, x2, y2, over = [6, 26]) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    const o1 = rnd(...over), o2 = rnd(...over), j = () => rnd(-1.6, 1.6);
    const ax = x1 - ux * o1 + j(), ay = y1 - uy * o1 + j(), bx = x2 + ux * o2 + j(), by = y2 + uy * o2 + j();
    const bow = rnd(-2.4, 2.4), mx = (ax + bx) / 2 - uy * bow, my = (ay + by) / 2 + ux * bow;
    return `M${ax.toFixed(1)} ${ay.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- galleries → Mondrian grid with sketched lines ---------- */
  // [type, figure index, rowStart, colStart, rowEnd, colEnd]  (12 cols desktop, 4 cols phone)
  const TPL = {
    d3: [['img', 0, 1, 1, 5, 8], ['txt', 0, 1, 8, 3, 11], ['void', -1, 1, 11, 3, 13], ['img', 1, 3, 8, 7, 13],
         ['img', 2, 5, 1, 9, 5], ['txt', 2, 5, 5, 7, 8], ['void', -1, 7, 5, 9, 8], ['txt', 1, 7, 8, 9, 13]],
    d2: [['img', 0, 1, 1, 5, 8], ['txt', 0, 1, 8, 3, 11], ['void', -1, 1, 11, 3, 13], ['img', 1, 3, 8, 7, 13],
         ['txt', 1, 5, 1, 7, 5], ['void', -1, 5, 5, 7, 8]],
    d1: [['img', 0, 1, 1, 5, 9], ['txt', 0, 1, 9, 3, 13], ['void', -1, 3, 9, 5, 13]],
    m3: [['img', 0, 1, 1, 4, 5], ['txt', 0, 4, 1, 6, 3], ['img', 1, 4, 3, 7, 5], ['txt', 1, 6, 1, 8, 3],
         ['txt', 2, 7, 3, 8, 5], ['img', 2, 8, 1, 11, 5]],
    m2: [['img', 0, 1, 1, 4, 5], ['txt', 0, 4, 1, 6, 3], ['img', 1, 4, 3, 7, 5], ['txt', 1, 6, 1, 7, 3]],
    m1: [['img', 0, 1, 1, 4, 5], ['txt', 0, 4, 1, 5, 5]],
  };
  const mGalleries = [], mBlocks = [];
  let mMode = '';
  $$('.gallery').forEach(gal => {
    const figs = $$('.gi', gal).map((f, k) => {
      f.classList.remove('reveal-img');
      const cap = (f.querySelector('figcaption')?.textContent || '').trim();
      const cut = cap.indexOf(' — ');
      return { f, n: k + 1, title: cut > 0 ? cap.slice(0, cut) : cap, desc: f.dataset.desc || (cut > 0 ? cap.slice(cut + 3) : '') };
    });
    gal.classList.add('mgrid'); gal.innerHTML = '';
    mGalleries.push({ gal, figs });
  });
  function layoutMondrian() {
    const mode = vw < 700 ? 'm' : 'd';
    if (mode === mMode) return drawMondrianLines();
    mMode = mode;
    mBlocks.length = 0;
    mGalleries.forEach(({ gal, figs }) => {
      gal.innerHTML = '';
      for (let b = 0, blk = 0; b < figs.length; blk++) {
        const take = Math.min(3, figs.length - b), group = figs.slice(b, b + take); b += take;
        const tpl = TPL[mode + take], mirror = mode === 'd' && blk % 2 === 1;
        const el = document.createElement('div'); el.className = 'mblock';
        const cells = tpl.map(([type, k, r1, c1, r2, c2]) => {
          if (mirror) [c1, c2] = [14 - c2, 14 - c1];
          let cell;
          if (type === 'img') { cell = group[k].f; cell.className = cell.className.replace(/\bgi--(wide|tall)\b/g, '').trim(); }
          else {
            cell = document.createElement('div');
            if (type === 'txt') {
              const g = group[k];
              cell.innerHTML = `<span class="mono-s">fig. ${String(g.n).padStart(2, '0')}</span><h4>${g.title}</h4>${g.desc ? `<p>${g.desc}</p>` : ''}`;
            }
          }
          cell.classList.add('mcell', 'mcell--' + type);
          if (type === 'void' && blk % 2 === 0) cell.classList.add('mcell--hatch');
          cell.style.gridArea = `${r1} / ${c1} / ${r2} / ${c2}`;
          cell._o = r1 * 20 + c1;
          return cell;
        });
        cells.sort((a, b) => a._o - b._o).forEach((c, i) => { c.style.setProperty('--d', (.55 + i * .13) + 's'); el.appendChild(c); });
        const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'mlines'); svg.setAttribute('aria-hidden', 'true');
        el.appendChild(svg);
        gal.appendChild(el);
        mBlocks.push(el);
      }
    });
    drawMondrianLines();
    checkBlocks();
  }
  function drawMondrianLines() {
    mBlocks.forEach(el => {
      const svg = el.querySelector('.mlines'), br = el.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(el).columnGap) || 20, h = gap / 2;
      svg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
      const V = [], H = [];
      $$('.mcell', el).forEach(c => {
        const r = c.getBoundingClientRect();
        const l = r.left - br.left - h, t = r.top - br.top - h, rr = r.right - br.left + h, b = r.bottom - br.top + h;
        V.push([l, t, b], [rr, t, b]); H.push([t, l, rr], [b, l, rr]);
      });
      const merge = arr => {
        arr.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const out = [];
        arr.forEach(s => {
          const m = out.find(o => Math.abs(o[0] - s[0]) < 3 && s[1] <= o[2] + 3 && s[2] >= o[1] - 3);
          if (m) { m[1] = Math.min(m[1], s[1]); m[2] = Math.max(m[2], s[2]); } else out.push([...s]);
        });
        return out;
      };
      const segs = [...merge(V).map(([x, a, b]) => [x, a, x, b]), ...merge(H).map(([y, a, b]) => [a, y, b, y])];
      // each line: a firm pencil stroke + a lighter second pass, like a sketch
      svg.innerHTML = segs.map((s, i) =>
        `<path class="mline" pathLength="1" style="--ld:${(i * .045).toFixed(2)}s;stroke-width:${rnd(1.4, 2.1).toFixed(2)}" d="${sketchLine(...s)}"/>` +
        `<path class="mline mline--2" pathLength="1" style="--ld:${(i * .045 + .25).toFixed(2)}s;stroke-width:${rnd(.7, 1.1).toFixed(2)}" d="${sketchLine(...s, [2, 40])}"/>`).join('');
    });
  }
  function checkBlocks() {
    mBlocks.forEach(el => { if (!el.classList.contains('is-in') && el.getBoundingClientRect().top < vh * .82) el.classList.add('is-in'); });
  }

  /* ---------- project index: vertical strips (hover → image, click → expands into the project) ---------- */
  const strips = $$('.strip');
  strips.forEach((st, i) => {
    ['v', 'h'].forEach(dir => {
      const svg = document.createElementNS(SVGNS, 'svg');
      svg.setAttribute('class', 'strip__edge strip__edge--' + dir); svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', dir === 'v' ? '0 0 10 100' : '0 0 100 10'); svg.setAttribute('preserveAspectRatio', 'none');
      const t = rnd(-.8, .8);
      svg.innerHTML = dir === 'v' ? `<path d="M${5 + t} -6 Q${5 - t * 1.5} 50 ${5 - t} 106"/>` : `<path d="M-4 ${5 + t} Q50 ${5 - t * 1.5} 104 ${5 - t}"/>`;
      st.appendChild(svg);
    });
    st.addEventListener('pointerenter', () => { if (fine) setStrip(st); });
    st.addEventListener('click', e => { e.preventDefault(); openStrip(st); });
  });
  const stripsEl = $('.strips');
  if (stripsEl) {
    const ln = document.createElementNS(SVGNS, 'svg');
    ln.setAttribute('class', 'strips__lines'); ln.setAttribute('aria-hidden', 'true'); ln.setAttribute('viewBox', '0 0 100 100'); ln.setAttribute('preserveAspectRatio', 'none');
    ln.innerHTML = '<path d="M-3 0.3 Q50 -0.4 102 0.5"/><path d="M-2 99.6 Q50 100.5 103 99.4"/>';
    stripsEl.appendChild(ln);
    stripsEl.addEventListener('pointerleave', () => { if (fine) setStrip(null); });
  }
  function setStrip(st) { strips.forEach(s => s.classList.toggle('is-on', s === st)); stripsEl.classList.toggle('has-on', !!st); }
  function openStrip(st) {
    const target = $(st.getAttribute('href'));
    if (!target) return;
    setStrip(st);
    if (target.closest('.pview') && !reduce) preloadProject(target);
    const r = st.getBoundingClientRect();
    const fl = document.createElement('div');
    fl.className = 'stripfly';
    fl.innerHTML = `<img src="${st.querySelector('img').src}" alt="">`;
    fl.style.clipPath = `inset(${r.top}px ${vw - r.right}px ${vh - r.bottom}px ${r.left}px)`;
    body.appendChild(fl);
    requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.clipPath = 'inset(0px 0px 0px 0px)'; fl.classList.add('go'); }));
    setTimeout(() => {
      if (target.closest('.pview')) openProject(target.id);
      else window.scrollTo({ top: target.getBoundingClientRect().top + scrollY, behavior: 'instant' });
      fl.classList.add('out');
      setTimeout(() => { fl.remove(); setStrip(null); }, 900);
    }, reduce ? 0 : 950);
  }
  // touch screens: the strip crossing the middle of the screen opens up as you scroll
  function stripsTouch() {
    if (fine || !stripsEl) return;
    let best = null, bd = 1e9;
    strips.forEach(s => { const r = s.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh / 2); if (d < bd) { bd = d; best = s; } });
    const sr = stripsEl.getBoundingClientRect();
    setStrip(sr.top < vh * .7 && sr.bottom > vh * .3 ? best : null);
  }

  /* ---------- APPROCHE: the "O" opens into an ellipse that holds the text ---------- */
  const ap = $('.approche');
  const apWord = ap && $('.approche__word', ap), apL = ap && $('.approche__l', ap), apR = ap && $('.approche__r', ap),
        apO = ap && $('.approche__o', ap), apTxt = ap && $('.approche__txt', ap), apHint = ap && $('.approche__hint', ap),
        apPin = ap && $('.approche__pin', ap), apLabel = ap && $('.approche__label', ap);
  // the O starts as the font's own letter: measure its ink box, side bearings and stroke weight once
  const glyph = { w: .62, h: .72, top: .2, bl: .04, br: .04, adv: .7, sw: .1 };
  function measureO() {
    if (!apWord) return;
    const cs = getComputedStyle(apWord), S = 200;
    const c = document.createElement('canvas'); c.width = S * 2; c.height = S * 2;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = `${cs.fontWeight} ${S}px ${cs.fontFamily}`;
    g.textBaseline = 'alphabetic'; g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = S * .03; g.lineJoin = 'round';
    const ox = S * .4, oy = S * 1.3;
    g.fillText('O', ox, oy); g.strokeText('O', ox, oy);
    const m = g.measureText('O'), d = g.getImageData(0, 0, c.width, c.height).data;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 110) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return;
    // stroke weight: thickness of the left side at mid-height
    const my = Math.round((y0 + y1) / 2); let t = 0;
    for (let x = x0; x < x1 && d[(my * c.width + x) * 4 + 3] > 110; x++) t++;
    const A = m.fontBoundingBoxAscent || S * .9, D = m.fontBoundingBoxDescent || S * .25;
    const baseline = (S - (A + D)) / 2 + A;                          // baseline inside a line-height:1 box
    Object.assign(glyph, { w: (x1 - x0 + 1) / S, h: (y1 - y0 + 1) / S, top: (baseline - (oy - y0)) / S,
      bl: (x0 - ox) / S, br: (ox + m.width - x1 - 1) / S, adv: m.width / S, sw: Math.max(t, 2) / S });
    updateApproche();
  }
  if (apO) {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(measureO);
  }
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function updateApproche() {
    if (!ap) return;
    const r = ap.getBoundingClientRect();
    if (r.bottom < -vh * .2 || r.top > vh * 1.2) return;
    const p = reduce ? .75 : clamp(-r.top / Math.max(1, r.height - vh));
    const pre = clamp(r.top / vh);                       // still arriving → blurred, like the home page
    // 1 · letters come into focus · 2 · the O stretches into a pill that holds the text — APPR and CHE always stay in view
    const e0 = smooth(0, .1, p), eA = smooth(.08, .55, p), eT = smooth(.45, .65, p), ex = smooth(0, 1, (vh - r.bottom) / (vh * .55));   // fades only while the released section scrolls away — no empty screen
    const W = apPin.clientWidth, H = apPin.clientHeight, phone = W < 720;
    // the lettering never changes size — only the O grows and pushes APPR left, CHE right
    const fs = phone ? W * .085 : Math.min(W * .068, 112);
    const ls = lerp(.3, .06, e0);
    apWord.style.fontSize = fs + 'px';
    apWord.style.letterSpacing = ls + 'em';
    const wL = apL.offsetWidth, wR = apR.offsetWidth;
    const w0 = glyph.w * fs, h0 = glyph.h * fs, sw = glyph.sw * fs;
    const before = glyph.bl * fs, after = (glyph.br + ls) * fs;    // the O's side bearings + spacing
    const mL = phone ? 10 : Math.max(28, W * .035), mR = phone ? 10 : Math.max(90, W * .06);   // right side leaves room for the NIV ruler
    const room = W - mL - mR - wL - wR - before - after;
    // final O: a wide pill on desktop, a tall capsule on phones (the letters stay on one line beside it)
    const wA = Math.max(w0, room);
    const hA = phone ? Math.min(H * .66, 600) : Math.min(H * .6, Math.max(h0 * 1.7, wA * .42));
    const wO = lerp(w0, wA, eA), hO = lerp(h0, hA, eA);
    const rowW = wL + before + wO + after + wR;
    const x0 = mL + (W - mL - mR - rowW) / 2;
    const xL = x0, xO = x0 + wL + before, xR = xO + wO + after;
    const yTop = (H - fs) / 2 + (phone ? 10 : 20);                // line box of APPR / CHE
    const cy = yTop + (glyph.top + glyph.h / 2) * fs;             // centre of the letter O's ink
    apL.style.transform = `translate3d(${xL}px,${yTop}px,0)`;
    apR.style.transform = `translate3d(${xR}px,${yTop}px,0)`;
    apO.style.transform = `translate3d(${xO}px,${cy - hO / 2}px,0)`;
    apO.style.width = wO + 'px'; apO.style.height = hO + 'px';
    apO.style.borderWidth = sw.toFixed(2) + 'px';
    // corners: the letter's ellipse → a pill whose round ends keep the O's curve
    const pill = Math.min(hO, wO) / 2, k = smooth(0, .25, eA);
    apO.style.borderRadius = `${lerp(wO / 2, pill, k).toFixed(1)}px / ${lerp(hO / 2, pill, k).toFixed(1)}px`;
    // text sits in the straight part of the pill
    const tw = phone ? wO * .84 : Math.max(60, wO - hO * .55), th = phone ? hO - wO * .72 : hO * .8;
    apTxt.style.width = tw + 'px'; apTxt.style.maxHeight = 'none';
    if (eT > 0 && (Math.abs(tw - (apTxt._w || 0)) > 4 || Math.abs(th - (apTxt._h || 0)) > 4)) {
      apTxt._w = tw; apTxt._h = th; let f = phone ? 14 : Math.min(22, Math.max(15, W * .0135));
      apTxt.style.fontSize = f + 'px';
      for (let k2 = 0; k2 < 18 && apTxt.scrollHeight > th && f > 10; k2++) { f -= .5; apTxt.style.fontSize = f + 'px'; }
    }
    apTxt.style.transform = `translate3d(${xO + (wO - tw) / 2}px, ${cy - apTxt.offsetHeight / 2}px, 0)`;
    apTxt.style.opacity = eT * (1 - ex);
    apTxt.style.filter = `blur(${((1 - eT) * 8 + ex * 3).toFixed(1)}px)`;
    const apA = pre * 1.5 + (1 - e0) * .35 + ex * .35;
    apDOF.forEach(d => d.set(apA, .5 - pre * 1.6 + ex * .6));
    const blur = pre * 14 + ex * 3;
    apO.style.filter = blur > .2 ? `blur(${blur.toFixed(1)}px)` : 'none';
    apWord.style.opacity = Math.max(0, 1 - pre * .6 - ex);   // leaving: a clean fade, only a touch of blur
    apHint.style.opacity = 1 - smooth(.04, .16, p);
    apLabel.style.opacity = 1 - ex;
  }

  /* ---------- home: blur again as you scroll away ---------- */
  const homeInner = $('.home__inner'), calques = $$('.calque');
  function updateHome(y) {
    body.classList.toggle('at-home', y < vh * .5);
    if (!homeInner || y > vh * 1.3) return;
    const p = clamp(y / (vh * .75));
    homeInner.style.opacity = 1 - p * .7;
    homeInner.style.transform = `translate3d(0, ${-p * 8}vh, 0) scale(${1 + p * .06})`;
  }


  /* ---------- section transitions: a blur band rides each boundary as it crosses the screen ---------- */
  const seam = document.createElement('div'); seam.className = 'seam'; seam.setAttribute('aria-hidden', 'true');
  body.appendChild(seam);
  const bounds = $$('main > *').slice(1);
  const calqueFix = $('.calque--fixed'), instrEl = $('.instruments'), contactEl = $('#contact');
  // the boundary softens only while the page is moving, and is fully sharp again ~0.3 s after scrolling stops
  let seamNear = 0, seamAmt = 0, seamLastY = scrollY, seamShown = -1;
  function seamTick() {
    const y = scrollY, dy = Math.abs(y - seamLastY); seamLastY = y;
    const want = Math.min(1, dy / 28);
    seamAmt = lerp(seamAmt, want, want > seamAmt ? .35 : .14);
    if (seamAmt < .02) seamAmt = 0;
    const b = +(seamAmt * seamNear * 9).toFixed(1);
    if (b !== seamShown) { seamShown = b; seam.style.setProperty('--sb', b + 'px'); }
  }
  function updateSeams(y) {
    let best = null, bd = 1e9;
    bounds.forEach(b => { const t = b.getBoundingClientRect().top; const d = Math.abs(t - vh * .5); if (t > -vh * .25 && t < vh * 1.25 && d < bd) { bd = d; best = t; } });
    if (best === null || reduce) { seam.style.opacity = 0; }
    else {
      const k = clamp(1 - Math.abs(best - vh * .5) / (vh * .75));
      seamNear = k * k * (3 - 2 * k);              // strength comes from scroll speed (see seamTick) — never blurs at rest
      seam.style.opacity = 1;
      seam.style.transform = `translate3d(0, ${(best - seam.offsetHeight / 2).toFixed(1)}px, 0)`;
    }
    // the shared tracing-paper background fades once the presentation has been read
    // the scale bar turns light as soon as the blue contact sheet slides under it
    if (instrEl && contactEl) instrEl.classList.toggle('on-dark', contactEl.getBoundingClientRect().top < vh - 30);
    if (ap) { const ar = ap.getBoundingClientRect(); body.classList.toggle('in-approche', ar.top < vh * .6 && ar.bottom > vh * .4); }
    if (calqueFix && ap) {
      const end = ap.offsetTop + ap.offsetHeight - vh;
      const o = 1 - clamp((y - end) / (vh * .7));
      calqueFix.style.opacity = o.toFixed(3);
      calqueFix.style.visibility = o <= 0 ? 'hidden' : 'visible';
    }
  }

  /* ---------- reveal on intersect ---------- */
  // (IntersectionObserver skips fully clip-pathed targets, so check geometry on scroll)
  let pending = $$('.reveal-img, .reveal-up, .split-lines, .tl, .stats');
  function checkReveals() {
    if (!pending.length) return;
    pending = pending.filter(el => {
      const r = el.getBoundingClientRect();
      if (r.top < vh * .88 && r.bottom > 0) {
        el.classList.add('is-in');
        if (el.matches('.split-lines')) setTimeout(() => el.classList.add('is-settled'), 1700);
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

  /* ---------- lightbox ---------- */
  const lb = $('#lightbox'), lbImg = lb.querySelector('img'), lbCap = lb.querySelector('.lightbox__cap');
  $$('[data-lb]').forEach(f => f.addEventListener('click', () => {
    const im = f.querySelector('img');
    lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt;
    lbCap.textContent = f.querySelector('figcaption')?.textContent || '';
    lb.classList.add('on'); lb.setAttribute('aria-hidden', 'false');
  }));
  const openLightbox = (im, cap) => {
    lbImg.src = im.currentSrc || im.src; lbImg.alt = im.alt; lbCap.textContent = cap || '';
    lb.classList.add('on'); lb.setAttribute('aria-hidden', 'false');
  };
  const closeLb = () => { lb.classList.remove('on'); lb.setAttribute('aria-hidden', 'true'); };
  lb.addEventListener('click', e => { if (e.target !== lbImg) closeLb(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });

  /* ---------- carnet: endless loop carousel (centre pops, sides fade) ---------- */
  const loopEl = $('.loop');
  if (loopEl) {
    const slides = $$('.loop__slide', loopEl), N = slides.length;
    const titles = JSON.parse($('#loopTitles').textContent);
    const numEl = $('#loopNum'), titleEl = $('#loopTitle');
    let pos = 0, target = 0, spacing = 400, lastIdx = -1, auto, inView = false, hover = false;
    const wrap = d => ((d % N) + N + N / 2) % N - N / 2;           // shortest signed distance on the ring
    const measure = () => { spacing = slides[0].offsetWidth * (vw < 900 ? .74 : .82); };
    const go = n => { target = Math.round(target) + n; restart(); };
    const restart = () => { clearInterval(auto); if (!reduce) auto = setInterval(() => { if (inView && !hover && !drag) target = Math.round(target) + 1; }, 4200); };

    // drag / swipe
    let drag = null;
    loopEl.addEventListener('pointerdown', e => {
      if (e.target.closest('.loop__btn')) return;
      drag = { x: e.clientX, y: e.clientY, start: target, moved: false, v: 0, lx: e.clientX, axis: null };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.axis && Math.abs(dx) + Math.abs(dy) > 6) drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.axis !== 'x') return;
      drag.moved = true;
      drag.v = e.clientX - drag.lx; drag.lx = e.clientX;
      target = drag.start - dx / spacing;
    });
    addEventListener('pointerup', e => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved) { target = Math.round(target - d.v / 40); restart(); return; }
      const fig = e.target.closest('.loop__slide');
      if (!fig || !loopEl.contains(fig)) return;
      const off = Math.round(wrap(+fig.dataset.i - pos));
      if (off === 0) openLightbox(fig.querySelector('img'), titles[+fig.dataset.i]);   // centre → full view
      else go(off);                                                                       // side → bring to centre
    });
    // trackpad horizontal swipe
    let wheelAcc = 0, wheelT;
    loopEl.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); wheelAcc += e.deltaX;
      clearTimeout(wheelT); wheelT = setTimeout(() => { wheelAcc = 0; }, 160);
      if (Math.abs(wheelAcc) > 60) { go(Math.sign(wheelAcc)); wheelAcc = 0; }
    }, { passive: false });
    $$('.loop__btn', loopEl).forEach(b => b.addEventListener('click', () => go(+b.dataset.dir)));
    addEventListener('keydown', e => {
      if (!inView || lb.classList.contains('on') || /input|textarea/i.test(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
    });
    loopEl.addEventListener('pointerenter', () => hover = true);
    loopEl.addEventListener('pointerleave', () => hover = false);
    new IntersectionObserver(([en]) => { inView = en.isIntersecting; }, { threshold: .35 }).observe(loopEl);

    const render = () => {
      pos = reduce ? target : lerp(pos, target, .1);
      slides.forEach((s, i) => {
        const d = wrap(i - pos), a = Math.abs(d);
        const sc = 1 - Math.min(a, 2) * .27;
        s.style.transform = `translate3d(calc(-50% + ${d * spacing}px), -50%, 0) scale(${sc})`;
        s.style.opacity = a > 2.6 ? 0 : a < .5 ? 1 : Math.max(0, 1 - (a - .5) * .5);
        s.style.zIndex = String(100 - Math.round(a * 10));
        s.style.filter = `grayscale(${Math.min(1, a)}) brightness(${1 - Math.min(a, 1) * .12})`;
        s.classList.toggle('is-center', a < .5);
      });
      const idx = ((Math.round(pos) % N) + N) % N;
      if (idx !== lastIdx) { lastIdx = idx; numEl.textContent = String(idx + 1).padStart(2, '0'); titleEl.textContent = titles[idx]; }
      requestAnimationFrame(render);
    };
    measure(); addEventListener('resize', measure); restart(); requestAnimationFrame(render);
  }


  /* ---------- project viewer: each project opens on its own page, over the index ---------- */
  const pvw = $('#pview'), pvSecs = pvw ? $$('.project', pvw) : [];
  const pvN = pvw && $('.pview__n', pvw), pvNext = pvw && $('.pview__next', pvw);
  let pvCur = null;
  function preloadProject(sec) { $$('img[loading="lazy"]', sec).slice(0, 2).forEach(i => { i.loading = 'eager'; }); }
  function openProject(id, push = true) {
    const sec = pvSecs.find(x => x.id === id);
    if (!sec) return;
    pvSecs.forEach(x => { x.hidden = x !== sec; });
    pvCur = sec;
    const k = pvSecs.indexOf(sec), nx = pvSecs[(k + 1) % pvSecs.length];
    pvN.textContent = String(k + 1).padStart(2, '0');
    pvNext.dataset.to = nx.id;
    $('.pview__next-t', pvw).textContent = $('.project__title', nx).textContent.replace(/\s+/g, ' ').trim();
    $('.pview__next-img', pvw).src = $('.project__bg img', nx).src;
    pvw.hidden = false; pvw.setAttribute('aria-hidden', 'false');
    body.classList.add('pv-open');
    pvw.scrollTop = 0;
    requestAnimationFrame(() => {
      pvw.classList.add('on');
      drawMondrianLines(); onScroll();
    });
    if (push && location.hash !== '#' + id) history.pushState({ pvw: id }, '', '#' + id);
  }
  function closeProject(fromHistory = false) {
    if (!pvCur) return;
    if (!fromHistory && history.state && history.state.pvw) { history.back(); return; }
    pvCur = null;
    pvw.classList.remove('on'); pvw.setAttribute('aria-hidden', 'true');
    body.classList.remove('pv-open', 'theme-dark');
    setTimeout(() => { if (!pvCur) pvw.hidden = true; onScroll(); }, 500);
    if (fromHistory === false && location.hash) history.replaceState(null, '', location.pathname);
  }
  function stepProject(d) {
    if (!pvCur) return;
    const k = pvSecs.indexOf(pvCur), nx = pvSecs[(k + d + pvSecs.length) % pvSecs.length];
    pvw.classList.add('swap');
    setTimeout(() => { openProject(nx.id, false); history.replaceState({ pvw: nx.id }, '', '#' + nx.id); pvw.classList.remove('swap'); }, 380);
  }
  if (pvw) {
    pvw.hidden = true;
    pvw.addEventListener('scroll', () => onScroll(), { passive: true });
    $('.pview__close', pvw).addEventListener('click', () => closeProject());
    $$('[data-step]', pvw).forEach(b => b.addEventListener('click', () => stepProject(+b.dataset.step)));
    pvNext.addEventListener('click', e => { e.preventDefault(); stepProject(1); });
    addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !pvCur || lb.classList.contains('on') || $('.viewer.is-walking')) return;
      closeProject();
    });
    addEventListener('popstate', () => {
      const id = location.hash.slice(1);
      if (pvSecs.some(x => x.id === id)) openProject(id, false); else closeProject(true);
    });
    if (pvSecs.some(x => '#' + x.id === location.hash)) {
      history.replaceState({ pvw: location.hash.slice(1) }, '', location.hash);
      openProject(location.hash.slice(1), false);
    }
  }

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
  const northNeedle = $('#northNeedle'), levelVal = $('#levelVal'), levelTicks = $('.level__ticks');
  if (levelTicks) levelTicks.innerHTML = Array.from({ length: 41 }, (_, i) => `<i class="${i % 5 ? '' : 'major'}"></i>`).join('');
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

    if (reduce) { $$('.w').forEach(w => w.classList.add('on')); updateApproche(); checkBlocks(); return; }

    updateHome(y);
    updateSeams(y);
    updateApproche();
    checkBlocks();
    stripsTouch();

    // instruments: north arrow turns, level ruler shows depth in metres
    if (northNeedle) northNeedle.setAttribute('transform', `rotate(${(y / docH) * 360} 24 24)`);
    if (levelVal) {
      const niv = -(y / 100);
      levelVal.textContent = (niv > 0 ? '+' : niv === 0 ? '+' : '−') + Math.abs(niv).toFixed(2);
      levelTicks.style.transform = `translate3d(0, ${-(y % 100) * .6}px, 0)`;
    }

    // scrub text
    scrubTexts.forEach(({ el, words }) => {
      const p = progRange(el, .9, .35);
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    });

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
  // home title: blurred while loading → focus sweeps in → stays crisp, breathing → defocuses as you scroll
  function homeFocus(now) {
    if (!homeDOF.length || scrollY > vh * 1.3) return;
    const p = clamp(scrollY / (vh * .75));
    let A, f;
    if (!readyAt) { A = 1; f = -1.3 + Math.sin(now / 650) * .18; }
    else {
      const r = clamp((now - readyAt) / 2600), e = 1 - Math.pow(1 - r, 3);
      A = lerp(1, reduce ? 0 : .07, e);
      f = lerp(-1.3, .5, e) + Math.sin(now / 2400) * .3 * e;
    }
    A += p * 1.6; f += p * 1.9;
    homeDOF.forEach(d => d.set(A, f, p * .02));
  }
  function loop() {
    homeFocus(performance.now());
    if (!reduce) seamTick();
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
    }
    // distinction preview follow
    if (prev) {
      pv.x = lerp(pv.x, pv.tx, .14); pv.y = lerp(pv.y, pv.ty, .14);
      prev.style.transform = `translate3d(${pv.x + 30}px, ${pv.y - 110}px, 0) rotate(${(pv.tx - pv.x) * .04}deg)`;
    }
    requestAnimationFrame(loop);
  }

  /* ---------- init ---------- */
  function onResize() {
    vh = innerHeight; vw = innerWidth;
    layoutMondrian();
    onScroll();
  }
  addEventListener('resize', onResize);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('load', onResize);
  onResize();
  requestAnimationFrame(loop);

  /* ---------- section rail (desktop) + section sheet (mobile) ---------- */
  const SECS = [
    ['top', 'Accueil', '.home'], ['manifeste', 'Approche'], ['projets', 'Projets'],
    ['distinctions', 'Distinctions'], ['carnets', 'Carnets'], ['parcours', 'Parcours'], ['contact', 'Contact'],
  ].map(([id, label, sel], i) => ({ id, label, n: String(i + 1).padStart(2, '0'), el: sel ? $(sel) : document.getElementById(id) }))
   .filter(s => s.el);

  const pill = document.createElement('button');
  pill.className = 'secpill'; pill.type = 'button'; pill.setAttribute('aria-haspopup', 'dialog');
  pill.innerHTML = `<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15"/><circle class="secpill__arc" cx="18" cy="18" r="15" pathLength="1"/></svg>
    <span class="secpill__n">01</span><span class="secpill__t">Accueil</span><span class="secpill__c" aria-hidden="true">▴</span>`;
  body.appendChild(pill);

  const sheet = document.createElement('div');
  sheet.className = 'secsheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Aller à une section'); sheet.setAttribute('aria-hidden', 'true');
  sheet.innerHTML = `<div class="secsheet__panel">
      <div class="secsheet__head"><span class="mono-s">Index des planches</span><button type="button" class="secsheet__x mono-s">Fermer ✕</button></div>
      <ol>${SECS.map((s, i) => `<li><a href="#${s.id}" data-i="${i}"><span class="mono-s">${s.n}</span><b>${s.label}</b><i></i></a></li>`).join('')}</ol>
    </div>`;
  body.appendChild(sheet);
  const sheetLinks = $$('a', sheet);
  const openSheet = () => { sheet.classList.add('on'); sheet.setAttribute('aria-hidden', 'false'); };
  const closeSheet = () => { sheet.classList.remove('on'); sheet.setAttribute('aria-hidden', 'true'); };
  pill.addEventListener('click', openSheet);
  sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('.secsheet__x') || e.target.closest('a')) closeSheet(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  let curSec = -1;
  const levelEl = $('.level'), levelSec = $('#levelSec');
  function updateRail() {
    let cur = 0;
    SECS.forEach((s, i) => { if (s.el.getBoundingClientRect().top < vh * .5) cur = i; });
    // progress through the current section
    const r = SECS[cur].el.getBoundingClientRect();
    const sp = clamp((vh * .5 - r.top) / Math.max(1, r.height));
    pill.querySelector('.secpill__arc').style.strokeDashoffset = 1 - (cur + sp) / SECS.length;
    pill.classList.toggle('show', scrollY > vh * .6);
    const onBlue = SECS[cur].id === 'contact';
    pill.classList.toggle('on-blue', onBlue); levelEl && levelEl.classList.toggle('on-blue', onBlue);
    if (levelSec) levelSec.textContent = SECS[cur].n + ' · ' + SECS[cur].label;
    if (cur !== curSec) {
      curSec = cur;
      pill.querySelector('.secpill__n').textContent = SECS[cur].n;
      pill.querySelector('.secpill__t').textContent = SECS[cur].label;
      sheetLinks.forEach((a, i) => { a.classList.toggle('on', i === cur); a.classList.toggle('past', i < cur); });
    }
  }
  addEventListener('scroll', updateRail, { passive: true });
  addEventListener('resize', updateRail);
  updateRail();


  /* ---------- NIV ruler = interactive scroll control (drag up/down, click, wheel) ---------- */
  if (levelEl) {
    let rd = null;
    const maxY = () => document.documentElement.scrollHeight - vh;
    levelEl.addEventListener('pointerdown', e => {
      e.preventDefault();
      rd = { y: e.clientY, start: scrollY, moved: false };
      levelEl.setPointerCapture(e.pointerId); levelEl.classList.add('is-drag');
    });
    levelEl.addEventListener('pointermove', e => {
      if (!rd) return;
      const dy = e.clientY - rd.y;
      if (Math.abs(dy) > 3) rd.moved = true;
      // the ruler is a scaled section: ~420 px of drag spans the whole page
      window.scrollTo(0, clamp(rd.start + dy * maxY() / 420, 0, maxY()));
    });
    const end = e => {
      if (!rd) return;
      if (!rd.moved) {              // click above / below the marker: jump one section
        const r = levelEl.getBoundingClientRect(), up = e.clientY < r.top + r.height / 2;
        const i = clamp(curSec + (up ? -1 : 1), 0, SECS.length - 1);
        SECS[i].el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      }
      rd = null; levelEl.classList.remove('is-drag');
    };
    levelEl.addEventListener('pointerup', end); levelEl.addEventListener('pointercancel', end);
  }

  // smooth anchor jumps that land correctly on the pinned section
  $$('a[href^="#"]:not(.strip)').forEach(a =>a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const t = $(id);
    if (!t) return;
    e.preventDefault();
    if (t.closest('.pview')) { openProject(t.id); return; }
    const y = t.getBoundingClientRect().top + scrollY - (id === '#projets' ? 0 : 0);
    window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  }));
})();
