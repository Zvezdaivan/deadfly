// 模型工具：圓角盒、車床、合併幾何、程式貼圖
import * as T from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
const Q = new URLSearchParams(location.search);
export const TOUCH = Q.has('touch') || matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|Android/.test(navigator.userAgent), LITE = TOUCH; // 手機、平板用輕量畫質
CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); }; // 舊瀏覽器冇圓角
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'), s = LITE && Math.max(w, h) >= 512 ? .5 : 1, g = c.getContext('2d'); c.width = w * s | 0; c.height = h * s | 0; g.scale(s, s); draw(g, w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = LITE ? 4 : 12; return t;
}
// 用貼圖本身嘅深淺整凹凸；手機慳返
export const bumpy = (m, k) => { if (!LITE && m.map) { m.bumpMap = m.map; m.bumpScale = k; } return m; };
export const mat = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .72, ...o });
const cache = new Map();
export const M = (c, o) => { const k = c + JSON.stringify(o || 0); if (!cache.has(k)) cache.set(k, mat(c, o)); return cache.get(k); }; // 共用物料
export const rbox = (w, h, d, r = .12) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * .42));
export const cyl = (a, b, h, n = 24, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r, a = 24, b = 16) => new T.SphereGeometry(r, a, b);
export const lathe = (pts, n = 32, from = 0, len = Math.PI * 2) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n, from, len);
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s)); return g.applyMatrix4(m); };
export function merge(list) { // 多個細件併做一個，慳 draw call
  const gs = list.map((g) => g.index ? g.toNonIndexed() : g), n = gs.reduce((a, g) => a + g.attributes.position.count, 0), out = new T.BufferGeometry();
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new T.BufferAttribute(a, s)); }
  return out;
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
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); const m = bumpy(mat(0xffffff, { map: t, roughness: .42 }), 1.2); woods.set(k, m); return m;
}
export function cloth(base, light, rep = 6) { // 布紋
  const t = canvasTex(128, 128, (g) => { g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = light; g.globalAlpha = .28; for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) if ((x + y) / 8 % 2) g.fillRect(x, y, 7, 3); else g.fillRect(x + 2, y, 3, 7); });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); return bumpy(mat(0xffffff, { map: t, roughness: .96 }), 3);
}
