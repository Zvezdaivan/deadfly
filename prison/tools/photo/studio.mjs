import * as T from '/deadfly/roach/v1.0/pc/vendor/three.module.js';
import { RoomEnvironment } from '/deadfly/vendor/RoomEnvironment.js';
import { loadHuman } from './human.mjs';
import { castWear } from '/deadfly/roach/v1.0/pc/hd/cast.js';
export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), FAM = ['mum', 'dad', 'gran', 'girl'], SP = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
export const W = 1200, H = 800; export const gl = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.setSize(W, H, false); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; document.body.append(gl.domElement);
const pm = new T.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(gl), .04).texture;
export const std = (o) => new T.MeshStandardMaterial({ roughness: .85, ...o });
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const box = (w, h, d, c, x, y, z, r = .8) => mesh(new T.BoxGeometry(w, h, d), c.isMaterial ? c : std({ color: c, roughness: r }), x, y, z);
export const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
export const plane = (w, h, t, x = 0, y = 0, z = 0, lit = true) => { const o = mesh(new T.PlaneGeometry(w, h), lit ? std({ map: t, roughness: .9 }) : new T.MeshBasicMaterial({ map: t, toneMapped: false }), x, y, z); o.castShadow = false; return o; };
const X = V(1, 0, 0);
// 擺甫士：全部用「身體座標」：+x 係佢自己右手邊（鏡頭睇係左），-z 係面向；手＝[上臂方向, 前臂方向, 掌方向]
export async function person(k, o = {}) {
  const fam = FAM.includes(k), h = await loadHuman(k, !fam); if (!fam && o.wear !== 0) try { castWear(h); } catch (e) { console.warn(k, e.message); }
  const by = Object.fromEntries(h.bones.map(b => [b.name, b])), P = {}, Wq = {}, par = {}; for (const b of h.bones) par[b.name] = b.parent && b.parent.isBone ? b.parent.name : null;
  const E = (a = [0, 0, 0]) => new T.Quaternion().setFromEuler(new T.Euler(...a)); Wq.root = E(o.root); const sp = E((o.spine || [0, 0, 0]).map(v => v / 5)); let pr = Wq.root; for (const n of SP) { Wq[n] = pr.clone().multiply(sp); pr = Wq[n]; }
  const face = Wq.spine01.clone().multiply(E(o.head)); Wq.neck01 = Wq.spine01.clone().slerp(face, .5); Wq.head = face;
  const rd = (a, b) => h.rest[b].clone().sub(h.rest[a]).normalize(), aim = (n, d, want, base) => { const v = d.clone().applyQuaternion(base); Wq[n] = new T.Quaternion().setFromUnitVectors(v, want).multiply(base); };
  for (const s of ['R', 'L']) { const sg = s === 'R' ? 1 : -1, A = o[s] || [[.16, -1, .02], [.10, -1, -.16], [.05, -1, -.2]], u = 'upperarm01.' + s, f = 'lowerarm01.' + s, w = 'wrist.' + s, c = 'clavicle.' + s, v = a => V(a[0] * sg, a[1], a[2]).normalize(); Wq[c] = Wq.spine01.clone(); if (o.shrug) Wq[c].multiply(E([0, 0, sg * o.shrug]));
    aim(u, rd(u, f), v(A[0]), Wq[c]); aim(f, rd(f, w), v(A[1]), Wq[u]); aim(w, rd(w, `finger3-1.${s}`), v(A[2]), Wq[f]); if (A[3]) { const ax = v(A[2]); Wq[w].premultiply(new T.Quaternion().setFromAxisAngle(ax, A[3] * sg)); }
    const g = A[4] ?? .35, across = h.rest[`finger5-1.${s}`].clone().sub(h.rest[`finger2-1.${s}`]).normalize(); for (let i = 1; i < 6; i++) for (const j of [1, 2]) { const n = `finger${i}-${j}.${s}`, up = Wq[j === 1 ? w : `finger${i}-1.${s}`]; Wq[n] = up.clone().multiply(new T.Quaternion().setFromAxisAngle(across, i === 1 ? 0 : -sg * g * (j === 1 ? .8 : 1.1) * (o.vs === s && i < 4 ? 0 : o.vs === s ? 2.6 : 1))); if (o.vs === s && i > 1 && i < 4 && j === 1) Wq[n].multiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0, (i === 2 ? .16 : -.12) * sg))); }
    const L = o['leg' + s] || [[.05, -1, 0], [.03, -1, .02]]; const th = 'upperleg01.' + s, sh = 'lowerleg01.' + s, ft = 'foot.' + s; aim(th, rd(th, sh), v(L[0]), Wq.root); aim(sh, rd(sh, ft), v(L[1]), Wq[th]); Wq[ft] = new T.Quaternion(); }
  for (const b of h.bones) { const p = par[b.name]; b.quaternion.copy(p ? Wq[p].clone().invert().multiply(Wq[b.name]) : Wq[b.name]); }
  for (const [m, v] of Object.entries({ smile: .5, ...o.m })) h.morph(m, v); if (fam) h.morph('up', o.m?.up ?? .3);
  if (fam || o.grin) { // 屋企人個模型冇笑容，就由嘴角推返上去
    const te = h.meshes.find(m => m.name === 'teeth').geometry; te.computeBoundingBox(); const b = te.boundingBox, cx = (b.max.x - b.min.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = b.min.z, K = o.grin ?? 1, a = h.meshes.find(m => m.name === 'skin').geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (z > cz + .9) continue; const s = Math.sign(x) || 1, dx = Math.abs(x) - cx * .92, dy = y - (cy + .02), w = Math.exp(-(dx * dx / .030 + dy * dy / .022)), ck = Math.exp(-((Math.abs(x) - cx * 1.35) ** 2 / .06 + (dy - .30) ** 2 / .05)); a.setXYZ(i, x + s * .075 * K * w, y + K * (.105 * w + .05 * ck), z + K * (.03 * w - .035 * ck)); }
    h.morph('mad', -.12 * K); }
  if (o.hide) for (const m of h.meshes) if (o.hide.includes(m.name)) m.visible = false;
  const g = new T.Group(); g.add(h.rig); h.rig.rotation.y = Math.PI; g.rotation.y = o.ry || 0; g.scale.setScalar(o.s || 1); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.userData.h = h; for (const m of h.meshes) m.castShadow = !['lashes', 'teeth', 'tongue', 'eyes'].includes(m.name);
  g.updateMatrixWorld(true); g.userData.at = n => by[n].getWorldPosition(V()); g.userData.by = by; return g;
}
export function set({ bg = 0x202020, envI = .45, exp = 1.14 }) { const s = new T.Scene(); s.background = bg.isTexture ? bg : new T.Color(bg); s.environment = env; s.environmentIntensity = envI; gl.toneMappingExposure = exp; return s; }
export const lamp = (s, c, i, x, y, z, tx = 0, ty = 11, tz = 0, soft = 4, size = 26) => { const l = new T.DirectionalLight(c, i); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = true; l.shadow.mapSize.set(4096, 4096); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 140 }); l.shadow.bias = -.0008; l.shadow.normalBias = .06; l.shadow.radius = soft; s.add(l, l.target); return l; };
export function cam(fov, x, y, z, tx, ty, tz, roll = 0) { const c = new T.PerspectiveCamera(fov, W / H, .5, 900); c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.rotateZ(roll); return c; }
// 沖印：偏色、褪黑、暗角、菲林粒、日期印
export function print(scene, c, o = {}) { gl.setSize(o.W || W, o.H || H, false); if (o.W) { c.aspect = o.W / o.H; c.updateProjectionMatrix(); } gl.render(scene, c); const w = o.W || W, h = o.H || H, k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d', { willReadFrequently: true }); x.filter = `blur(${o.blur ?? .5}px) saturate(${o.sat ?? .88}) contrast(${o.con ?? .96})`; x.drawImage(gl.domElement, 0, 0); x.filter = 'none'; if (o.after) o.after(x, w, h);
  const im = x.getImageData(0, 0, w, h), d = im.data, [r1, g1, b1] = o.tone || [1.03, 1, .92], fade = o.fade ?? 12, gr = o.grain ?? 9; let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647 - .5; for (let i = 0, p = 0; i < d.length; i += 4, p++) { const q = p % w, y = p / w | 0, v = 1 - (o.vig ?? .38) * (((q / w - .5) ** 2 + (y / h - .5) ** 2) * 1.6), n = (rn() + rn()) * gr; d[i] = (d[i] * r1 * v) * (1 - fade / 255) + fade * 1.1 + n; d[i + 1] = (d[i + 1] * g1 * v) * (1 - fade / 255) + fade + n; d[i + 2] = (d[i + 2] * b1 * v) * (1 - fade / 255) + fade * .9 + n; } x.putImageData(im, 0, 0);
  if (o.date) { x.font = `700 ${h * .042 | 0}px "Courier New",monospace`; x.textAlign = 'right'; x.shadowColor = '#ff5a10'; x.shadowBlur = 9; x.fillStyle = '#ff9a3c'; x.fillText(o.date, w * .955, h * .935); } return k; }
