/* =========================================================
   Salma Benfredj — 3D scenes (Three.js r170, vendored)
   1. Hero      : a Sidi-Bou-Saïd style building assembles in space
   2. Projet 01 : sun study on the luxury lodge unit
   3. Projet 03 : scroll flythrough along the red ribbon
   4. Projet 04 : exploded axonometric of the hotel levels
   ========================================================= */
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

const INK = 0x15213d, BLUE = 0x1f3f8a, RED = 0xd3262e, CLAY = 0xf4f0e8;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = matchMedia('(max-width: 900px)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - t, 3);

/* ---------- WebGL support ---------- */
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch { return false; }
}
if (!webglOK()) {
  document.documentElement.classList.add('no-webgl');
  window.__sb3dReady = true; window.dispatchEvent(new Event('sb:3d'));
  throw new Error('WebGL unavailable — showing image fallbacks');
}

/* ---------- materials & helpers ---------- */
const lineMats = new Map();
function lineMat(color = INK, opacity = .55) {
  const k = color + ':' + opacity;
  if (!lineMats.has(k)) lineMats.set(k, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  return lineMats.get(k);
}
const M = {
  clay: new THREE.MeshStandardMaterial({ color: CLAY, roughness: .92, side: THREE.DoubleSide }),
  blue: new THREE.MeshStandardMaterial({ color: BLUE, roughness: .55 }),
  red: new THREE.MeshStandardMaterial({ color: RED, roughness: .5 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0xcdc3b2, roughness: .95 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x2b3a55, roughness: .08, metalness: .4, transparent: true, opacity: .72 }),
  rock: new THREE.MeshStandardMaterial({ color: 0xb4643a, roughness: 1, flatShading: true }),
  rock2: new THREE.MeshStandardMaterial({ color: 0x8f4a2b, roughness: 1, flatShading: true }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x6f7f4c, roughness: 1, flatShading: true }),
  sand: new THREE.MeshStandardMaterial({ color: 0xd8b791, roughness: 1 }),
  hidden: new THREE.MeshBasicMaterial({ visible: false }),
};
function edges(geo, color = INK, opacity = .5, angle = 25) {
  return new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), lineMat(color, opacity));
}
function solid(geo, mat, { line = true, lineColor = INK, lineOpacity = .45, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  if (line) m.add(edges(geo, lineColor, lineOpacity));
  return m;
}
const box = (w, h, d, mat = M.clay, o) => solid(new THREE.BoxGeometry(w, h, d), mat, o);
const at = (obj, x, y, z) => { obj.position.set(x, y, z); return obj; };

/* ---------- stage (renderer per canvas) + shared loop ---------- */
const stages = [];
function createStage(host, { fov = 30, shadows = true, dprMax = 2 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : dprMax));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  renderer.domElement.className = 'gl';
  host.appendChild(renderer.domElement);
  host.classList.add('has-gl');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, .1, 600);
  const st = { host, renderer, scene, camera, visible: false, w: 1, h: 1, update: null, onResize: null };
  const resize = () => {
    const r = host.getBoundingClientRect();
    st.w = Math.max(1, r.width); st.h = Math.max(1, r.height);
    renderer.setSize(st.w, st.h, false);
    camera.aspect = st.w / st.h; camera.updateProjectionMatrix();
    st.onResize && st.onResize();
  };
  new ResizeObserver(resize).observe(host); resize();
  new IntersectionObserver(([e]) => { st.visible = e.isIntersecting; }, { rootMargin: '150px' }).observe(host);
  stages.push(st);
  return st;
}
function sunLight(scene, { color = 0xffffff, intensity = 2.2, size = 30, map = 2048 } = {}) {
  const s = new THREE.DirectionalLight(color, intensity);
  s.castShadow = true;
  s.shadow.mapSize.set(mobile ? 1024 : map, mobile ? 1024 : map);
  Object.assign(s.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 200 });
  s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02;
  scene.add(s, s.target);
  return s;
}
function shadowFloor(scene, size = 200, opacity = .14) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity, color: INK }));
  f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f); return f;
}
// drag-to-rotate with inertia
function dragYaw(el, state) {
  let down = false, lx = 0;
  el.addEventListener('pointerdown', e => { down = true; lx = e.clientX; state.drag = true; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (!down) return;
    const dx = e.clientX - lx; lx = e.clientX;
    state.vel = dx * .006; state.yaw += state.vel;
  });
  const up = () => { down = false; state.drag = false; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
}
// scroll progress of a tall pinned section (0 → 1 while its sticky child is pinned)
function pinProgress(section) {
  const r = section.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
}

const mouse = { x: 0, y: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; }, { passive: true });

/* =========================================================
   1. HERO — building assembling in space + drifting fragments
   ========================================================= */
function heroScene() {
  const host = document.getElementById('hero3d');
  if (!host) return;
  const st = createStage(host, { fov: 28 });
  const { scene, camera } = st;

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7ab, 1.5));
  const sun = sunLight(scene, { intensity: 2.4, size: 16 });
  sun.position.set(-14, 26, 18);
  const floor = shadowFloor(scene, 120, .13);

  // plan grid + site circle
  const grid = new THREE.GridHelper(48, 24, INK, INK);
  grid.material.transparent = true; grid.material.opacity = .09; scene.add(grid);
  const ring = new THREE.Mesh(new THREE.RingGeometry(10.9, 11, 96), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: .35, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring);

  const building = new THREE.Group(); scene.add(building);
  const parts = [];
  const add = (obj, level) => { obj.userData.level = level; parts.push(obj); building.add(obj); return obj; };

  // --- level 0 : plinth, entry, stair
  add(at(box(11, 3, 7.5), 0, 1.5, 0), 0);
  add(at(box(1.6, 2.2, .12, M.blue, { lineOpacity: .2 }), -2.2, 1.1, 3.8), 0);               // blue door
  for (let i = 0; i < 3; i++) add(at(box(1, 1.2, .12, M.blue, { lineOpacity: .2 }), 1 + i * 1.7, 1.7, 3.8), 0); // windows
  for (let i = 0; i < 6; i++) add(at(box(2.4, .3, .5), 4.2, .15 + i * .3, 3.6 + (5 - i) * .5 - 2.5 + 2.6), 0);  // front stair
  // arch over entry
  const archG = new THREE.TorusGeometry(1.1, .16, 6, 28, Math.PI);
  add(at(solid(archG, M.clay), -2.2, 2.2, 3.85), 0);

  // --- level 1 : main volume + terrace pergola
  add(at(box(7, 3, 6.2), -2, 4.5, -.4), 1);
  for (let i = 0; i < 2; i++) add(at(box(1, 1.5, .12, M.blue, { lineOpacity: .2 }), -4 + i * 2.6, 4.6, 2.75), 1);
  for (let i = 0; i < 4; i++) add(at(solid(new THREE.CylinderGeometry(.16, .16, 3, 10), M.clay), 2.4 + (i % 2) * 2.6, 4.5, 2.6 - Math.floor(i / 2) * 4.6), 1);
  add(at(box(3.4, .22, 5.4), 3.7, 6.1, .3), 1);                                              // pergola slab
  for (let i = 0; i < 6; i++) add(at(box(.1, .12, 5.4, M.blue, { line: false }), 2.3 + i * .55, 6.28, .3), 1);
  // parapet on plinth roof
  add(at(box(4, .6, .18), 3.5, 3.3, 3.66), 1);
  add(at(box(.18, .6, 7.5), 5.41, 3.3, 0), 1);

  // --- level 2 : top room + drum + dome
  add(at(box(4.2, 2.6, 4.2), -2.6, 7.3, -.6), 2);
  add(at(box(.9, 1.3, .12, M.blue, { lineOpacity: .2 }), -2.6, 7.3, 1.56), 2);
  add(at(solid(new THREE.CylinderGeometry(1.7, 1.7, .6, 32), M.clay), -2.6, 8.9, -.6), 3);
  add(at(solid(new THREE.SphereGeometry(1.7, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.clay, { lineOpacity: .25 }), -2.6, 9.2, -.6), 3);
  add(at(solid(new THREE.CylinderGeometry(.05, .05, .9, 6), M.blue, { line: false }), -2.6, 11.3, -.6), 3);
  // tower on the right-back
  add(at(box(2.2, 6, 2.2), 4, 6, -2.4), 2);
  add(at(box(.7, 1.6, .12, M.blue, { lineOpacity: .2 }), 4, 7.2, -1.24), 2);

  parts.forEach(p => {
    p.userData.final = p.position.clone();
    p.userData.finalQ = p.quaternion.clone();
    const dir = new THREE.Vector3(Math.random() - .5, Math.random() * .8 + .1, Math.random() - .5).normalize();
    p.userData.start = p.position.clone().add(dir.multiplyScalar(26 + Math.random() * 30));
    p.userData.startQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
    p.userData.delay = p.userData.level * .35 + Math.random() * .55;
    if (!reduce) { p.position.copy(p.userData.start); p.quaternion.copy(p.userData.startQ); }
  });
  document.getElementById('heroAsmTotal').textContent = String(parts.length).padStart(2, '0');
  const asmEl = document.getElementById('heroAsm');

  // --- drifting architectural fragments
  const frags = new THREE.Group(); scene.add(frags);
  const fragDefs = [
    () => edges(new THREE.TorusGeometry(1.4, .18, 4, 24, Math.PI), INK, .45, 1),
    () => { const g = new THREE.Group(); g.add(solid(new THREE.CylinderGeometry(.22, .26, 3.4, 12), M.clay, { lineOpacity: .3 })); g.add(at(box(.8, .25, .8), 0, 1.8, 0)); g.add(at(box(.8, .25, .8), 0, -1.8, 0)); return g; },
    () => box(3.2, .18, 2.2, M.clay, { lineOpacity: .35 }),
    () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(at(box(1.6, .25, .45), 0, i * .25, -i * .45)); return g; },
    () => edges(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), BLUE, .5, 1),
    () => edges(new THREE.BoxGeometry(2, 2, 2), INK, .4),
    () => { const g = new THREE.Group(); g.add(edges(new THREE.BoxGeometry(1.4, 2.2, .1), BLUE, .7)); g.add(edges(new THREE.BoxGeometry(.04, 2.2, .1), BLUE, .7)); return g; },
    () => solid(new THREE.TorusGeometry(1, .22, 6, 24, Math.PI), M.blue, { lineOpacity: .2 }),
    () => edges(new THREE.CylinderGeometry(1.2, 1.2, .4, 6), INK, .45),
    () => box(.4, 3, .4, M.clay, { lineOpacity: .35 }),
  ];
  const nFrag = mobile ? 14 : 26;
  for (let i = 0; i < nFrag; i++) {
    const f = fragDefs[i % fragDefs.length]();
    const ang = Math.random() * Math.PI * 2, rad = 14 + Math.random() * 20;
    f.position.set(Math.cos(ang) * rad, 2 + Math.random() * 20, Math.sin(ang) * rad);
    f.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    const s = .6 + Math.random() * .9; f.scale.setScalar(s);
    f.userData.spin = new THREE.Vector3((Math.random() - .5) * .3, (Math.random() - .5) * .3, (Math.random() - .5) * .2);
    f.userData.bob = Math.random() * 6; f.userData.y0 = f.position.y;
    f.traverse(o => { if (o.isMesh) o.castShadow = false; });
    frags.add(f);
  }

  const view = { yaw: -.5, vel: 0, drag: false };
  dragYaw(host, view);
  let started = reduce, t0 = 0;
  const start = () => { if (!started) { started = true; t0 = performance.now(); } };
  if (window.__sbReady) start(); else window.addEventListener('sb:ready', start, { once: true });

  const target = new THREE.Vector3(0, 4, 0);
  st.onResize = () => {
    // push the model to the right on wide screens, below the title on phones
    const wide = st.w > 900;
    camera.setViewOffset(st.w, st.h, wide ? -st.w * .24 : 0, wide ? st.h * .02 : -st.h * .12, st.w, st.h);
    camera.fov = wide ? 28 : 40; camera.updateProjectionMatrix();
  };
  st.onResize();

  st.update = (time, dt) => {
    // scroll → exploded axonometric (levels lift apart)
    const ex = smooth(0, 1, clamp(scrollY / innerHeight));
    // assembly from space + explode offset
    const el = started ? (performance.now() - t0) / 1000 : 0;
    let done = 0;
    parts.forEach(p => {
      const u = p.userData;
      const k = reduce ? 1 : started ? easeOut(clamp((el - u.delay) / 1.6)) : 0;
      if (k >= 1) done++;
      p.position.lerpVectors(u.start, u.final, k);
      p.position.y += u.level * 2.4 * ex;
      p.quaternion.slerpQuaternions(u.startQ, u.finalQ, k);
    });
    asmEl.textContent = String(done).padStart(2, '0');

    // rotation (auto + drag inertia)
    if (!view.drag) { view.vel *= .94; view.yaw += view.vel + (reduce ? 0 : dt * .06); }
    building.rotation.y = view.yaw;

    // fragments drift
    if (!reduce) frags.children.forEach(f => {
      f.rotation.x += f.userData.spin.x * dt; f.rotation.y += f.userData.spin.y * dt; f.rotation.z += f.userData.spin.z * dt;
      f.position.y = f.userData.y0 + Math.sin(time * .5 + f.userData.bob) * .8;
    });
    frags.rotation.y = time * .015 + mouse.x * .15;

    // camera: gentle parallax + rises with scroll
    const r = (st.w > 900 ? 56 : 62) - ex * 6;
    camera.position.set(
      Math.sin(.7 + mouse.x * .12) * r,
      19 + ex * 10 - mouse.y * 3,
      Math.cos(.7 + mouse.x * .12) * r);
    target.y = 4 + ex * 3;
    camera.lookAt(target);
    floor.material.opacity = .13 * (1 - ex * .6);
  };
}

/* =========================================================
   2. PROJET 01 — sun study on the luxury lodge unit
   ========================================================= */
function sunScene() {
  const wrap = document.getElementById('sun3d');
  if (!wrap) return;
  const host = wrap.querySelector('.viewer__canvas');
  const st = createStage(host, { fov: 30 });
  const { scene, camera } = st;

  const hemi = new THREE.HemisphereLight(0xfff4e6, 0xc89c72, 1.1); scene.add(hemi);
  const sun = sunLight(scene, { intensity: 3, size: 26 });

  // ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 72), M.sand);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const model = new THREE.Group(); scene.add(model);
  const swap = []; // meshes whose material changes with the display mode
  const reg = (m, kind) => { m.userData.kind = kind; m.userData.mat = m.material; swap.push(m); return m; };

  // terrace slab (irregular footprint)
  const shape = new THREE.Shape([[-6, -3.5], [5, -4.2], [6.4, 1.8], [1.5, 5], [-6.4, 3.4]].map(([x, z]) => new THREE.Vector2(x, z)));
  const slabG = new THREE.ExtrudeGeometry(shape, { depth: .45, bevelEnabled: false });
  slabG.rotateX(Math.PI / 2); slabG.translate(0, .45, 0);
  model.add(reg(solid(slabG, M.concrete), 'concrete'));

  // closed back volume
  model.add(reg(at(box(9, 3, 1.2, M.concrete), -.6, 1.95, -3.1), 'concrete'));
  model.add(reg(at(box(1.2, 3, 5, M.concrete), -5.2, 1.95, -1), 'concrete'));
  // glazing
  const glass = reg(at(box(8.6, 2.7, .12, M.glass, { lineOpacity: .6 }), -.8, 1.8, 1.4), 'glass');
  glass.castShadow = false; model.add(glass);
  for (let i = 0; i <= 6; i++) model.add(reg(at(box(.08, 2.7, .16, M.blue, { line: false }), -5 + i * 1.4, 1.8, 1.4), 'blue'));
  // sloped wedge (the triangular wall of the render)
  const tri = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(3.6, 0), new THREE.Vector2(0, 3.3)]);
  const wedgeG = new THREE.ExtrudeGeometry(tri, { depth: 5.2, bevelEnabled: false });
  wedgeG.translate(0, .45, -2.6);
  const wedge = reg(solid(wedgeG, M.concrete), 'concrete'); wedge.position.x = 3.5; model.add(wedge);
  // tilted roof plane with overhang
  const roofShape = new THREE.Shape([[-7.2, -4.4], [6.2, -5], [7.8, 2.6], [1.5, 5.6], [-7.6, 4]].map(([x, z]) => new THREE.Vector2(x, z)));
  const roofG = new THREE.ExtrudeGeometry(roofShape, { depth: .35, bevelEnabled: false });
  roofG.rotateX(Math.PI / 2);
  const roof = reg(solid(roofG, M.concrete), 'concrete');
  roof.position.y = 3.95; roof.rotation.z = -.07; roof.rotation.x = .03; model.add(roof);
  // scale figures
  const fig = () => { const g = new THREE.Group(); g.add(at(solid(new THREE.CapsuleGeometry(.22, 1.1, 4, 8), M.clay, { line: false }), 0, 1.25, 0)); g.add(at(solid(new THREE.SphereGeometry(.17, 10, 8), M.clay, { line: false }), 0, 2.1, 0)); return g; };
  model.add(at(fig(), 2.5, .45, 3.2));
  model.add(at(fig(), -3.8, .45, 2.8));

  // the Fabédougou domes: layered beehive rocks
  const rocks = new THREE.Group(); scene.add(rocks);
  const dome = (r, h, x, z) => {
    const g = new THREE.Group(); const n = Math.round(h / .7);
    for (let i = 0; i < n; i++) {
      const t = i / n, rr = r * Math.sqrt(1 - t * t * .92) * (1 + Math.sin(i * 1.7) * .03);
      const cg = new THREE.CylinderGeometry(rr * .97, rr, h / n * 1.02, 18);
      const m = new THREE.Mesh(cg, i % 2 ? M.rock : M.rock2);
      m.position.y = (i + .5) * h / n; m.castShadow = m.receiveShadow = true; g.add(m);
      const w = edges(cg, BLUE, .35, 40); w.userData.wireOnly = true; m.add(w);
    }
    g.position.set(x, 0, z); rocks.add(g);
  };
  [[5, 9, -14, -14], [4, 7, -4, -18], [6, 11, 8, -17], [3.4, 6, 17, -9], [4.5, 8, -19, -4], [3, 5, 14, 6]].forEach(a => dome(...a));
  // trees
  const trees = [];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + .3, r = 15 + (i % 3) * 4;
    const t = new THREE.Group();
    t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 1.4, 6), M.rock2), 0, .7, 0));
    const ig = new THREE.IcosahedronGeometry(1 + (i % 4) * .25, 0);
    const crown = new THREE.Mesh(ig, M.leaf); crown.position.y = 2; crown.castShadow = true;
    const w = edges(ig, BLUE, .35, 1); w.userData.wireOnly = true; crown.add(w);
    t.add(crown); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r + 2); scene.add(t); trees.push(t);
  }

  // modes
  const btns = [...wrap.querySelectorAll('[data-mode]')];
  let mode = 'rendu';
  // every mesh remembers its "rendu" material; lines remember their base style
  const prepare = root => root.traverse(o => {
    if (o.isMesh && !o.userData.orig) o.userData.orig = o.material;
    if (o.isLineSegments && !o.userData.base) { o.userData.base = o.material; if (o.userData.wireOnly || o.userData.modelLine) o.visible = false; }
  });
  prepare(scene);
  const isGlass = mat => mat === M.glass || (mat && mat.transparent && mat.opacity < .9);
  let ensureEdges = () => {};
  const setMode = m => {
    if (m !== 'rendu') ensureEdges();
    mode = m; btns.forEach(b => b.classList.toggle('on', b.dataset.mode === m));
    scene.traverse(o => {
      if (o.isMesh) o.material = m === 'rendu' ? o.userData.orig : m === 'maquette' ? (isGlass(o.userData.orig) ? M.glass : M.clay) : M.hidden;
      if (o.isLineSegments) {
        if (o.userData.wireOnly) o.visible = m === 'filaire';
        else if (o.userData.modelLine) { o.visible = m !== 'rendu'; o.material = m === 'filaire' ? lineMat(BLUE, .75) : lineMat(INK, .3); }
        else o.material = m === 'filaire' ? lineMat(BLUE, .9) : o.userData.base;
      }
    });
    wrap.dataset.mode = m;
  };
  btns.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // --- Salma's own SketchUp model, used exactly as exported (unite-luxe.glb)
  const loadEl = document.getElementById('sunLoad');
  let fitR = 42, realModel = null, UNIT = 1;      // UNIT = scene units per metre
  // The SimLab export uses the spec/gloss material extension, which three.js no longer
  // reads. Apply its colours, textures and transparency at load time; the file stays untouched.
  const applySpecGloss = gltf => {
    const parser = gltf.parser, defs = parser.json.materials || [], jobs = [];
    const done = new Set();
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(mt => {
        if (done.has(mt)) return; done.add(mt);
        const a = parser.associations.get(mt);
        const sg = a && a.materials !== undefined && defs[a.materials]?.extensions?.KHR_materials_pbrSpecularGlossiness;
        if (!sg) return;
        const f = sg.diffuseFactor || [1, 1, 1, 1];
        mt.color.setRGB(f[0], f[1], f[2]);
        if (f[3] < 1) { mt.transparent = true; mt.opacity = f[3]; mt.depthWrite = false; }
        mt.metalness = 0;
        mt.roughness = clamp(1 - (sg.glossinessFactor ?? .5), .35, 1);
        if (sg.diffuseTexture) jobs.push(parser.getDependency('texture', sg.diffuseTexture.index).then(tex => {
          tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; mt.map = tex; mt.needsUpdate = true;
        }));
        mt.needsUpdate = true;
      });
    });
    return Promise.all(jobs);
  };
  // edge lines are built only when Maquette/Filaire is first used
  ensureEdges = () => {
    if (!realModel || realModel.userData.edges) return;
    realModel.userData.edges = true;
    realModel.traverse(o => {
      if (!o.isMesh || o.geometry.attributes.position.count > 60000) return;
      const ln = edges(o.geometry, INK, .3, 30); ln.userData.modelLine = true; o.add(ln);
    });
    prepare(realModel);
  };
  const loadModel = () => {
    loadEl.textContent = '· chargement 0%';
    new GLTFLoader().load('assets/models/unite-luxe.glb', async gltf => {
      const g = gltf.scene;
      await applySpecGloss(gltf);
      // fit: largest horizontal side → 24 units, centred, resting on the ground
      const b0 = new THREE.Box3().setFromObject(g), s0 = b0.getSize(new THREE.Vector3());
      UNIT = 24 / Math.max(s0.x, s0.z);
      g.scale.setScalar(UNIT);
      const b1 = new THREE.Box3().setFromObject(g), c1 = b1.getCenter(new THREE.Vector3());
      g.position.set(-c1.x, -b1.min.y + .02, -c1.z);
      g.traverse(o => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        // SketchUp faces are single-sided: render + hit-test both sides so walls work from inside
        list.forEach(m => { m.side = THREE.DoubleSide; });
        o.castShadow = !list.some(m => m.transparent); o.receiveShadow = true;
      });
      model.visible = false;                       // retire the placeholder
      scene.add(g); realModel = g; prepare(g); setMode(mode);
      fitR = 46;
      rocks.scale.setScalar(1.45); trees.forEach(t => t.position.multiplyScalar(1.6));
      loadEl.textContent = '';
      wrap.classList.add('is-real');
    }, e => {
      if (e.total) loadEl.textContent = `· chargement ${Math.round(e.loaded / e.total * 100)}%`;
    }, err => { console.error('[3d] model', err); loadEl.textContent = '· maquette indisponible'; });
  };
  new IntersectionObserver((en, ob) => { if (en[0].isIntersecting) { ob.disconnect(); loadModel(); } }, { rootMargin: '900px' }).observe(host);

  // sun
  const slider = document.getElementById('sunHour');
  const tEl = document.getElementById('sunTime'), altEl = document.getElementById('sunAlt'), azEl = document.getElementById('sunAz');
  const needle = document.getElementById('compassNeedle');
  const cDawn = new THREE.Color(0xf2c7a0), cNoon = new THREE.Color(0xf1ece3), cWarm = new THREE.Color(0xffb27a), cWhite = new THREE.Color(0xfff6ea);
  let hour = +slider.value, hourTarget = hour;
  slider.addEventListener('input', () => { hourTarget = +slider.value; });
  const applySun = h => {
    const k = (h - 6) / 13;                       // 0 sunrise → 1 sunset
    const az = lerp(70, 290, k) * Math.PI / 180;  // east → west through south
    const alt = Math.sin(k * Math.PI) * 68 * Math.PI / 180 + .04;
    const d = 60;
    sun.position.set(Math.sin(az) * Math.cos(alt) * d, Math.sin(alt) * d, -Math.cos(az) * Math.cos(alt) * d);
    const low = 1 - Math.sin(k * Math.PI);
    sun.color.copy(cWhite).lerp(cWarm, Math.pow(low, 2));
    sun.intensity = .6 + Math.sin(k * Math.PI) * 2.8;
    hemi.intensity = .55 + Math.sin(k * Math.PI) * .7;
    const bg = cNoon.clone().lerp(cDawn, Math.pow(low, 1.6));
    host.style.backgroundColor = '#' + bg.getHexString();
    const hh = Math.floor(h), mm = Math.round((h - hh) * 60) % 60;
    tEl.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    altEl.textContent = String(Math.round(alt * 180 / Math.PI)).padStart(2, '0') + '°';
    azEl.textContent = String(Math.round(az * 180 / Math.PI)).padStart(3, '0') + '°';
  };
  applySun(hour);

  const view = { yaw: .35, vel: 0, drag: false };
  dragYaw(host, view);
  const target = new THREE.Vector3(0, 1.8, 0);

  /* ---- walk-through ("Visiter") ---- */
  const walk = { on: false, pos: new THREE.Vector3(), goal: new THREE.Vector3(), yaw: 0, pitch: -.05, keys: new Set(), blend: 0 };
  const visitBtn = wrap.querySelector('.viewer__visit');
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), down = new THREE.Vector3(0, -1, 0);
  const eye = () => 1.6 * UNIT;
  const solids = () => realModel ? [realModel] : [model];
  // floor height under (x, z): first surface below waist height
  const floorAt = (x, z, fromY) => {
    ray.set(new THREE.Vector3(x, fromY, z), down); ray.far = 50;
    const hit = ray.intersectObjects(solids(), true).find(h => h.object.isMesh && h.object.material !== M.hidden || h.object.isMesh);
    return hit ? hit.point.y : 0;
  };
  // free distance from the eye position in a horizontal direction (walls, furniture)
  // checked at waist and at head height (the unit has sloped walls)
  const freeDist = (from, dir) => {
    let d = Infinity;
    for (const dy of [-eye() * .45, -eye() * .02]) {
      ray.set(new THREE.Vector3(from.x, from.y + dy, from.z), dir); ray.far = 100;
      const h = ray.intersectObjects(solids(), true).find(x => x.object.isMesh);
      if (h) d = Math.min(d, h.distance);
    }
    return d;
  };
  const tryMove = delta => {
    const len = delta.length(); if (!len) return;
    const dir = delta.clone().normalize();
    if (freeDist(walk.goal, dir) < len + .7 * UNIT) return;      // blocked by a wall
    walk.goal.add(delta);
    walk.goal.y = floorAt(walk.goal.x, walk.goal.z, walk.goal.y + .2) + eye();
  };
  const enterWalk = () => {
    const b = new THREE.Box3().setFromObject(realModel || model), c = b.getCenter(new THREE.Vector3());
    const y0 = b.min.y + eye() * 1.3;
    walk.pos.set(c.x, floorAt(c.x, c.z, y0) + eye(), c.z);
    walk.goal.copy(walk.pos);
    // face the most open direction (usually the glazing / the view)
    let best = 0, bestD = -1;
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, d = Math.min(freeDist(walk.pos, new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))), 60);
      if (d > bestD) { bestD = d; best = a; }
    }
    walk.yaw = best; walk.pitch = -.05; walk.on = true;
    camera.near = .02; camera.updateProjectionMatrix();
    wrap.classList.add('is-walking'); visitBtn.textContent = 'Sortir ✕';
    if (mode === 'filaire') setMode('rendu');
  };
  const exitWalk = () => {
    walk.on = false; camera.near = .1; camera.updateProjectionMatrix();
    wrap.classList.remove('is-walking'); visitBtn.textContent = 'Visiter l’intérieur';
  };
  visitBtn.addEventListener('click', () => walk.on ? exitWalk() : enterWalk());

  // look around (drag) + tap/click a surface to walk there
  let pd = null;
  host.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; });
  host.addEventListener('pointermove', e => {
    if (!pd || !walk.on) return;
    const dx = e.clientX - pd.lx, dy = e.clientY - pd.ly; pd.lx = e.clientX; pd.ly = e.clientY;
    if (Math.abs(e.clientX - pd.x) + Math.abs(e.clientY - pd.y) > 6) pd.moved = true;
    walk.yaw -= dx * .005; walk.pitch = clamp(walk.pitch - dy * .004, -1.2, 1.2);
  });
  host.addEventListener('pointerup', e => {
    if (!pd) return;
    const tap = !pd.moved; pd = null;
    if (!walk.on || !tap) return;
    const r = host.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); ray.far = 200;
    const hit = ray.intersectObjects(solids(), true)[0];
    if (!hit) return;
    const p = hit.point.clone();
    const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : down.clone().negate();
    if (n.y < .6) {                                   // a wall: stop a step before it
      const back = new THREE.Vector3(p.x - walk.pos.x, 0, p.z - walk.pos.z);
      const d = back.length(); back.normalize();
      p.x = walk.pos.x + back.x * Math.max(0, d - .6 * UNIT); p.z = walk.pos.z + back.z * Math.max(0, d - .6 * UNIT);
    }
    walk.goal.set(p.x, floorAt(p.x, p.z, walk.pos.y + .2) + eye(), p.z);
  });
  // keyboard (ZQSD / WASD / arrows) and wheel while walking
  addEventListener('keydown', e => {
    if (!walk.on || !st.visible) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'z', 'q', 's', 'd', 'w', 'a'].includes(k)) { walk.keys.add(k); e.preventDefault(); }
    if (k === 'escape') exitWalk();
  });
  addEventListener('keyup', e => walk.keys.delete(e.key.toLowerCase()));
  host.addEventListener('wheel', e => {
    if (!walk.on) return;
    e.preventDefault();
    tryMove(new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw)).multiplyScalar(-e.deltaY * .004 * UNIT));
  }, { passive: false });
  // on-screen arrows (phones)
  wrap.querySelectorAll('[data-walk]').forEach(btn => {
    const k = btn.dataset.walk;
    const on = e => { e.preventDefault(); walk.keys.add(k); }, off = () => walk.keys.delete(k);
    btn.addEventListener('pointerdown', on); btn.addEventListener('pointerup', off); btn.addEventListener('pointerleave', off); btn.addEventListener('pointercancel', off);
  });

  const look = new THREE.Vector3();
  st.update = (time, dt) => {
    hour = lerp(hour, hourTarget, .12); applySun(hour);
    walk.blend = lerp(walk.blend, walk.on ? 1 : 0, .08);
    if (walk.on) {
      const fwd = new THREE.Vector3(-Math.sin(walk.yaw), 0, -Math.cos(walk.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const K = walk.keys, sp = 2.2 * UNIT * dt;
      const mv = new THREE.Vector3();
      if (K.has('arrowup') || K.has('z') || K.has('w')) mv.add(fwd);
      if (K.has('arrowdown') || K.has('s')) mv.sub(fwd);
      if (K.has('q') || K.has('a')) mv.sub(right);
      if (K.has('d')) mv.add(right);
      if (K.has('arrowleft')) walk.yaw += 1.6 * dt;
      if (K.has('arrowright')) walk.yaw -= 1.6 * dt;
      if (mv.lengthSq()) tryMove(mv.normalize().multiplyScalar(sp));
      walk.pos.lerp(walk.goal, .12);
      look.set(-Math.sin(walk.yaw) * Math.cos(walk.pitch), Math.sin(walk.pitch), -Math.cos(walk.yaw) * Math.cos(walk.pitch)).add(walk.pos);
      camera.position.copy(walk.pos); camera.lookAt(look);
      if (needle) needle.setAttribute('transform', `rotate(${-walk.yaw * 180 / Math.PI} 30 30)`);
      return;
    }
    if (!view.drag) { view.vel *= .93; view.yaw += view.vel + (reduce ? 0 : dt * .03); }
    const r = mobile ? fitR * 1.2 : fitR;
    camera.position.set(Math.sin(view.yaw) * r, 17 + mouse.y * -2, Math.cos(view.yaw) * r);
    camera.lookAt(target);
    if (needle) needle.setAttribute('transform', `rotate(${view.yaw * 180 / Math.PI} 30 30)`);
  };
}

/* =========================================================
   3. PROJET 03 — flythrough along the red ribbon
   ========================================================= */
function flightScene() {
  const section = document.getElementById('flight3d');
  if (!section) return;
  const host = section.querySelector('.flight__canvas');
  const st = createStage(host, { fov: 50, dprMax: 1.75 });
  const { scene, camera } = st;
  const NIGHT = 0x0c1322;
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, 50, 190);

  scene.add(new THREE.HemisphereLight(0x8fa6d9, 0x0c1322, .9));
  const sun = sunLight(scene, { color: 0xffc69a, intensity: 2.6, size: 80, map: 2048 });
  sun.position.set(-60, 45, 30);

  // terrain — village valley rising to the acropolis hill
  const H = (x, z) =>
    16 * Math.exp(-((x - 38) ** 2 + (z + 22) ** 2) / 700) +
    6 * Math.exp(-((x + 30) ** 2 + (z - 30) ** 2) / 900) +
    1.4 * Math.sin(x * .07) * Math.cos(z * .05) + .6 * Math.sin(x * .19 + z * .13);
  const seg = mobile ? 90 : 140;
  const tg = new THREE.PlaneGeometry(220, 220, seg, seg); tg.rotateX(-Math.PI / 2);
  const pos = tg.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: 0x1b2742, roughness: 1, flatShading: true }));
  terrain.receiveShadow = true; scene.add(terrain);
  const topo = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: 0x5b6fa3, wireframe: true, transparent: true, opacity: .16 }));
  topo.position.y = .02; scene.add(topo);

  // forest (instanced cones) on the hill
  const treeG = new THREE.ConeGeometry(.9, 3.2, 5); treeG.translate(0, 1.6, 0);
  const nT = mobile ? 260 : 520;
  const trees = new THREE.InstancedMesh(treeG, new THREE.MeshStandardMaterial({ color: 0x23402f, roughness: 1, flatShading: true }), nT);
  trees.castShadow = true;
  const dm = new THREE.Object3D(); let placed = 0, guard = 0;
  while (placed < nT && guard++ < 6000) {
    const x = (Math.random() - .3) * 150, z = (Math.random() - .6) * 150;
    if (x < 5 && z > -10 && z < 40) continue;              // keep the village clear
    dm.position.set(x, H(x, z) - .2, z); dm.scale.setScalar(.7 + Math.random() * .9); dm.rotation.y = Math.random() * 6;
    dm.updateMatrix(); trees.setMatrixAt(placed++, dm.matrix);
  }
  trees.count = placed; scene.add(trees);

  // white village (instanced boxes)
  const houseG = new THREE.BoxGeometry(1, 1, 1); houseG.translate(0, .5, 0);
  const nH = mobile ? 70 : 120;
  const houses = new THREE.InstancedMesh(houseG, new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: .9 }), nH);
  houses.castShadow = houses.receiveShadow = true;
  for (let i = 0; i < nH; i++) {
    const x = -40 + Math.random() * 44, z = -6 + Math.random() * 44;
    dm.position.set(x, H(x, z) - .3, z);
    dm.scale.set(2.5 + Math.random() * 4, 1.4 + Math.random() * 1.8, 2.5 + Math.random() * 4);
    dm.rotation.y = Math.round(Math.random()) * .08; dm.updateMatrix(); houses.setMatrixAt(i, dm.matrix);
  }
  scene.add(houses);

  // ribbon path: village (batha) → parcours → halte → belvédère on the hilltop
  const ctrl = [[-34, 30], [-22, 22], [-12, 26], [-2, 16], [6, 6], [10, -4], [18, -8], [24, -2], [30, -12], [36, -20], [40, -24]];
  const lift = [3.5, 4.5, 6, 6.5, 6, 5, 5.5, 5, 4.5, 3.5, 3.2];
  const curve = new THREE.CatmullRomCurve3(ctrl.map(([x, z], i) => new THREE.Vector3(x, H(x, z) + lift[i], z)), false, 'catmullrom', .5);
  const N = 420, W = 1.6, T = .28;
  const verts = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = curve.getPointAt(u), tan = curve.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(tan, up).normalize().multiplyScalar(W);
    const a = p.clone().add(side), b = p.clone().sub(side);
    verts.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y - T, b.z, a.x, a.y - T, a.z);
    if (i < N) {
      const o = i * 4, n = o + 4;
      // top, right, bottom, left
      idx.push(o, n, o + 1, o + 1, n, n + 1);
      idx.push(o + 1, n + 1, o + 2, o + 2, n + 1, n + 2);
      idx.push(o + 2, n + 2, o + 3, o + 3, n + 2, n + 3);
      idx.push(o + 3, n + 3, o, o, n + 3, n);
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  const ribbon = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: RED, roughness: .45, side: THREE.DoubleSide, emissive: 0x3a0306 }));
  ribbon.castShadow = true; scene.add(ribbon);
  const ribbonTris = idx.length;

  // pilotis
  const pilG = new THREE.CylinderGeometry(.12, .12, 1, 6); pilG.translate(0, -.5, 0);
  const pils = new THREE.InstancedMesh(pilG, new THREE.MeshStandardMaterial({ color: 0xd9d5cc }), 60);
  for (let i = 0; i < 60; i++) {
    const p = curve.getPointAt((i + .5) / 60); const g = H(p.x, p.z);
    dm.position.set(p.x, p.y - T, p.z); dm.scale.set(1, Math.max(.1, p.y - T - g), 1); dm.rotation.set(0, 0, 0);
    dm.updateMatrix(); pils.setMatrixAt(i, dm.matrix);
  }
  pils.castShadow = true; scene.add(pils);

  // red canopies (lathe "mushrooms") at the four anchors + the batha cluster
  const prof = [[0, 0], [.18, 0], [.2, 2.6], [.5, 3.2], [2.6, 3.6], [2.9, 3.75], [0, 3.85]].map(([x, y]) => new THREE.Vector2(x, y));
  const canG = new THREE.LatheGeometry(prof, 28);
  const canopies = [];
  const canopy = (x, z, s = 1) => {
    const m = new THREE.Mesh(canG, M.red); m.castShadow = true;
    m.position.set(x, H(x, z) - .1, z); m.scale.setScalar(s); scene.add(m); canopies.push(m); return m;
  };
  [[-36, 34, 1.1], [-31, 37, .8], [-38, 28, .9], [-28, 31, 1.2], [-33, 25, .7], [-25, 36, .9]].forEach(a => canopy(...a));
  [[-2, 22, 1.3], [16, -14, 1.2], [26, 4, 1]].forEach(a => canopy(...a));
  // belvédère ring on the hilltop
  const bel = new THREE.Mesh(new THREE.TorusGeometry(4.2, .45, 10, 64), M.red);
  bel.rotation.x = Math.PI / 2; bel.position.set(40, H(40, -24) + 3.2, -24); bel.castShadow = true; scene.add(bel);

  // camera path
  const over = new THREE.Vector3(-70, 48, 72), overLook = new THREE.Vector3(2, 4, 4);
  const camPos = new THREE.Vector3(), look = new THREE.Vector3();
  const steps = [...section.querySelectorAll('.flight__steps li')];
  const altEl = document.getElementById('flightAlt'), pctEl = document.getElementById('flightPct'), bar = document.getElementById('flightBar');
  let p = 0;
  st.update = () => {
    const pt = reduce ? .5 : pinProgress(section);
    p = lerp(p, pt, .08);
    // ribbon builds itself ahead of the camera
    const grow = clamp(p * 1.35 + .04);
    rg.setDrawRange(0, Math.floor(ribbonTris * grow / 6) * 6);
    pils.count = Math.floor(60 * grow);
    canopies.forEach((c, i) => c.scale.y = c.scale.x * smooth(.02 + i * .02, .12 + i * .02, p));
    bel.scale.setScalar(smooth(.85, .95, p) + .001);

    const b = smooth(0, .16, p), u = clamp((p - .1) / .88) * .96;
    const cp = curve.getPointAt(u), ahead = curve.getPointAt(Math.min(1, u + .045));
    const tan = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tan, up).normalize();
    const follow = cp.clone().add(new THREE.Vector3(0, 8, 0)).add(side.multiplyScalar(-5)).sub(tan.clone().multiplyScalar(10));
    follow.y = Math.max(follow.y, H(follow.x, follow.z) + 6);   // never dip into the hill
    // final reveal: pull back around the belvédère
    const end = smooth(.9, 1, p);
    const endPos = new THREE.Vector3(70, 46, -60);
    camPos.copy(over).lerp(follow, b).lerp(endPos, end);
    look.copy(overLook).lerp(ahead, b).lerp(bel.position, end);
    camera.position.copy(camPos);
    camera.lookAt(look);

    steps.forEach((s, i) => {
      const a = +s.dataset.at, nx = steps[i + 1] ? +steps[i + 1].dataset.at : 1.01;
      s.classList.toggle('on', p >= a && p < nx);
      s.classList.toggle('past', p >= nx);
    });
    altEl.textContent = '+' + cp.y.toFixed(1).padStart(5, '0');
    pctEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
    bar.style.transform = `scaleX(${p})`;
  };
}

/* =========================================================
   4. PROJET 04 — exploded axonometric of the hotel
   ========================================================= */
function explodeScene() {
  const section = document.getElementById('explode3d');
  if (!section) return;
  const host = section.querySelector('.explode__canvas');
  const labelsEl = section.querySelector('.explode__labels');
  const st = createStage(host, { fov: 30 });
  const { scene, camera } = st;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c7ab, 1.4));
  const sun = sunLight(scene, { intensity: 2.2, size: 22 });
  sun.position.set(-20, 40, 25);
  shadowFloor(scene, 160, .12);
  const grid = new THREE.GridHelper(60, 30, INK, INK); grid.material.transparent = true; grid.material.opacity = .08; scene.add(grid);

  const levels = [
    ['R-3', 'Spa — sauna & hammam', -9.6],
    ['R-2', 'Locaux techniques', -6.4],
    ['R-1', 'Niveau R-1', -3.2],
    ['RDC', 'Niveau d’accès', 0],
    ['R+1', 'Chambres', 3.2],
    ['R+2', 'Chambres — type suite', 6.4],
    ['R+3', 'Terrasse & coupole', 9.6],
  ];
  const W = 7, D = 9, Hh = 3.2, t = .22;
  const tower = new THREE.Group(); scene.add(tower);
  const floors = [];
  const slabMat = new THREE.MeshStandardMaterial({ color: CLAY, roughness: .9 });
  levels.forEach(([code], i) => {
    const g = new THREE.Group();
    const slab = box(W + .4, .3, D + .4, slabMat.clone(), { lineOpacity: .55 }); slab.position.y = .15; g.add(slab);
    const walls = new THREE.Group(); walls.position.y = .3; g.add(walls);
    const wall = (w, d, x, z) => { const m = box(w, Hh - .3, d, M.clay, { lineOpacity: .4 }); m.position.set(x, (Hh - .3) / 2, z); m.geometry.translate(0, 0, 0); walls.add(m); return m; };
    const back = wall(W, t, 0, -D / 2 + t / 2);
    const left = wall(t, D, -W / 2 + t / 2, 0);
    const right = wall(t, D, W / 2 - t / 2, 0);
    // façade: piers between windows (front is open in plan → windows read as gaps)
    const front = new THREE.Group(); walls.add(front);
    [-3.1, -1.05, 1.05, 3.1].forEach(x => { const m = box(.8, Hh - .3, t, M.clay, { lineOpacity: .4 }); m.position.set(x, (Hh - .3) / 2, D / 2 - t / 2); front.add(m); });
    // interior partitions + stair core (low, read as a plan cut)
    const inner = new THREE.Group(); g.add(inner); inner.position.y = .3;
    const part = (w, d, x, z, mat = M.clay) => { const m = box(w, 1.1, d, mat, { lineOpacity: .5 }); m.position.set(x, .55, z); inner.add(m); };
    part(t * .7, 4.2, -.8 + (i % 2) * 1.6, -2.1);
    part(3.2, t * .7, 1.8 - (i % 3), .6);
    part(t * .7, 2.6, 2.2, 2.7 - (i % 2) * 1.2);
    for (let s = 0; s < 8; s++) { const m = box(1.2, .14 + s * .13, .3, M.blue, { line: false }); m.position.set(-2.6, (.14 + s * .13) / 2, -3.6 + s * .32); inner.add(m); }
    // balcony with blue railing (upper levels)
    if (i >= 3 && i < 6) {
      g.add(at(box(W - 1, .15, 1.2), 0, .22, D / 2 + .6));
      g.add(at(box(W - 1, .9, .06, M.blue, { line: false }), 0, .75, D / 2 + 1.17));
    }
    if (i === 6) {
      g.add(at(solid(new THREE.SphereGeometry(1.6, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.clay, { lineOpacity: .25 }), -1.2, Hh, -1.5));
    }
    g.userData = { i, walls, inner, slab, base: i * Hh };
    tower.add(g); floors.push(g);
  });
  tower.position.y = 0;

  st.onResize = () => {
    const wide = st.w > 900;
    camera.setViewOffset(st.w, st.h, wide ? -st.w * .14 : 0, wide ? 0 : -st.h * .06, st.w, st.h);
  };
  st.onResize();

  // projected labels
  labelsEl.innerHTML = levels.map(([c, l]) => `<div class="xl"><b>${c}</b><span>${l}</span></div>`).join('');
  const labels = [...labelsEl.children];
  const v = new THREE.Vector3();
  const blueC = new THREE.Color(BLUE), clayC = new THREE.Color(CLAY);
  let p = 0;
  const view = { yaw: 0, vel: 0, drag: false };
  dragYaw(host, view);

  st.update = () => {
    const pt = reduce ? .6 : pinProgress(section);
    p = lerp(p, pt, .08);
    const ex = smooth(.08, .6, p);
    const active = Math.min(6, Math.floor(smooth(.55, .98, p) * 7));
    floors.forEach((f, i) => {
      f.position.y = f.userData.base + i * ex * 2.2;
      // outer walls drop to a plan cut as the levels separate
      f.userData.walls.scale.y = lerp(1, .32, ex);
      const on = p > .55 && i === active;
      f.userData.slab.material.color.lerp(on ? blueC : clayC, .15);
    });
    if (!view.drag) view.vel *= .93;
    view.yaw += view.vel;
    const ang = .75 + p * 1.1 + view.yaw;
    const r = (mobile ? 92 : 74) + ex * 12;
    const midY = (3.5 * Hh) + ex * 6.6;
    camera.position.set(Math.sin(ang) * r, midY + 34 + ex * 18, Math.cos(ang) * r);
    camera.lookAt(0, midY, 0);
    // labels: a tidy column right of the model, each at its level's height
    camera.updateMatrixWorld();
    v.set(0, midY, 0).project(camera);
    const colX = (v.x * .5 + .5) * st.w + Math.min(260, st.w * .17);
    labels.forEach((el, i) => {
      v.set(0, floors[i].position.y + .3, 0).project(camera);
      const y = (-v.y * .5 + .5) * st.h;
      el.style.transform = `translate(${colX}px, ${y}px)`;
      el.style.opacity = smooth(.15 + i * .03, .3 + i * .03, p);
      el.classList.toggle('on', p > .55 && i === active);
    });
  };
}

/* ---------- boot ---------- */
[heroScene, sunScene, flightScene, explodeScene].forEach(fn => {
  try { fn(); } catch (err) { console.error('[3d]', fn.name, err); }
});
window.__sb3dReady = true;
window.dispatchEvent(new Event('sb:3d'));

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), .05), time = clock.elapsedTime;
  for (const st of stages) {
    if (!st.visible || !st.update) continue;
    st.update(time, dt);
    st.renderer.render(st.scene, st.camera);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
