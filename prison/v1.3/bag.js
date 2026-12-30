// 床底嘅透明大膠袋：外形、隨機財物、立體堆疊、格仔排位
import * as THREE from 'three';
import { make } from './goods.js';
const V3 = THREE.Vector3, rnd = Math.random, lerp = (a, b, t) => a + (b - a) * t, ss = t => t * t * (3 - 2 * t);
export const COLS = 10, ROWS = 8, UNDER = [.36, -1.10], OUT = [1.10, -1.10];
// ---------- 膠袋外形 ----------
const KEY = { // v, 半徑, 高度
  shut: [[0, 0, .004], [.10, .74, .004], [.18, .95, .022], [.36, 1.0, .09], [.56, .90, .165], [.70, .56, .222], [.80, .16, .262], [.85, .075, .280], [.91, .17, .305], [1, .30, .322]],
  open: [[0, 0, .004], [.10, .76, .004], [.18, .98, .022], [.36, 1.05, .09], [.56, 1.04, .165], [.70, .99, .220], [.80, .95, .255], [.85, .95, .262], [.91, 1.03, .250], [1, 1.12, .205]]
};
function prof(K, v) { let i = 0; while (i < K.length - 2 && v > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], t = (v - b[0]) / (c[0] - b[0]), h = (k) => { const p0 = a[k], p1 = b[k], p2 = c[k], p3 = d[k]; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); }; return [h(1), h(2)]; }
export function plastic(nm) {
  const mk = side => { const m = new THREE.MeshStandardMaterial({ color: 0xf2f7f8, roughness: .17, normalMap: nm, normalScale: new THREE.Vector2(.75, .75), transparent: true, depthWrite: false, side }); m.userData.keep = 1; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float ndv=abs(dot(normal,normalize(vViewPosition))); vec3 spc=reflectedLight.directSpecular+reflectedLight.indirectSpecular; diffuseColor.a=clamp(.05+.40*pow(clamp(1.-ndv,0.,1.),2.4)+dot(spc,vec3(.62)),0.,.92);\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'sack'; return m; }; return [mk(THREE.BackSide), mk(THREE.FrontSide)];
}
export function buildBag(nm) {
  const g = new THREE.Group(), NU = 96, NV = 58, geo = new THREE.BufferGeometry(), P = new Float32Array((NU + 1) * (NV + 1) * 3), U = [], I = [], ph = [...Array(8)].map(() => rnd() * 6.28);
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { U.push(i / NU * 4, j / NV * 2.2); if (i < NU && j < NV) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; I.push(a, c, b, b, c, d); } }
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I);
  const mats = plastic(nm), back = new THREE.Mesh(geo, mats[0]), front = new THREE.Mesh(geo, mats[1]); back.renderOrder = 4; front.renderOrder = 6; back.userData.sheer = front.userData.sheer = 1; const stuff = new THREE.Group(); g.add(stuff, back, front);
  const tieG = new THREE.Group(), tm = new THREE.MeshStandardMaterial({ color: 0xd8d4c4, roughness: .8 }); { const r = new THREE.Mesh(new THREE.TorusGeometry(.021, .0032, 8, 26), tm); r.rotation.x = Math.PI / 2; r.scale.y = 1.4; const c = new THREE.CatmullRomCurve3([[.02, 0, 0], [.05, .006, .012], [.07, -.02, .02], [.075, -.045, .012]].map(p => new V3(...p))), d = new THREE.CatmullRomCurve3([[.02, 0, 0], [.036, .012, -.02], [.05, -.01, -.045], [.045, -.035, -.055]].map(p => new V3(...p))); tieG.add(r, new THREE.Mesh(new THREE.TubeGeometry(c, 20, .0022, 6), tm), new THREE.Mesh(new THREE.TubeGeometry(d, 20, .0022, 6), tm)); tieG.position.y = .281; } g.add(tieG);
  let last = -1; function shape(o) {
    if (Math.abs(o - last) < 1e-3) return; last = o; const e = ss(Math.max(0, Math.min(1, o))); let k = 0;
    for (let j = 0; j <= NV; j++) { const v = j / NV, a = prof(KEY.shut, v), b = prof(KEY.open, v), r = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e), body = ss(Math.min(1, v / .2)); for (let i = 0; i <= NU; i++) { const u = i / NU * 6.28318, neck = (1 - e) * Math.exp(-(((v - .82) / .17) ** 2)), w = body * (.040 * Math.sin(u * 3 + ph[0] + v * 3) + .028 * Math.abs(Math.sin(u * 5.5 + ph[1] - v * 5)) + .016 * Math.sin(u * 11 + ph[2] + v * 9) + .010 * Math.sin(u * 19 + ph[3] - v * 14)) + neck * (.11 * Math.sin(u * 9 + ph[4]) + .06 * Math.sin(u * 17 + ph[5])) * (r + .3); const c = Math.cos(u), s = Math.sin(u), q = Math.pow(Math.abs(c) ** 2.7 + Math.abs(s) ** 2.7, -1 / 2.7) * lerp(1, 1, 0), R = Math.max(0, r) * lerp(1, q, Math.min(1, r)) * (1 + w); P[k++] = c * R * .205; P[k++] = Math.max(.003, y * (1 + .10 * body * Math.sin(u * 2 + ph[6]) * (v > .3 && v < .8) + .05 * body * Math.sin(u * 7 + ph[7]) * (v > .2))); P[k++] = s * R * .315; } }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); { const n = geo.attributes.normal; for (let j = 0; j <= NV; j++) { const a = j * (NU + 1), b = a + NU, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); } }
    tieG.visible = o < .12;
  } shape(0); geo.computeBoundingSphere(); geo.boundingSphere.radius = .7;
  const cache = new Map(), base = new Map(); const reg = m => { if (!base.has(m)) base.set(m, [m.color.clone(), m.envMapIntensity]); return m; }; mats.forEach(reg); reg(tm);
  const own = o => { o.traverse(m => { if (m.isMesh) { let n = cache.get(m.material); if (!n) { n = Array.isArray(m.material) ? m.material.map(q => reg(q.clone())) : reg(m.material.clone()); cache.set(m.material, n); } m.material = n; } }); return o; };
  let dk = -1; function dim(k) { if (Math.abs(k - dk) < 1e-3) return; dk = k; for (const [m, [c, e]] of base) { m.color.copy(c).multiplyScalar(k); m.envMapIntensity = e * k; } }
  // 逐件跌入袋：高度場搵最低位
  function pile(list) {
    stuff.clear(); const nx = 22, nz = 34, hx = .165, hz = .265, H = new Float32Array(nx * nz); const L = list.map(it => ({ it, s: it.dim })).sort((a, b) => b.s[0] * b.s[1] * b.s[2] - a.s[0] * a.s[1] * a.s[2]);
    for (const { it } of L) { const o = own(packOf(it.id).clone(true)), w = new THREE.Group(), in1 = new THREE.Group(); let b = new THREE.Box3().setFromObject(o), z = b.getSize(new V3()), c = b.getCenter(new V3()); o.position.sub(c); in1.add(o); if (z.z < z.y && z.z <= z.x) in1.rotation.x = -Math.PI / 2; else if (z.x < z.y && z.x < z.z) in1.rotation.z = Math.PI / 2; w.add(in1); const base = new THREE.Box3().setFromObject(w).getSize(new V3()); let best = null;
      for (let t = 0; t < 26; t++) { const a = rnd() * 6.28, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), fx = (base.x * ca + base.z * sa) / 2, fz = (base.x * sa + base.z * ca) / 2, mx = Math.max(0, hx - fx), mz = Math.max(0, hz - fz), x = (rnd() * 2 - 1) * mx, q = (rnd() * 2 - 1) * mz; let m = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X = (i + .5) / nx * 2 * hx - hx, Z = (j + .5) / nz * 2 * hz - hz; if (Math.abs(X - x) < fx * .72 && Math.abs(Z - q) < fz * .72) m = Math.max(m, H[j * nx + i]); } const sc = m + (Math.abs(x) + fx) * (Math.abs(q) + fz) / hx / hz * .06 + Math.max(0, fx - hx) * .8 + Math.max(0, fz - hz) * .8; if (!best || sc < best.sc) best = { sc, m, x, q, a, fx, fz }; }
      const t = base.y * .86; w.position.set(best.x, .008 + best.m + base.y / 2, best.q); w.rotation.set((rnd() - .5) * .22 * (best.m > .01), best.a, (rnd() - .5) * .22 * (best.m > .01)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X = (i + .5) / nx * 2 * hx - hx, Z = (j + .5) / nz * 2 * hz - hz; if (Math.abs(X - best.x) < best.fx * .72 && Math.abs(Z - best.q) < best.fz * .72) H[j * nx + i] = best.m + t; } it.o = w; stuff.add(w); }
    const top = new THREE.Box3().setFromObject(stuff); const h = top.max.y - top.min.y; stuff.scale.y = h > .225 ? .225 / h : 1; dk = -1;
  }
  return { g, stuff, shape, dim, pile, front, back };
}
// ---------- 內容 ----------
export const isFood = k => /^g_/.test(k) || k === 'snack', isDrink = k => /^d_/.test(k);
export function packOf(id) { const m = make(id); return /^g_/.test(id) ? m.children[0] : m; }
const NOT = new Set(['o_guitar', 'o_sack', 's_cal', 'o_cup', 's_paper', 's_text', 's_card', 'c_bwash', 'o_smoke1', 'o_smoke2', 'g_sand']);
export function measure(id) { const o = packOf(id), s = new THREE.Box3().setFromObject(o).getSize(new V3()), top = s.y < Math.min(s.x, s.z) * .75, a = s.x, b = top ? s.z : s.y, c = v => Math.max(1, Math.min(3, Math.round(v / .062))); return { dim: [s.x, s.y, s.z], top, w: id === 's_paper' ? 2 : c(a), h: c(b) }; }
const DRAWS = ['s_crayon', 's_paper', 's_pencil'];
export function rollStuff(all) {
  const sh = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; }, f = sh(all.filter(k => /^g_/.test(k))).slice(0, 8 + (rnd() * 4 | 0)), d = sh(all.filter(isDrink)).slice(0, 2 + (rnd() * 2 | 0)), o = sh(all.filter(k => /^[sco]_/.test(k) && !NOT.has(k) && !DRAWS.includes(k) && k !== 's_ruler')).slice(0, 3 + (rnd() * 3 | 0)); o.push('o_smoke2', ...DRAWS); if (rnd() < .5) o.push('s_ruler');
  for (;;) { const all = [...f, ...d, ...o], L = arrange(all.map(id => ({ id, ...measure(id), seen: false, r: 0 }))); if (L.length === all.length || f.length < 4) return L; f.pop(); } // 塞唔晒就攞走啲零食，筆同紙一定要入到袋
}
export const dims = it => it.r ? [it.h, it.w] : [it.w, it.h];
export function fits(list, it, x, y, w, h) { if (x < 0 || y < 0 || x + w > COLS || y + h > ROWS) return false; return !list.some(k => { if (k === it || k.x === undefined) return false; const [a, b] = dims(k); return x < k.x + a && k.x < x + w && y < k.y + b && k.y < y + h; }); }
export function arrange(list) { // 每次拖袋出嚟都亂過
  for (let tr = 0; tr < 12; tr++) { list.forEach(k => { k.x = k.y = undefined; }); let ok = true; for (const it of [...list].sort((a, b) => b.w * b.h - a.w * a.h + (rnd() - .5) * 2)) { let put = false; for (let t = 0; t < 70 && !put; t++) { it.r = rnd() < .22 ? 1 : 0; const [w, h] = dims(it), x = rnd() * (COLS - w + 1) | 0, y = rnd() * (ROWS - h + 1) | 0; if (fits(list, it, x, y, w, h)) { it.x = x; it.y = y; put = true; } } if (!put) put = first(list, it); if (!put) { ok = false; break; } } if (ok) return list; } return list.filter(k => k.x !== undefined);
}
export function first(list, it) { for (const r of [0, 1]) { it.r = r; const [w, h] = dims(it); for (let y = 0; y <= ROWS - h; y++) for (let x = 0; x <= COLS - w; x++) if (fits(list, it, x, y, w, h)) { it.x = x; it.y = y; return true; } } return false; }
