// 模型工具：圓角盒、車床、合併幾何、程式貼圖
import * as T from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
const Q = new URLSearchParams(location.search);
// 兩個版本：pc、mobile 喺 index.html 寫死；冇寫就自動認機
export const MODE = document.documentElement.dataset.mode || 'auto', PHONE = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|Android/.test(navigator.userAgent);
export const TOUCH = MODE === 'mobile' || MODE === 'auto' && (Q.has('touch') || PHONE), LITE = TOUCH; // matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|Android/.test(navigator.userAgent), LITE = TOUCH; // 手機、平板用輕量畫質
// 畫質：0 標準（同 v0.5.2 一樣）、1 高、2 極高。手機最高去到「高」；上兩次載入高畫質都死機，或者部機太舊，就自動用標準
const saved = (k, d) => { try { return JSON.parse(localStorage.getItem('roach-' + k)) ?? d; } catch { return d; } };
export const HDFAIL = LITE && saved('hdtry', 0) >= 2, WEAK = LITE && /Android/.test(navigator.userAgent) && ((navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) < 6); // iPhone 報細核數，唔可以用嚟判斷
export const TIER = (() => { const q = Q.get('q'), top = LITE ? 1 : 2; if (HDFAIL) return 0; if (q !== null) return Math.max(0, Math.min(top, +q || 0)); return Math.min(top, saved('opt', {}).tier ?? (WEAK ? 0 : 1)); })();
export const SLIM = LITE && !TIER; // 手機標準畫質先慳到盡
// 表面分類，合併物料同擬真材質共用
export const surfOf = (m) => { const s = m.userData.surf; if (s) return s; const r = m.roughness; if (m.transparent && m.opacity < .9) return 'none'; if (m.metalness > .35) return r < .18 ? 'none' : 'metal'; if (m.map && r > .92) return 'linen'; if (m.map && r < .55) return 'gloss'; if (r > .88) return 'linen'; if (r > .78) return 'wall'; if (r < .5) return 'gloss'; return m.map ? 'wall' : 'leather'; };
CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); }; // 舊瀏覽器冇圓角
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'), big = Math.max(w, h), s = SLIM && big >= 512 || LITE && big >= 1024 ? .5 : LITE && big > 512 ? .7 : 1, g = c.getContext('2d'); c.width = w * s | 0; c.height = h * s | 0; g.scale(s, s); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = LITE ? 4 : 12; return t;
}
// 用貼圖本身嘅深淺整凹凸；手機慳返
export const bumpy = (m, k) => { if (!LITE && m.map) { m.bumpMap = m.map; m.bumpScale = k; } return m; };
export const mat = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .72, ...o });
const cache = new Map();
export const M = (c, o) => { const k = c + JSON.stringify(o || 0); if (!cache.has(k)) cache.set(k, mat(c, o)); return cache.get(k); }; // 共用物料
const seg = (n) => SLIM && n > 8 ? Math.max(8, Math.round(n * .62)) : n; // 手機：圓形嘢用少啲面
export const rbox = (w, h, d, r = .12) => new RoundedBoxGeometry(w, h, d, SLIM ? 1 : 2, Math.min(r, Math.min(w, h, d) * .42));
export const sbox = (w, h, d, r = .12) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, Math.min(w, h, d) * .42)); // 慳面版
export const cyl = (a, b, h, n = 24, open = false) => new T.CylinderGeometry(a, b, h, seg(n), 1, open);
export const ball = (r, a = 24, b = 16) => new T.SphereGeometry(r, seg(a), seg(b));
export const lathe = (pts, n = 32, from = 0, len = Math.PI * 2) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg(n), from, len);
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)); return g.applyMatrix4(m); };
export function merge(list) { // 多個細件併做一個，慳 draw call
  const gs = list.map((g) => g.index ? g.toNonIndexed() : g), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new T.BufferGeometry();
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, s)); }
  return out;
}
// 手機：將同一組入面唔會自己郁嘅零件合併。淨色物料改用頂點顏色，唔同色都可以一次過畫
const plain = new Map(), isPlain = (m) => m.type === 'MeshStandardMaterial' && !m.map && !m.roughnessMap && !m.aoMap && !m.transparent && !m.alphaTest && !m.vertexColors && m.emissive.getHex() === 0 && m.envMapIntensity === 1 && !(m.metalness > .4 && m.roughness < .2); // 鏡面要保留自己嘅反光
export function collapse(group, { keep = new Set(), own = new Set(), hide = false } = {}) {
  const by = new Map(), gone = new Set();
  for (const m of [...group.children]) {
    if (!m.isMesh || m.children.length || keep.has(m) || !m.visible) continue; const all = m.geometry.index?.count ?? m.geometry.attributes.position.count, multi = Array.isArray(m.material);
    for (const r of multi ? m.geometry.groups : [{ start: 0, count: all }]) { const q = multi ? m.material[r.materialIndex] : m.material, p = isPlain(q) && !own.has(q); // 牆每面唔同物料：拆開逐面計
    const k = (p ? `p${q.side}|${TIER ? surfOf(q) : ''}|${q.metalness > .4 ? 1 : 0}|${Math.min(3, Math.floor(q.roughness * 4))}|${q.flatShading}` : q.uuid) + (hide ? m.castShadow : ''); if (!by.has(k)) by.set(k, { p, list: [], k }); by.get(k).list.push({ m, q, r, multi }); }
  }
  for (const { p, list, k } of by.values()) {
    if (list.length < 2 && !list[0].multi) continue; let nv = 0, ni = 0; for (const { m, r } of list) { const g = m.geometry; nv += g.attributes.position.count; ni += r.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = p ? null : new Float32Array(nv * 2), col = p ? new Float32Array(nv * 3) : null, idx = new Uint32Array(ni), v = new T.Vector3(), n3 = new T.Matrix3(); let a = 0, b = 0;
    for (const { m, q: src, r } of list) {
      m.updateMatrix(); n3.getNormalMatrix(m.matrix); const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, c = src.color, flip = m.matrix.determinant() < 0;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrix).toArray(pos, (a + i) * 3); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize().toArray(nor, (a + i) * 3); if (p) c.toArray(col, (a + i) * 3); }
      if (!p) uv.set(g.attributes.uv.array, a * 2); const I = g.index, cnt = r.count; for (let i = 0; i < cnt; i++) { const j = r.start + (flip ? i - i % 3 + [0, 2, 1][i % 3] : i); idx[b + i] = a + (I ? I.getX(j) : j); } a += P.count; b += cnt;
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (p) G.setAttribute('color', new T.BufferAttribute(col, 3)); else G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setIndex(new T.BufferAttribute(idx, 1));
    const f = list[0].q; let q = f; if (p) { const s = k.split('true')[0].split('false')[0]; q = plain.get(s); if (!q) plain.set(s, q = mat(0xffffff, { vertexColors: true, side: f.side, metalness: f.metalness, roughness: f.roughness, flatShading: f.flatShading })); if (TIER) q.userData.surf = surfOf(f); }
    const out = new T.Mesh(G, q); out.castShadow = list.some(({ m }) => m.castShadow); out.receiveShadow = list.some(({ m }) => m.receiveShadow); out.userData.made = true; for (const { m } of list) gone.add(m); group.add(out);
  }
  for (const m of gone) if (hide) m.visible = false; else group.remove(m);
}
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const woods = new Map();
export function wood(base, dark, rx = 1, ry = 1) { // 木紋
  const k = [base, dark, rx, ry].join(); if (woods.has(k)) return woods.get(k); const r = rnd(77);
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.strokeStyle = dark;
    for (let i = 0; i < 130; i++) { const y = r() * 512, a = 2 + r() * 7, p = r() * 6; g.globalAlpha = .08 + r() * .22; g.lineWidth = .6 + r() * 2.2; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, y + Math.sin(x / 90 + p) * a); g.stroke(); }
    for (let i = 0; i < 3; i++) { const x = r() * 512, y = r() * 512; for (let q = 1; q < 6; q++) { g.globalAlpha = .28; g.beginPath(); g.ellipse(x, y, q * 7, q * 2.6, 0, 0, 7); g.stroke(); } }
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); const m = bumpy(mat(0xffffff, { map: t, roughness: .42 }), 1.2); m.userData.surf = 'wood'; woods.set(k, m); return m;
}
export function cloth(base, light, rep = 6) { // 布紋
  const t = canvasTex(128, 128, (g) => { g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = light; g.globalAlpha = .28; for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) if ((x + y) / 8 % 2) g.fillRect(x, y, 7, 3); else g.fillRect(x + 2, y, 3, 7); });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); const m = bumpy(mat(0xffffff, { map: t, roughness: .96 }), 3); m.userData.surf = 'linen'; return m;
}
