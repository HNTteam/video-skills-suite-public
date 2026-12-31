// "Nếu trọng lực tắt đúng 5 giây": phim thử 30 giây. Mỗi câu thoại một cảnh; vài câu cắt thêm giữa câu.
const { scenes, split, THREE, core, ACTIONS } = CEL;
const { mesh, geo, toon, flat, lerp, smooth, clamp, EASE, RNG, shade, textTex, tileTex } = core;
const { sin, cos, PI, abs, max, min } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RED = '#e8413a', BLUE = '#2f74d0', INOX = '#cfd8de', HAIR = '#4a2a1e';

// ---------- tư thế thêm ----------
ACTIONS.ngoi = (t, o = {}) => { const p = ACTIONS.idle(t, o); p.drop = o.drop ?? 0.36; p.legL = p.legR = 1.42; p.legLz = p.legRz = 0.12; p.kneeL = p.kneeR = 1.42; p.lean = o.lean ?? 0.1; p.armL = 0.75; p.elbowL = 0.85; p.armR = 0.85 + 0.12 * sin(t * 4); p.elbowR = 1.15; p.nod = o.nod ?? 0.12; return p; };
ACTIONS.bay = (t, o = {}) => { const p = ACTIONS.idle(t, o), q = o.phase || 0, w = o.w ?? 4.2; p.armLz = 1.5 + 0.55 * sin(t * w + q); p.armRz = 1.5 + 0.55 * sin(t * w * 1.13 + q + 1.4); p.armL = 0.35 * sin(t * w * 0.9 + q); p.armR = -0.35 * sin(t * w + q); p.elbowL = 0.35 + 0.3 * sin(t * w * 1.2); p.elbowR = 0.35 + 0.3 * cos(t * w * 1.1);
  p.legL = 0.55 * sin(t * w * 0.8 + q); p.legR = -0.55 * sin(t * w * 0.8 + q); p.legLz = p.legRz = 0.3; p.kneeL = 0.7 + 0.45 * sin(t * w * 0.8 + 1); p.kneeR = 0.7 - 0.45 * sin(t * w * 0.8 + 1); p.look = 0.25 * sin(t * 1.7 + q); return p; };
ACTIONS.bep = (t, o = {}) => { const p = ACTIONS.idle(0, o); p.armLz = 1.75; p.armRz = 1.35; p.armL = p.armR = 0; p.elbowL = p.elbowR = 0.25; p.legLz = 0.42; p.legRz = 0.34; p.kneeL = 0.15; p.kneeR = 0.1; p.look = o.look ?? 0.9; if (o.twitch) p.legL = 0.25 * max(0, sin(t * 11)) * smooth((1.2 - t) / 0.6); return p; };
ACTIONS.ngoibet = (t, o = {}) => { const p = ACTIONS.idle(t, o); p.drop = 0.72; p.legL = p.legR = 1.5; p.legLz = p.legRz = 0.32; p.kneeL = p.kneeR = 0.12; p.lean = -0.04; p.armL = p.armR = -0.35; p.armLz = p.armRz = 0.35; p.elbowL = p.elbowR = 0.1; p.look = o.look ?? 0; p.nod = o.nod ?? 0; return p; };
ACTIONS.duahoadon = (t, o = {}) => { const p = ACTIONS.idle(t, o); const k = smooth((t - (o.at ?? 0)) / 0.35); p.armR = lerp(0.1, 1.3, k); p.elbowR = lerp(0.2, 0.35, k); p.armLz = 0.85; p.elbowL = 1.75; p.armL = -0.2; p.lean = 0.06 * k; p.look = o.look ?? 0; p.nod = 0.1; return p; };

// ---------- nhân vật ----------
const BOY = { outfit: 'casual', cute: true, skin: '#ffd9b3', hair: HAIR, hairStyle: 'bald', top: RED, bottom: '#35467f', shoes: '#f6f6f4', scale: 0.98, headScale: 2.2 };
function boy(S, o = {}) {
  const a = S.human({ ...BOY, ...o }), J = a.rig.J; a.toc = []; const h = toon(HAIR), dk = toon('#b92f30');
  for (const [x, z, rz, rx, l, r] of [[0, 0.0, -0.1, -0.12, 0.125, 0.034], [-0.03, 0.01, 0.42, -0.05, 0.085, 0.026], [0.032, 0.005, -0.5, -0.1, 0.095, 0.026]]) { const g = new THREE.Group(); g.position.set(x, 0.112, z); g.rotation.set(rx, 0, rz); g.add(mesh(geo.cone(r, l, 12), h, { at: [0, l / 2, 0] })); J.head.add(g); a.toc.push(g); }
  J.spine.add(mesh(geo.torus(0.115, 0.042, 10, 22), dk, { at: [0, 0.475, -0.025], rot: [PI / 2 - 0.25, 0, 0], scale: [1.15, 0.85, 1] }));
  J.spine.add(mesh(geo.rbox(0.2, 0.12, 0.05, 0.03), dk, { at: [0, 0.11, 0.098] }));
  for (const s of [-1, 1]) J.spine.add(mesh(geo.capsule(0.009, 0.075, 4, 8), toon('#ffffff'), { at: [s * 0.045, 0.385, 0.137] }));
  return a;
}
function chuquan(S, o = {}) { // cô chủ quán đội nón lá
  const a = S.human({ outfit: 'casual', cute: true, skin: '#f2c49a', hair: '#1f1a17', hairStyle: 'long', top: '#7d4bb5', bottom: '#2b2b33', shoes: '#d8a24a', scale: 1.16, headScale: 1.85, coat: null, ...o }), J = a.rig.J;
  J.head.add(mesh(geo.cone(0.2, 0.12, 28), toon('#f0dda4'), { at: [0, 0.15, -0.015], rot: [-0.22, 0, 0], cast: false }));
  J.spine.add(mesh(geo.rbox(0.3, 0.46, 0.05, 0.025), toon('#fbf6ea'), { at: [0, 0.08, 0.105] }));
  return a;
}
// xoay cả người quanh bụng (Actor chỉ tự xoay quanh trục đứng)
const E0 = new THREE.Euler(), Q0 = new THREE.Quaternion();
function lon(a, c, rx, ry, rz, h = 0.62) { Q0.setFromEuler(E0.set(rx, ry, rz, 'YXZ')); a.root.quaternion.copy(Q0); a.root.position.copy(V(0, -h, 0).applyQuaternion(Q0)).add(c); }

// ---------- đồ vật ----------
const tex = (key, w, h, bg, fn) => textTex(key, (x, W, H) => { x.fillStyle = bg; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; fn(x, W, H); }, w, h);
const vit = (x, s, cx, cy, size, maxW, col) => { let f = size; do { x.font = `800 ${f}px CelHead`; f -= 3; } while (x.measureText(s).width > maxW && f > 12); x.fillStyle = col; x.fillText(s, cx, cy); };
function bang(w, h, text, bg, fg) { const m = toon({ color: '#ffffff', map: tex(`b|${text}|${bg}`, 768, Math.round(768 * h / w), bg, (x, W, H) => vit(x, text, W / 2, H * 0.54, H * 0.66, W * 0.9, fg)) }), e = toon(shade(bg, -0.12)); return mesh(geo.box(w, h, 0.1), [e, e, e, e, m, e]); }
function ghe(c) { const g = new THREE.Group(), m = toon(c); g.add(mesh(geo.rbox(0.36, 0.045, 0.36, 0.02), m, { at: [0, 0.32, 0] })); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(geo.cyl(0.024, 0.03, 0.33, 8), m, { at: [x * 0.155, 0.16, z * 0.155], rot: [-z * 0.13, 0, x * 0.13] })); g.add(mesh(geo.rbox(0.33, 0.03, 0.33, 0.012), m, { at: [0, 0.17, 0] })); return g; }
function ban() { const g = new THREE.Group(), m = toon(INOX), d = toon('#8fa0ab'); g.add(mesh(geo.rbox(0.98, 0.045, 0.64, 0.02), m, { at: [0, 0.5, 0] })); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(geo.cyl(0.022, 0.022, 0.5, 8), d, { at: [x * 0.4, 0.25, z * 0.24] })); return g; }
const BOWL = new THREE.LatheGeometry([[0.0, 0], [0.085, 0], [0.09, 0.022], [0.15, 0.06], [0.2, 0.125], [0.222, 0.175], [0.206, 0.175], [0.18, 0.12], [0.0, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
function sợi(seed, len = 0.34, r = 0.0085) { const R = RNG('soi', seed), p = []; for (let i = 0; i < 7; i++) p.push(V(R.r(-0.05, 0.05), (i / 6 - 0.5) * len, R.r(-0.05, 0.05))); return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 28, r, 7), toon({ color: '#fff3d6', thick: 0.0035 })); }
function to(o = {}) { // tô phở: nước dùng, bánh phở, thịt bò, hành
  const g = new THREE.Group(); g.add(mesh(BOWL, toon({ color: '#ffffff', side: THREE.DoubleSide })));
  g.add(mesh(geo.torus(0.186, 0.009, 8, 36), toon({ color: '#2f63c4', outline: false }), { at: [0, 0.112, 0], rot: [PI / 2, 0, 0] }));
  const n = new THREE.Group(); g.add(n); g.userData.nuoc = n;
  n.add(mesh(geo.cyl(0.2, 0.19, 0.012, 32), toon({ color: '#d58b36', outline: false }), { at: [0, 0.15, 0] }));
  const R = RNG('to', 1); for (let i = 0; i < 7; i++) { const a = R.r(0, 6.28), d = R.r(0.02, 0.1); n.add(mesh(geo.torus(R.r(0.035, 0.07), 0.0095, 7, 20), toon({ color: '#fff3d6', thick: 0.003 }), { at: [cos(a) * d, 0.158, sin(a) * d], rot: [PI / 2 + R.r(-0.25, 0.25), R.r(-0.2, 0.2), 0] })); }
  for (const [x, z, r] of [[-0.08, 0.06, 0.3], [0.05, 0.09, -0.4], [0.09, -0.04, 1.1]]) n.add(mesh(geo.rbox(0.11, 0.012, 0.07, 0.005), toon({ color: '#a8523f', thick: 0.003 }), { at: [x, 0.172, z], rot: [0.12, r, 0.1] }));
  for (let i = 0; i < 14; i++) { const a = R.r(0, 6.28), d = R.r(0, 0.15); n.add(mesh(geo.torus(0.011, 0.0045, 5, 10), toon({ color: i % 3 ? '#4fae3d' : '#8fd65f', outline: false }), { at: [cos(a) * d, 0.18, sin(a) * d], rot: [PI / 2, 0, 0], cast: false })); }
  if (o.dua) for (const s of [0, 1]) g.add(mesh(geo.cyl(0.006, 0.009, 0.42, 7), toon('#b5743a'), { at: [0.11 + s * 0.03, 0.27, -0.06], rot: [0.25, 0, -0.62 - s * 0.05] }));
  return g;
}
function khoi(S, at, n = 6, h = 0.7) { const g = new THREE.Group(), sd = []; for (let i = 0; i < n; i++) { g.add(mesh(geo.sphere(1, 10, 8), flat('#ffffff', { opacity: 0.34, depthWrite: false }), { cast: false, receive: false })); sd.push(i / n); } g.position.set(...at); S.scene.add(g); S.every((t) => g.children.forEach((p, i) => { const k = (t * 0.45 + sd[i]) % 1; p.position.set(sin(k * 5 + i) * 0.06, k * h, cos(k * 4 + i * 2) * 0.04); p.scale.setScalar(max(0.001, 0.03 + k * 0.07)); p.material.opacity = 0.34 * sin(PI * k); })); return g; }
function xe(c) { // xe máy, đầu xe hướng +x
  const g = new THREE.Group(), b = toon(c), k = toon('#26262b'), m = toon('#b9c2c9'); g.userData.banh = [];
  for (const x of [-0.58, 0.6]) { const w = new THREE.Group(); w.position.set(x, 0.27, 0); w.add(mesh(geo.torus(0.21, 0.062, 10, 24), k)); w.add(mesh(geo.cyl(0.13, 0.13, 0.05, 16), m, { rot: [PI / 2, 0, 0] })); w.add(mesh(geo.box(0.3, 0.03, 0.03), m)); w.add(mesh(geo.box(0.03, 0.3, 0.03), m)); g.add(w); g.userData.banh.push(w); }
  g.add(mesh(geo.rbox(0.72, 0.2, 0.24, 0.08), b, { at: [-0.42, 0.55, 0], rot: [0, 0, -0.1] })); g.add(mesh(geo.rbox(0.62, 0.1, 0.24, 0.05), k, { at: [-0.36, 0.7, 0], rot: [0, 0, -0.06] }));
  g.add(mesh(geo.rbox(0.5, 0.12, 0.2, 0.05), b, { at: [0.02, 0.36, 0] })); g.add(mesh(geo.rbox(0.26, 0.2, 0.2, 0.05), m, { at: [-0.12, 0.28, 0] }));
  g.add(mesh(geo.rbox(0.09, 0.56, 0.36, 0.05), b, { at: [0.36, 0.58, 0], rot: [0, 0, 0.3] })); g.add(mesh(geo.cyl(0.03, 0.03, 0.62, 10), m, { at: [0.5, 0.52, 0], rot: [0, 0, 0.32] }));
  g.add(mesh(geo.rbox(0.2, 0.18, 0.24, 0.07), b, { at: [0.32, 0.92, 0] })); g.add(mesh(geo.sphere(0.07, 14, 10), flat('#fff4c2'), { at: [0.42, 0.93, 0], scale: [0.5, 1, 1] }));
  g.add(mesh(geo.cyl(0.018, 0.018, 0.62, 8), k, { at: [0.26, 0.99, 0], rot: [PI / 2, 0, 0] })); for (const s of [-1, 1]) { g.add(mesh(geo.cyl(0.03, 0.03, 0.12, 8), k, { at: [0.26, 0.99, s * 0.3], rot: [PI / 2, 0, 0] })); g.add(mesh(geo.rbox(0.015, 0.08, 0.11, 0.01), m, { at: [0.25, 1.14, s * 0.24] })); g.add(mesh(geo.cyl(0.008, 0.008, 0.15, 6), k, { at: [0.26, 1.06, s * 0.24] })); }
  g.add(mesh(geo.cyl(0.045, 0.035, 0.5, 10), m, { at: [-0.45, 0.3, 0.17], rot: [0, 0, PI / 2 - 0.08] })); g.add(mesh(geo.rbox(0.05, 0.08, 0.16, 0.02), toon('#e23b2e'), { at: [-0.8, 0.6, 0] })); return g;
}
function xepho() { // xe phở: tủ kính, nồi nước dùng, mái che, bảng hiệu
  const g = new THREE.Group(), w = toon('#d9453a'), m = toon(INOX), y = toon('#f4c63d');
  g.add(mesh(geo.rbox(1.7, 0.72, 0.75, 0.04), w, { at: [0, 0.58, 0] })); g.add(mesh(geo.rbox(1.78, 0.06, 0.83, 0.02), m, { at: [0, 0.96, 0] })); g.add(mesh(geo.box(1.4, 0.4, 0.02), toon('#f7ead0'), { at: [0, 0.58, 0.385] })); { const s = bang(1.3, 0.34, 'PHỞ BÒ', '#f7ead0', '#c4302b'); s.position.set(0, 0.58, 0.36); g.add(s); }
  for (const x of [-0.62, 0.62]) { const q = mesh(geo.torus(0.2, 0.045, 8, 22), toon('#2a2a2e'), { at: [x, 0.24, 0.36] }); g.add(q); g.add(mesh(geo.cyl(0.05, 0.05, 0.8, 8), m, { at: [x, 0.24, 0], rot: [PI / 2, 0, 0] })); }
  g.add(mesh(geo.cyl(0.24, 0.24, 0.4, 22), m, { at: [0.5, 1.18, 0] })); g.add(mesh(geo.cyl(0.25, 0.25, 0.03, 22), toon('#a9b5bd'), { at: [0.5, 1.39, 0] }));
  g.add(mesh(geo.box(0.85, 0.5, 0.55), toon({ color: '#cfeaf2', opacity: 0.45, outline: true }), { at: [-0.35, 1.25, 0], cast: false })); for (const x of [-0.6, -0.35, -0.1]) g.add(mesh(geo.capsule(0.055, 0.14, 5, 10), toon('#b5533d'), { at: [x, 1.22, 0] }));
  for (const x of [-0.8, 0.8]) g.add(mesh(geo.cyl(0.02, 0.02, 1.15, 8), m, { at: [x, 1.5, -0.3] })); for (let i = 0; i < 8; i++) g.add(mesh(geo.box(0.24, 0.045, 1.05), i % 2 ? w : y, { at: [-0.84 + i * 0.24, 2.05, 0.1], rot: [0.16, 0, 0] })); return g;
}
function nha(S, i, x, o) { // nhà ống
  const g = new THREE.Group(), { w = 3.1, h = 5.6, c, sign, sc = '#c4302b', sf = '#fff6df', awn } = o, W = toon(c), T = toon(shade(c, 0.12)), K = toon('#5f7f93'), F = toon('#fbf7ee');
  g.add(mesh(geo.box(w, h, 3), W, { at: [0, h / 2, -1.5] })); g.add(mesh(geo.box(w + 0.12, 0.2, 3.1), T, { at: [0, h, -1.48] }));
  g.add(mesh(geo.box(w * 0.82, 2.05, 0.08), toon(o.cua || '#9aa7ad'), { at: [0, 1.05, 0.02] })); for (let k = 0; k < 6; k++) g.add(mesh(geo.box(w * 0.82, 0.025, 0.03), toon({ color: '#74838a', outline: false }), { at: [0, 0.3 + k * 0.32, 0.07], cast: false }));
  const s = bang(w * 0.92, 0.56, sign, sc, sf); s.position.set(0, 2.55, 0.1); g.add(s);
  if (awn) for (let k = 0; k < 9; k++) g.add(mesh(geo.box(w / 9, 0.04, 1.0), toon(k % 2 ? awn : '#fdf6e8'), { at: [-w / 2 + (k + 0.5) * w / 9, 2.12, 0.5], rot: [0.3, 0, 0] }));
  for (let y = 3.7; y < h - 0.6; y += 1.75) { for (const q of [-1, 1]) { g.add(mesh(geo.box(0.86, 1.1, 0.06), F, { at: [q * w * 0.23, y, 0.02] })); g.add(mesh(geo.box(0.7, 0.94, 0.06), K, { at: [q * w * 0.23, y, 0.045], cast: false })); g.add(mesh(geo.box(0.04, 0.94, 0.04), F, { at: [q * w * 0.23, y, 0.09], cast: false })); }
    if (o.bc) { g.add(mesh(geo.box(w * 0.94, 0.1, 0.6), T, { at: [0, y - 0.68, 0.3] })); g.add(mesh(geo.box(w * 0.94, 0.05, 0.05), F, { at: [0, y - 0.2, 0.56] })); for (let k = 0; k < 9; k++) g.add(mesh(geo.box(0.03, 0.44, 0.03), F, { at: [-w * 0.44 + k * w * 0.11, y - 0.42, 0.56], cast: false })); } }
  if (o.bon) { const b = mesh(geo.capsule(0.36, 0.7, 6, 16), toon('#dfe6ea'), { at: [w * 0.15, h + 0.75, -0.9], rot: [0, 0, PI / 2] }); g.add(b); for (const q of [-0.3, 0.3]) g.add(mesh(geo.box(0.06, 0.5, 0.5), toon('#8a979e'), { at: [w * 0.15 + q, h + 0.3, -0.9] })); }
  g.position.set(x, 0, -4.4); S.scene.add(g); return g;
}
function cot(S, x) { const g = new THREE.Group(), m = toon('#a7a49c'); g.add(mesh(geo.cyl(0.1, 0.14, 6.4, 12), m, { at: [0, 3.2, 0] })); g.add(mesh(geo.box(1.3, 0.1, 0.1), m, { at: [0, 5.5, 0] })); g.add(mesh(geo.rbox(0.34, 0.46, 0.26, 0.03), toon('#7d8a90'), { at: [0, 3.9, 0.2] })); g.position.set(x, 0, -3.0); S.scene.add(g); return g; }

// ---------- cả con phố ----------
function pho(S, o = {}) {
  S.sky({ palette: 'day', top: '#4f9fe0', bottom: '#ffe9c4', sun: '#fff0d0', sunI: 2.5, ambI: 2.0, sunDir: [-0.45, 0.85, 1.0], shadowSize: o.sh ?? 8, focus: [0, 0, -0.5], fog: [26, 90], fogColor: '#ffe9c4', ...o.sky });
  S.ground('tarmac', { tint: '#8f939c', y: -0.14 }); S.clouds({ count: 9 });
  const pv = mesh(geo.box(60, 0.14, 8.2), [toon('#c9b8a4'), toon('#c9b8a4'), toon({ color: '#ffffff', map: tileTex('via', '#e9c9a4', '#dcb48c', { n: 8, repeat: [14, 1.9] }), outline: false }), toon('#c9b8a4'), toon('#d8d2c6'), toon('#c9b8a4')], { at: [0, -0.07, -1.0], cast: false }); S.scene.add(pv);
  [[-9.9, { c: '#e8b45c', sign: 'SỬA XE', sc: '#2d5fa8', h: 6.4, bc: 1 }], [-6.6, { c: '#8cc4b4', sign: 'TẠP HOÁ', sc: '#d9453a', h: 5, awn: '#2f9e8f', bon: 1 }], [-3.3, { c: '#f0d9a8', sign: 'PHỞ GIA TRUYỀN', sc: '#c4302b', sf: '#ffe27a', h: 6.8, awn: '#d9453a', bc: 1, cua: '#7a4a2c' }], [0, { c: '#f3a58c', sign: 'CÀ PHÊ', sc: '#5a3a28', h: 5.2, awn: '#8a5a34', bon: 1, cua: '#6b4630' }], [3.3, { c: '#9cc7e8', sign: 'HỚT TÓC', sc: '#2b4a86', h: 6.9, bc: 1 }], [6.6, { c: '#f2c94f', sign: 'BÁNH MÌ', sc: '#e07b2c', h: 5.4, awn: '#e07b2c' }], [9.9, { c: '#c9a6d8', sign: 'PHOTO COPY', sc: '#3c7a4a', h: 6.3, bc: 1, bon: 1 }]].forEach(([x, q], i) => nha(S, i, x, q));
  cot(S, -5.0); cot(S, 5.0); cot(S, 15); cot(S, -15);
  for (let k = 0; k < 6; k++) { const y = 5.55 - (k % 3) * 0.28, z = -3 + (k - 2.5) * 0.1, sag = 0.4 + (k * 7 % 5) * 0.13; for (const x0 of [-15, -5, 5]) { const c = new THREE.QuadraticBezierCurve3(V(x0, y, z), V(x0 + 5, y - sag * 2, z), V(x0 + 10, y, z)); S.scene.add(mesh(new THREE.TubeGeometry(c, 20, 0.014, 5), toon({ color: '#2a2a2e', outline: false }), { cast: false })); } }
  for (const [x, z, s] of [[-7.9, -2.4, 1.0], [8.3, -2.3, 1.1], [13, -2.4, 1.2]]) { const t = S.tree('round', { scale: s, seed: x }); t.position.set(x, 0, z); S.scene.add(t); }
  const P = {}; const put = (k, ob, at, ry = 0) => { ob.position.set(...at); ob.rotation.y = ry; S.scene.add(ob); P[k] = { ob, at: V(...at), ry }; return ob; };
  put('ban', ban(), [0, 0, 0.42]); put('ghe', ghe(RED), [0, 0, -0.42]); put('ghe2', ghe(BLUE), [0.95, 0, 0.5], 0.4); put('ghe3', ghe(RED), [-0.95, 0, 0.62], 0.2);
  put('ban2', ban(), [2.5, 0, -0.5], 0.12); put('ghe4', ghe(BLUE), [2.2, 0, 0.25], 0.3); put('ghe5', ghe(RED), [3.3, 0, -0.35], 0.7); put('to2', to(), [2.6, 0.525, -0.5]);
  put('xepho', xepho(), [-2.7, 0, -1.7], 0.12); put('xe1', xe('#2f74d0'), [4.6, 0, -0.9], -0.5); put('xe2', xe('#e8413a'), [6.1, 0, -1.2], -0.42); put('xe3', xe('#3aa06a'), [-5.4, 0, -0.6], 0.35);
  put('to', to({ dua: true }), [0, 0.525, 0.4]); return P;
}
// cho một vật bay: d = lúc bắt đầu (giây), h = độ cao, r = tốc độ xoay, dx/dz = trôi
function bay(S, p, { d = 0, h = 1.5, r = [0.4, 0.3, 0.3], dx = 0, dz = 0, s = 0, up = 1.6 }) { const c = V(0, 0.3, 0), q = new THREE.Quaternion(), e = new THREE.Euler(); S.every((t) => { const u = max(0, t - d), k = EASE.out(u / up) * h + 0.06 * sin(u * 1.7 + s) * min(1, u); e.set(r[0] * u, p.ry + r[1] * u, r[2] * u); q.setFromEuler(e); p.ob.quaternion.copy(q); p.ob.position.copy(c).multiplyScalar(-1).applyQuaternion(q).add(c).add(p.at); p.ob.position.y += k; p.ob.position.x += dx * u; p.ob.position.z += dz * u; }); }
function giot(S, n, at, spread, d = 0, seed = 0) { const R = RNG('giot', seed), L = []; for (let i = 0; i < n; i++) { const m = mesh(geo.sphere(1, 14, 10), toon({ color: '#dd9238', thick: 0.004 }), { scale: R.r(0.016, 0.045) }); S.scene.add(m); L.push([m, R.r(-1, 1) * spread, R.r(0.2, 1.1), R.r(-1, 1) * spread * 0.6, R.r(0, 6), m.scale.x]); } S.every((t) => { const u = max(0, t - d); for (const [m, x, y, z, q, sc] of L) { const k = EASE.out(u / 1.7); m.position.set(at[0] + x * k, at[1] + y * k * 0.8 + 0.03 * sin(u * 2 + q), at[2] + z * k); const w = 0.18 * sin(u * 7 + q); m.scale.set(sc * (1 + w), sc * (1 - w), sc); m.visible = u > 0.02; } }); }
const so = (S, n) => S.callout(n, { at: 0.02, until: min(S.dur, 1.25), pos: 'upper', x: S.wide ? 0.11 : 0.5, y: S.wide ? 0.2 : 0.17, size: 0.17, color: '#ffd93b' });
const FV = (S, f) => (S.wide ? f : f * 1.42);

scenes.mo = (S) => { // yên bình: ăn phở
  const P = pho(S), b = boy(S, { at: [0, 0, -0.42], mood: 'happy' }); b.act('ngoi'); khoi(S, [0, 0.72, 0.4]);
  const d = S.dog({ plan: 'puppy', coat: 'golden', at: [1.55, 0, 0.75], face: -35, scale: 1.5 }); d.act('sit', { wag: 1 });
  const j = S.dur - 0.55; S.every((t) => { if (t > j) { const u = t - j; P.to.ob.position.y = 0.525 + 0.09 * EASE.in(u / 0.55) + 0.012 * abs(sin(u * 30)); P.to.ob.rotation.z = 0.05 * sin(u * 26); } });
  S.cam.move({ from: { pos: [3.2, 2.3, 6.6], look: [0.1, 1.15, -0.6], fov: FV(S, 42) }, to: { pos: [0.85, 1.3, 3.3], look: [0.12, 0.74, 0], fov: FV(S, 38) }, ease: 'inOut' });
  S.callout('5 GIÂY', { at: 'năm', until: S.dur, x: S.wide ? 0.77 : 0.5, y: S.wide ? 0.24 : 0.2, color: '#ffd93b' });
};
scenes.g1 = (S) => { // tô phở bay lên
  const P = pho(S), b = boy(S, { at: [0, 0, -0.42], mood: [[0, 'happy'], [S.at('Tô'), 'surprised']] }); b.act('ngoi', { nod: -0.05 }); const t0 = 0.05;
  const T = P.to.ob, nd = [0, 1, 2, 3, 4, 5].map((i) => { const m = sợi(i, 0.3 + i * 0.03); S.scene.add(m); return m; });
  S.every((t) => { const u = max(0, t - t0), y = 0.58 + 0.62 * EASE.inOut(u / 2.6) + 0.015 * sin(u * 3); const bx = 0.52 * smooth(u / 1.5); T.position.set(bx + 0.03 * sin(u), y, 0.46); T.rotation.set(0.22 * sin(u * 1.1), u * 0.5, 0.2 * sin(u * 1.4)); T.userData.nuoc.position.y = 0.07 * smooth((u - 0.5) / 1.4); b.rig.J.head.rotation.set(lerp(0.12, -0.2, smooth((u - 0.4) / 1.6)), 0.55 * smooth((u - 0.3) / 1), 0);
    nd.forEach((m, i) => { const k = smooth((u - 0.45 - i * 0.12) / 1.3), a = i * 1.05 + u * 0.35; m.visible = k > 0.01; m.position.set(bx + cos(a) * 0.19 * k, y + 0.2 + k * (0.13 + i * 0.035), 0.46 + sin(a) * 0.15 * k); m.rotation.set(1.2 * sin(u * 1.2 + i), a, 1.1 * cos(u + i)); m.scale.setScalar(max(0.01, k)); }); });
  giot(S, 16, [0.52, 0.95, 0.46], 0.42, 0.7, 1); so(S, '1');
  S.cam.move({ from: { pos: [0.5, 0.95, 3.0], look: [0.14, 0.7, 0.1], fov: FV(S, 36) }, to: { pos: [0.05, 1.0, 2.75], look: [0.24, 0.93, 0.1], fov: FV(S, 36) } });
};
scenes.g2 = (S) => { // đến lượt bạn
  const P = pho(S), b = boy(S, { mood: 'surprised' }); b.act('ngoi').act('bay', {}, 0.12);
  bay(S, P.ghe, { d: 0.25, h: 1.05, r: [0.9, 0.5, -0.7], dx: -0.12 }); bay(S, P.ban, { d: 0.15, h: 0.55, r: [0.12, 0.25, 0.3], dx: 0.42, dz: -0.2 }); bay(S, P.to, { d: -1, h: 1.35, r: [0.3, 0.5, 0.35], dx: 0.3 }); bay(S, P.ghe2, { d: 0.5, h: 0.9, r: [0.6, 0.4, 0.8], dx: 0.15 }); bay(S, P.ghe3, { d: 0.6, h: 1.2, r: [-0.6, 0.4, 0.6], dx: -0.15 });
  S.every((t) => { const u = max(0, t - 0.1), k = EASE.inOut(u / 2.4); lon(b, V(lerp(0, -0.35, k), lerp(0.66, 1.8, k), lerp(-0.42, 0.35, k)), 0.3 * sin(u * 0.9), 0.3 * k, 2.35 * EASE.inOut(u / 2.9)); });
  giot(S, 12, [0.4, 1.3, 0.4], 0.8, -1.4, 2); so(S, '2');
  S.cam.move({ from: { pos: [0.6, 0.62, 3.5], look: [0, 0.95, 0], fov: FV(S, 40) }, to: { pos: [-0.5, 0.7, 4.1], look: [0.05, 1.4, 0], fov: FV(S, 42) } });
};
function dan(S, y0, y1) { // người đi đường bay lơ lửng
  [[-1.6, 0.6, { outfit: 'suit', hair: 'black', cute: true, scale: 1.12, headScale: 1.75 }, 1.1, 0], [3.0, 0.9, { outfit: 'tee', top: '#36a39a', hair: 'black', hairStyle: 'ponytail', cute: true, scale: 1.05, headScale: 1.8 }, -0.9, 2], [-4.0, 0.3, { outfit: 'worker', cute: true, scale: 1.12, headScale: 1.75 }, 0.8, 4]].forEach(([x, z, o, w, q], i) => { const a = S.human({ ...o, mood: 'surprised' }); a.act('bay', { phase: q, w: 3.6 }); S.every((t) => { const k = EASE.out(t / 2.6); lon(a, V(x + 0.12 * t * (i % 2 ? 1 : -1), lerp(y0, y1 + i * 0.35, k), z), 0.4 * sin(t * 0.8 + q), 0.4 * w, w * (0.4 + 0.75 * t), 0.75); }); });
  const c = chuquan(S, { mood: 'surprised' }); c.act('bay', { phase: 1, w: 3.4 }); S.every((t) => lon(c, V(-2.9 - 0.05 * t, lerp(y0, y1 + 0.55, EASE.out(t / 2.6)), 0.1), -0.3, 0.3, 0.5 + 0.35 * t, 0.8));
}
scenes.g3 = (S) => { // cả con phố
  const P = pho(S, { sh: 11 }), b = boy(S, { mood: 'surprised' }); b.act('bay');
  const R = RNG('g3'); for (const k in P) if (k !== 'to') bay(S, P[k], { d: -0.5 + R.r(0, 0.35), h: k === 'xepho' ? 1.7 : R.r(1.5, 3.3), r: k === 'xepho' ? [0.12, 0.1, 0.2] : [R.r(-0.7, 0.7), R.r(-0.5, 0.5), R.r(-0.7, 0.7)], dx: R.r(-0.15, 0.15), up: 2.4, s: R.r(0, 6) });
  bay(S, P.to, { d: -2, h: 3.1, r: [0.3, 0.6, 0.3], dx: 0.3 }); S.every((t) => lon(b, V(0.15, lerp(1.4, 2.7, EASE.out(t / 2.6)), 0.4), 0.3, 0.3, -2.2 - 0.8 * t)); dan(S, 0.8, 2.0);
  const d = S.dog({ plan: 'puppy', coat: 'golden', scale: 1.5 }); d.act('sit', { wag: 1 }); S.every((t) => lon(d, V(1.6, lerp(0.6, 2.1, EASE.out(t / 2.6)), 0.9), 0.1, -0.5, 0.25 * t, 0.3));
  giot(S, 14, [0.6, 2.4, 0.5], 1.4, -1.5, 3); so(S, '3');
  S.cam.move({ from: { pos: [1.2, 1.1, 6.2], look: [0, 1.7, -0.5], fov: FV(S, 50) }, to: { pos: [-1.1, 2.3, 8.3], look: [0, 2.25, -0.6], fov: FV(S, 48) }, ease: 'out' });
};
scenes.g4 = (S) => { // con chó bình thản
  const P = pho(S, { sh: 11 }); const R = RNG('g4'); for (const k of ['ban', 'ghe', 'ghe3']) { P[k].ob.visible = false; } for (const k in P) bay(S, P[k], { d: -4 + R.r(0, 0.4), h: R.r(1.6, 3.2), r: [R.r(-0.35, 0.35), R.r(-0.3, 0.3), R.r(-0.35, 0.35)], dx: R.r(-0.08, 0.08), up: 2.4, s: R.r(0, 6) });
  const b = boy(S, { mood: 'surprised' }); b.act('bay', { w: 6 }); S.every((t) => lon(b, V(lerp(-2.3, 2.5, t / S.dur), 2.35 + 0.1 * sin(t * 2), -1.0), 0.3, 0.2, -3.2 * t));
  const d = S.dog({ plan: 'puppy', coat: 'golden', scale: 2.0, gear: { collar: '#e8413a' } }); d.act('sit', { wag: 1.2, look: 0 }); S.every((t) => { lon(d, V(0, 2.2 + 0.05 * sin(t * 1.8), 1.1), 0.08 * sin(t * 1.3), -0.18 + 0.36 * sin(t * 0.7), 0.16 * sin(t * 0.9), 0.4); });
  so(S, '4'); S.cam.push({ look: [0, 2.2, 0.9], dir: [0.12, 0.05, 1], from: 3.6, to: 2.45, fov: FV(S, 40), ease: 'inOut' });
};
scenes.g5 = (S) => { // lơ lửng ngược đầu, đang thích
  const P = pho(S, { sh: 11 }); const R = RNG('g5'); P.ban.ob.visible = P.ghe.ob.visible = false; for (const k in P) bay(S, P[k], { d: -6 + R.r(0, 0.4), h: R.r(1.9, 3.4), r: [R.r(-0.25, 0.25), R.r(-0.2, 0.2), R.r(-0.25, 0.25)], up: 2.4, s: R.r(0, 6) });
  const b = boy(S, { mood: [[0, 'happy']] }); b.act('bay', { w: 2.2 }); S.every((t) => lon(b, V(0.32, 2.5 + 0.05 * sin(t * 2), 0.9), 0.0, -0.1, 1.32 + 0.1 * sin(t * 1.5)));
  so(S, '5'); S.cam.push({ look: [-0.05, 2.36, 0.9], dir: [0.06, 0.02, 1], from: 3.1, to: 2.5, fov: FV(S, 42) });
};
split('g5', 'Trọng', 1, 'roi');
scenes.roi = (S) => { // trọng lực bật lại
  const P = pho(S, { sh: 11 }), tr = S.at('lại') + 0.12, g = 13, R = RNG('roi'); const fall = (y, t, d = 0) => max(0, y - 0.5 * g * max(0, t - tr - d) ** 2);
  for (const k in P) { const p = P[k], h = R.r(1.9, 3.3), r = [R.r(-0.5, 0.5), R.r(-0.4, 0.4), R.r(-0.5, 0.5)], dl = R.r(0, 0.12), q = new THREE.Quaternion(), e = new THREE.Euler(); S.every((t) => { const y = fall(h, t, dl), u = min(t, tr + dl + Math.sqrt(2 * h / g)); e.set(r[0] * (1 + u), p.ry + r[1] * u, r[2] * (1 + u) + (y === 0 ? (k.startsWith('xe') ? 0.25 : 0.1) : 0)); q.setFromEuler(e); p.ob.quaternion.copy(q); p.ob.position.set(p.at.x, p.at.y * 0 + y, p.at.z); }); }
  const b = boy(S, { mood: 'surprised' }); b.act('bay', { w: 7 }); S.every((t) => { const y = fall(2.35, t); lon(b, V(0, 0.35 + y, 0.7), 0.1, 0.2, PI * (1 - 0.45 * smooth((t - tr) / 0.6)) + 0.1 * sin(t * 6)); });
  const hit = tr + Math.sqrt(2 * 2.35 / g); bui(S, hit, [0, 0.05, 0.7], 26, 2.3); bui(S, hit + 0.03, [3.2, 0.05, 0], 14, 1.4); bui(S, hit + 0.02, [-2.8, 0.05, -1], 14, 1.5);
  S.cam.fn((t) => { const k = EASE.in((t - tr) / 0.6), s = t > hit ? 0.13 * Math.exp(-(t - hit) * 5) : 0; return { pos: V(0.4 + s * sin(t * 91), lerp(2.1, 0.75, k) + s * cos(t * 77), 5.4), look: V(s * cos(t * 83), lerp(2.35, 0.75, k), 0), fov: FV(S, 44) }; });
  S.callout('BỤP!', { at: hit, until: S.dur, y: S.wide ? 0.2 : 0.22, color: '#ff6a4d', size: 0.17 });
};
function bui(S, t0, at, n, r) { const R = RNG('bui', at[0], t0), L = []; for (let i = 0; i < n; i++) { const m = mesh(geo.sphere(1, 12, 9), toon({ color: '#ead8be', thick: 0.004 }), { cast: false }); S.scene.add(m); L.push([m, (i / n) * 6.283 + R.r(-0.2, 0.2), R.r(0.45, 1.15), R.r(0.06, 0.17)]); } S.every((t) => { const u = t - t0; for (const [m, a, k, s] of L) { m.visible = u > 0 && u < 1.1; const e = EASE.out(u / 0.9); m.position.set(at[0] + cos(a) * r * k * e, at[1] + 0.35 * e * k, at[2] + sin(a) * r * 0.55 * k * e); m.scale.setScalar(max(0.001, s * (0.4 + e) * (1 - smooth((u - 0.45) / 0.65)))); } }); }
function bepdep(S, P, b0 = true) { // mọi thứ nằm bẹp
  const L = { ban: [0.3, 0.32, 0.5, 0, 0.3, PI / 2 * 0.98], ghe: [-0.9, 0.18, -0.5, PI / 2, 0.4, 0], ghe2: [1.3, 0.345, 1.3, PI, 0.3, 0], ghe3: [-1.7, 0.18, 1.0, -PI / 2, 0.9, 0], ban2: [2.7, 0.55, -0.6, PI, 0.4, 0.05], ghe4: [2.0, 0.18, 0.9, PI / 2, 1.2, 0], ghe5: [3.6, 0.35, 0.4, PI, 0, 0.1], to2: [2.9, 0.22, 0.5, PI, 0, 0.1], xe1: [4.7, 0.2, 0.1, PI / 2 * 0.93, -0.5, 0], xe2: [6.2, 0.2, -0.8, -PI / 2 * 0.93, 0.1, 0], xe3: [-5.2, 0.2, 0.2, PI / 2 * 0.93, 0.3, 0], xepho: [-2.8, 0.42, -1.7, 0, 0.15, 0.32] };
  for (const k in L) { const [x, y, z, rx, ry, rz] = L[k]; P[k].ob.position.set(x, y, z); P[k].ob.rotation.set(rx, ry, rz, 'YXZ'); } P.to.ob.visible = false;
}
scenes.ro = (S) => { // bạn nằm bẹp
  const P = pho(S); bepdep(S, P); const b = boy(S, { mood: 'sad' }); b.act('bep', { twitch: 1, look: 0.0 }); S.every((t) => lon(b, V(0, 0.17, 0.95), PI / 2, 0.0, 0, 0.62)); S.every(() => { b.rig.J.head.rotation.set(-0.95, 0, 0); b.rig.J.neck.rotation.set(-0.3, 0, 0); });
  bui(S, -0.35, [0, 0.05, 0.8], 14, 1.6); S.cam.move({ from: { pos: [0.7, 0.95, 4.6], look: [0, 0.02, 1.0], fov: FV(S, 38) }, to: { pos: [0.4, 0.8, 4.1], look: [0, 0.0, 1.0], fov: FV(S, 38) } });
};
split('ro', 'Xe', 1, 'ro2'); split('ro', 'Cả', 1, 'ro3');
scenes.ro2 = (S) => { const P = pho(S, { sky: { focus: [4.5, 0, 0] } }); bepdep(S, P); S.every((t) => { P.xe1.ob.userData.banh.forEach((w, i) => (w.rotation.z = -t * (i ? 7 : 4))); }); bui(S, -0.4, [4.8, 0.05, 0.4], 10, 1.4); S.cam.move({ from: { pos: [3.6, 1.35, 4.3], look: [5.0, 0.35, -0.2], fov: FV(S, 40) }, to: { pos: [4.3, 1.2, 3.9], look: [5.1, 0.35, -0.2], fov: FV(S, 40) } }); };
function nambep(S) { [[-1.9, 2.1, { outfit: 'suit', hair: 'black', cute: true, scale: 1.12, headScale: 1.75 }, 0.7], [3.3, 2.0, { outfit: 'tee', top: '#36a39a', hair: 'black', hairStyle: 'ponytail', cute: true, scale: 1.05, headScale: 1.8 }, -0.9], [-4.2, 1.2, { outfit: 'worker', cute: true, scale: 1.12, headScale: 1.75 }, 2.4]].forEach(([x, z, o, ry]) => { const a = S.human({ ...o, mood: 'sad' }); a.act('bep', { look: 0.4 }); S.every(() => lon(a, V(x, 0.17, z), -PI / 2, ry, 0, 0.75)); }); }
scenes.ro3 = (S) => { const P = pho(S, { sh: 11 }); bepdep(S, P); nambep(S); const b = boy(S, { mood: 'sad' }); b.act('bep'); S.every(() => lon(b, V(0, 0.17, 0.95), PI / 2, 0.1, 0)); const d = S.dog({ plan: 'puppy', coat: 'golden', at: [1.35, 0, 1.5], face: -10, scale: 1.5, gear: { collar: RED } }); d.act('sit', { wag: 1.2 });
  S.cam.move({ from: { pos: [0.6, 3.4, 8.2], look: [0, 0.6, 0], fov: FV(S, 48) }, to: { pos: [0.2, 4.6, 9.8], look: [0, 0.7, -0.3], fov: FV(S, 48) } }); };
function doi(S, b, T, extra = 1) { // tô phở úp trên đầu, bánh phở rủ xuống
  for (const h of b.toc) h.visible = false; const J = b.rig.J, g = new THREE.Group(); J.head.add(g); g.scale.setScalar(1 / 2.2 * 1.18); g.position.set(0, 0.098, 0.004); g.add(T); T.position.set(0, 0, 0); T.rotation.set(0, 0, 0); return g;
}
scenes.to = (S) => { // cận tô phở, rồi lùi máy: nó ở trên đầu
  const P = pho(S); bepdep(S, P); const b = boy(S, { at: [0, 0, 0.9], mood: [[0, 'happy'], [S.at('Trên') - 0.1, 'sad']] }); b.act('ngoibet'); const T = P.to.ob; T.visible = true; doi(S, b, T);
  const tk = S.at('Trên') - 0.18; const st = khoi(S, [0, 1.42, 0.9], 6, 0.6), hv = V(0, 0, 0);
  S.every((t) => { S.scene.updateMatrixWorld(); T.getWorldPosition(hv); st.position.set(hv.x, hv.y + 0.26, hv.z); });
  S.cam.fn((t) => { const k = EASE.inOut((t - tk) / 0.75), y = 1.36; return { pos: V(lerp(0.12, 0.55, k), lerp(y + 0.32, 1.15, k), lerp(2.0, 4.1, k)), look: V(0, lerp(y + 0.03, 0.78, k), 0.9), fov: FV(S, lerp(30, 38, k)) }; });
};
scenes.bill = (S) => { // hoá đơn
  const P = pho(S); bepdep(S, P); for (const k of ['ghe2', 'ban', 'ghe4']) P[k].ob.visible = false; const b = boy(S, { at: [-0.62, 0, 1.0], face: 28, mood: [[0, 'sad'], [S.at('vẫn'), 'surprised']] }); b.act('ngoibet', { look: 0.35, nod: -0.12 }); P.to.ob.visible = true; doi(S, b, P.to.ob);
  const c = chuquan(S, { at: [0.82, 0, 0.75], face: -38, mood: 'happy' }); c.act('duahoadon', { at: 0.05 });
  const m = toon({ color: '#ffffff', map: tex('bill', 512, 720, '#fffdf4', (x, W, H) => { vit(x, 'HOÁ ĐƠN', W / 2, 90, 92, W * 0.86, '#c4302b'); x.strokeStyle = '#c9bfa8'; x.lineWidth = 6; x.setLineDash([18, 12]); for (const y of [165, 520]) { x.beginPath(); x.moveTo(40, y); x.lineTo(W - 40, y); x.stroke(); } vit(x, '1 tô phở   45K', W / 2, 250, 54, W * 0.86, '#2a2420'); vit(x, 'Phí bay   20K', W / 2, 345, 54, W * 0.86, '#2a2420'); vit(x, 'Đậu xe   5K', W / 2, 440, 54, W * 0.86, '#2a2420'); vit(x, 'TỔNG 70K', W / 2, 615, 92, W * 0.86, '#c4302b'); }) }), e = toon('#fffdf4');
  const pa = mesh(geo.box(0.52, 0.73, 0.012), [e, e, e, e, m, e]); S.scene.add(pa); const w = V(0, 0, 0); S.every((t) => { S.scene.updateMatrixWorld(); c.rig.J.wrR.getWorldPosition(w); pa.position.set(w.x - 0.05, w.y + 0.12, w.z + 0.12); pa.rotation.set(-0.06, 0.12, 0.05 + 0.02 * sin(t * 3)); });
  const d = S.dog({ plan: 'puppy', coat: 'golden', at: [1.75, 0, 1.35], face: -30, scale: 1.5, gear: { collar: RED } }); d.act('sit', { wag: 1.3 });
  S.cam.move({ from: { pos: [0.5, 1.4, 5.7], look: [0.12, 0.86, 0.9], fov: FV(S, 38) }, to: { pos: [0.2, 1.3, 4.7], look: [0.14, 0.92, 0.9], fov: FV(S, 38) }, ease: 'inOut' });
};
