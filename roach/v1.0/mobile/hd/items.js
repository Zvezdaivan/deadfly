// 掃描物件：換走外觀，大細同碰撞範圍照舊
import * as T from '../vendor/three.module.js';
import { LITE } from '../js/kit.js';
import { again, buffer } from './net.js';
const base = new URL('items/', import.meta.url), TL = new T.TextureLoader(), cache = new Map();
const tex = async (n, srgb) => { const t = await again(new URL((LITE ? 's/' : '') + n, base).href, (u) => TL.loadAsync(u)); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = LITE ? 4 : 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
export const loadItem = (k) => { if (!cache.has(k)) cache.set(k, go(k)); return cache.get(k); };
async function go(k) {
  const b = await buffer(new URL((LITE ? 's/' : '') + k + '.bin', base)), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, g = new T.Group();
  await Promise.all(H.parts.map(async (e) => {
    const P = new Uint16Array(b, o + e.p, e.v * 3), p = new Float32Array(e.v * 3); for (let i = 0; i < p.length; i++) p[i] = H.lo[i % 3] + P[i] / 65535 * (H.hi[i % 3] - H.lo[i % 3]);
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(p, 3)); G.setAttribute('normal', new T.BufferAttribute(new Int8Array(b, o + e.N, e.v * 4), 4, true)); G.setAttribute('uv', new T.BufferAttribute(new Float32Array(b, o + e.u, e.v * 2), 2)); G.setIndex(new T.BufferAttribute(new (e.v < 65536 ? Uint16Array : Uint32Array)(b, o + e.I, e.i), 1));
    const [d, nn, r] = await Promise.all([e.tx.d && tex(e.tx.d, true), e.tx.n && tex(e.tx.n), e.tx.r && tex(e.tx.r)]), m = new T.MeshStandardMaterial({ map: d || null, normalMap: nn || null, roughnessMap: r || null, metalnessMap: r || null, roughness: e.r, metalness: e.m, color: new T.Color(...e.c.slice(0, 3)), side: e.ds ? T.DoubleSide : T.FrontSide, userData: { surf: 'none' } });
    if (e.a === 'MASK') m.alphaTest = .4; if (e.a === 'BLEND') Object.assign(m, { transparent: true, opacity: d ? 1 : .2, depthWrite: false }); if (e.a === 'BLEND') { m.map = null; m.color.set(0xffffff); m.opacity = .08; m.roughness = .05; m.metalness = 0; m.roughnessMap = m.metalnessMap = null; } const q = new T.Mesh(G, m); q.castShadow = e.a !== 'BLEND'; q.receiveShadow = true; g.add(q);
  }));
  g.userData.box = new T.Box3(new T.Vector3(...H.lo), new T.Vector3(...H.hi)); return g;
}
const SWAP = { apple: ['apple'], banana: ['banana', 1.57], clock: ['clock'], desklamp: ['desklamp', 1.57], duck: ['duck'], frame: ['frame2', -Math.PI / 2], micro: ['micro'], plant: ['plant'], thermos: ['thermos2'], vase: ['vase0', 0, 1] };
export async function swapItems(items) {
  const kinds = [...new Set(items.map((i) => i.kind))].filter((k) => SWAP[k]), src = Object.fromEntries(await Promise.all(kinds.map(async (k) => [k, await loadItem(SWAP[k][0])])));
  const one = (it) => { // 每件物件只做一次；重開局會用返同一件
    if (it.mesh.userData.hd) return; it.mesh.userData.hd = true; const w = SWAP[it.kind]; if (!w) return; const [, ry = 0, only] = w, s = src[it.kind], kids = it.mesh.children.slice(), old = only ? kids.slice(0, only) : kids, b = new T.Box3(), t = new T.Box3(); for (const k of old) { k.updateMatrix(); k.geometry.computeBoundingBox(); b.union(t.copy(k.geometry.boundingBox).applyMatrix4(k.matrix)); }
    const g = new T.Group(), q = s.clone(), nb = s.userData.box.clone().applyMatrix4(new T.Matrix4().makeRotationY(ry)), S = b.getSize(new T.Vector3()), N = nb.getSize(new T.Vector3()), k = it.kind === 'vase' ? S.y / N.y : Math.min(S.y / N.y, 1.12 * Math.max(S.x, S.z) / Math.max(N.x, N.z)); q.rotation.y = ry; g.add(q); g.scale.setScalar(k); const c = b.getCenter(new T.Vector3()), m = nb.getCenter(new T.Vector3()); g.position.set(c.x - m.x * k, b.min.y - nb.min.y * k, c.z - m.z * k); for (const o of old) o.layers.set(7); it.mesh.add(g);
  };
  items.forEach(one); return () => items.forEach(one);
}
