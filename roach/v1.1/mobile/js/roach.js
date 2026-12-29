// 曱甴：模型、爬行（地下、牆、櫃面）、彈跳、飛行
import * as T from '../vendor/three.module.js';
import { mat, ball, cyl, rbox, at, merge, canvasTex } from './kit.js';
import { boxes, bumps, ROOM, sweep } from './room.js';
import { roomOf } from './nav.js';
import { CFG } from './config.js';
import { DEF } from './scene.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), AX = ['x', 'y', 'z'];
export const R = .28;

// ---------- 模型：頭向 -z ----------
export function buildRoach() {
  const g = new T.Group(), P = (geo, m, par = g) => { const k = new T.Mesh(geo, m); k.castShadow = true; par.add(k); return k; };
  const tex = canvasTex(256, 512, (c) => { const s = c.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, '#8a4a1c'); s.addColorStop(1, '#4a230c'); c.fillStyle = s; c.fillRect(0, 0, 256, 512); c.strokeStyle = 'rgba(30,12,4,.5)'; c.lineWidth = 3; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 17, 0); c.quadraticCurveTo(i * 17 + 14, 260, i * 17 - 6, 512); c.stroke(); } });
  const shell = new T.MeshPhysicalMaterial({ map: tex, roughness: .34, clearcoat: .55, clearcoatRoughness: .2, envMapIntensity: .55, side: T.DoubleSide }), dark = mat(0x2a1408, { roughness: .4 }), belly = mat(0xa8672f, { roughness: .5 }), white = mat(0xffffff, { roughness: .15 }), black = mat(0x0c0704, { roughness: .1 });
  P(at(ball(.3, 26, 18), 0, 0, .12, 0, 0, 0, [1, .55, 1.7]), belly);
  P(merge([0, 1, 2, 3, 4].map((i) => at(new T.TorusGeometry(.27 - Math.abs(i - 1.5) * .022, .02, 6, 24), 0, -.01, -.16 + i * .17, 0, 0, 0, [1, .56, 1]))), dark);
  P(at(ball(.31, 26, 16), 0, .06, -.36, 0, 0, 0, [1.02, .52, .72]), shell); P(merge([-1, 1].map((s) => at(ball(.07, 12, 8), s * .13, .19, -.38, 0, 0, 0, [1, .35, 1.4]))), dark); // 前胸背板兩點
  P(at(ball(.2, 22, 16), 0, .03, -.62, 0, 0, 0, [1, .8, .8]), dark);
  // 卡通大眼，一隻望東一隻望西
  P(merge([-1, 1].map((s) => at(ball(.125, 20, 14), s * .13, .17, -.68))), white); const pupils = [-1, 1].map((s) => { const p = P(at(ball(.062, 14, 10), 0, 0, 0), black); p.position.set(s * .15, .19, -.785); return p; });
  P(at(new T.TorusGeometry(.09, .018, 8, 20, Math.PI), 0, -.03, -.785, 0, 0, Math.PI), white);
  // 翼殼（合埋係背脊，飛嗰陣打開）同薄翼
  const wings = [-1, 1].map((s) => { const h = new T.Group(); h.position.set(s * .05, .15, -.2); g.add(h); const c = P(at(ball(.2, 20, 14), s * .09, 0, .52, 0, s * .03, 0, [.92, .3, 2.75]), shell, h); c.receiveShadow = true; return [h, s]; });
  const veil = new T.MeshStandardMaterial({ color: 0xd9a85c, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false }), veils = [-1, 1].map((s) => { const h = new T.Group(); h.position.set(s * .08, .16, -.1); const m = new T.Mesh(at(new T.CircleGeometry(.34, 20), s * .46, 0, .22, -Math.PI / 2, 0, 0, [1.5, 1, .9]), veil); h.add(m); g.add(h); return [h, s]; });
  // 腳：左右各三隻，分兩組交替行
  const legs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const h = new T.Group(), z = -.34 + i * .24, o = (i - 1) * .2; h.position.set(s * .2, -.02, z); const a = V(), b = V(s * .3, .13, o * .6), c = V(s * .46, -.2, o * 1.5), d = V(s * .56, -.24, o * 1.9); P(merge([[a, b, .035, .028], [b, c, .026, .016], [c, d, .015, .008]].map(([p, q, r0, r1]) => { const v = q.clone().sub(p), k = cyl(r1, r0, v.length(), 7); k.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, v.normalize())); k.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return k; })), dark, h); g.add(h); legs.push([h, s, i]); }
  const feelers = [-1, 1].map((s) => { const h = new T.Group(); h.position.set(s * .07, .12, -.76); const c = new T.CatmullRomCurve3([V(), V(s * .14, .26, -.24), V(s * .4, .34, -.62), V(s * .72, .16, -.92)]); P(new T.TubeGeometry(c, 18, .011, 5), dark, h); g.add(h); return [h, s]; });
  g.scale.setScalar(1.15); let walk = 0, open = 0;
  g.userData.anim = (dt, t, speed, fly, dead) => {
    walk += Math.min(speed, 26) * dt * 2.6; open += ((fly ? 1 : 0) - open) * Math.min(1, dt * 14);
    for (const [h, s, i] of legs) { const p = walk + ((i + (s > 0 ? 1 : 0)) % 2) * Math.PI, k = Math.min(1, speed / 4); h.rotation.y = Math.sin(p) * .42 * k * s * (1 - open); h.rotation.z = s * (Math.max(0, Math.cos(p)) * .3 * k + open * -.5); }
    for (const [h, s] of wings) { h.rotation.y = s * open * .95; h.rotation.z = s * open * .75; }
    for (const [h, s] of veils) { h.visible = open > .1; h.rotation.z = s * Math.sin(t * 80) * .7 * open; h.scale.setScalar(Math.max(.05, open)); }
    for (const [h, s] of feelers) { h.rotation.y = s * Math.sin(t * 3.1 + s) * .22; h.rotation.x = Math.sin(t * 4.3 + s * 2) * .16 - open * .3; }
    pupils.forEach((p, i) => { const s = i ? 1 : -1, w = Math.sin(t * 1.7) > .2 ? 1 : -1; p.position.x = s * .13 + (speed > 1 || fly ? s * .02 : w * .045); });
  };
  return g;
}

// ---------- 移動 ----------
const all = () => solids || (solids = [...boxes, ...bumps]); let solids = null;
const inside = (b, p, r = 0) => p.x > b.min[0] - r && p.x < b.max[0] + r && p.y > b.min[1] - r && p.y < b.max[1] + r && p.z > b.min[2] - r && p.z < b.max[2] + r;
const boxAt = (p) => all().find((b) => inside(b, p));
const axisOf = (v) => { const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], i = a.indexOf(Math.max(...a)); return V().setComponent(i, Math.sign(v.getComponent(i)) || 1); };
// 每步將身體推返出實心方塊外面，回傳撞到嘅面
function shove(f) {
  let n = null;
  for (const b of all()) {
    if (!inside(b, f.pos, R)) continue; let m = 1e9, ax = 0, s = 1;
    if (f.on) { // 地氈、門檻、櫃門凸位：薄過 5 厘米就直接踏上去，任何一面都一樣
      const a = Math.abs(f.normal.x) > .5 ? 0 : Math.abs(f.normal.y) > .5 ? 1 : 2, sg = f.normal.getComponent(a), v = f.pos.getComponent(a), up = sg > 0 ? b.max[a] - v + R : v - b.min[a] + R;
      if (up > 0 && up < .55) { const q = f.pos.clone().setComponent(a, v + sg * up); if (q.y < ROOM.y - R && !all().some((c) => c !== b && inside(c, q, R - .01))) { f.pos.copy(q); continue; } }
    }
    // 爬到枱邊、櫃頂凸出嚟嘅底面：凸得唔多（十六厘米內）就兜出去繼續爬，唔會頂住
    if (DEF && f.on && Math.abs(f.normal.y) < .5 && f.vel.y > 1 && f.pos.y < b.min[1] + .1) { const a = Math.abs(f.normal.x) > .5 ? 0 : 2, sg = f.normal.getComponent(a), v = f.pos.getComponent(a), out = sg > 0 ? b.max[a] - v + R : v - b.min[a] + R; if (out > 0 && out < 1.9) { const q = f.pos.clone().setComponent(a, v + sg * out); q.y = b.min[1] + .14; if (!all().some((c) => c !== b && inside(c, q, R - .02))) { f.pos.copy(q); continue; } } }
    for (let i = 0; i < 3; i++) { const v = f.pos.getComponent(i), lo = v - b.min[i] + R, hi = b.max[i] + R - v; if (lo < m) { m = lo; ax = i; s = -1; } if (hi < m) { m = hi; ax = i; s = 1; } }
    f.pos.setComponent(ax, f.pos.getComponent(ax) + s * m); n = V().setComponent(ax, s);
    const k = f.vel.dot(n); if (k < 0) f.vel.addScaledVector(n, -k);
  }
  if (f.pos.y < R) { f.pos.y = R; if (f.vel.y < 0) f.vel.y = 0; n = n && n.y < .5 && f.normal.y > .5 ? n : UP.clone(); }
  if (f.pos.y > ROOM.y - R) { f.pos.y = ROOM.y - R; if (f.vel.y > 0) f.vel.y = 0; }
  return n;
}
// 腳下有冇嘢踩住；凸位邊緣會望深啲，直接落返去下面嗰層
const held = (f) => { for (const d of [.12, .34, .55]) { const q = f.pos.clone().addScaledVector(f.normal, -(R + d)); if (f.normal.y > .5 && q.y <= .02) return 'floor'; const b = boxAt(q); if (b) return b; } return null; };
function attach(f, n) { f.on = true; f.normal.copy(n); f.vel.addScaledVector(n, -f.vel.dot(n)); }
// 望住牆撳前 = 向上爬；地面嘅前後左右照樣轉去牆面，鏡頭唔使轉
const turnQ = new T.Quaternion();
export const onSurface = (d, n) => n.y > .98 ? d : d.applyQuaternion(turnQ.setFromUnitVectors(UP, n));
export function crawl(f, d, dt, extra) {
  const C = CFG.roach, want = onSurface(d.clone(), f.normal);
  if (f.dash > 0) { f.dash -= dt; f.vel.copy(onSurface(f.dir.clone(), f.normal)).multiplyScalar(C.dash); }
  else f.vel.lerp(want.multiplyScalar(C.speed), 1 - Math.exp(-(d.lengthSq() ? 12 : 16) * dt));
  const n = Math.max(1, Math.ceil(f.vel.length() * dt / .16));
  for (let i = 0; i < n && f.on; i++) {
    const go = f.vel.clone(), sp = go.length(); f.pos.addScaledVector(f.vel, dt / n); const hit = shove(f); extra();
    if (hit && hit.dot(f.normal) < .5 && sp > 1 && go.dot(hit) < -.35 * sp && hit.y > -.5) { attach(f, hit); f.vel.copy(onSurface(d.clone(), hit)).multiplyScalar(C.speed * .7); continue; } // 撞牆就爬上去
    const s = held(f); if (s) { if (s !== 'floor') { const a = AX[[Math.abs(f.normal.x), Math.abs(f.normal.y), Math.abs(f.normal.z)].indexOf(1)]; if (a) f.pos[a] = f.normal[a] > 0 ? s.max['xyz'.indexOf(a)] + R : s.min['xyz'.indexOf(a)] - R; } else f.pos.y = R; continue; }
    // 行出咗邊：兜過去隔籬嗰面；兜唔到就跌落去
    let ok = false; const m = go.clone().addScaledVector(f.normal, -go.dot(f.normal));
    for (let k = 0; k < 2 && m.lengthSq() > .5; k++) {
      const nn = axisOf(m); m.addScaledVector(nn, -m.dot(nn)); if (nn.y < -.5) continue;
      const b = boxAt(f.pos.clone().addScaledVector(f.normal, -(R + .12)).addScaledVector(nn, -.42)); if (!b) continue;
      const a = Math.abs(nn.x) ? 0 : Math.abs(nn.y) ? 1 : 2, o = Math.abs(f.normal.x) > .5 ? 0 : Math.abs(f.normal.y) > .5 ? 1 : 2, p = f.pos.clone();
      p.setComponent(a, nn.getComponent(a) > 0 ? b.max[a] + R : b.min[a] - R); p.setComponent(o, f.normal.getComponent(o) > 0 ? b.max[o] - .06 : b.min[o] + .06);
      if (all().some((q) => inside(q, p, R - .02))) continue;
      f.pos.copy(p); attach(f, nn); f.vel.copy(onSurface(d.clone(), nn)).multiplyScalar(C.speed * .7); ok = true; break;
    }
    if (!ok) { f.on = false; f.normal.copy(UP); }
  }
  fence(f);
}
export function airborne(f, d, dt, extra) { // 彈跳、跌落
  f.vel.y -= CFG.gravity * dt; const h = V(f.vel.x, 0, f.vel.z).lerp(d.clone().multiplyScalar(CFG.roach.air), 1 - Math.exp(-4 * dt)); f.vel.x = h.x; f.vel.z = h.z;
  const n = Math.max(1, Math.ceil(f.vel.length() * dt / .16)); f.rest = false;
  for (let i = 0; i < n; i++) { const go = f.vel.clone(); f.pos.addScaledVector(f.vel, dt / n); let hit = shove(f); if (f.pos.y <= R + .001 && f.vel.y <= .01) hit = UP; if (hit && hit.y > -.5 && (hit.y > .5 || go.dot(hit) < -3)) { attach(f, hit); f.landed = true; break; } if (extra()) f.rest = true; }
  fence(f);
}
export function glide(f, look, d, dt, extra) { // 飛行：前後跟視線，同烏蠅一樣
  f.vel.lerp(d.multiplyScalar(CFG.roach.fly), 1 - Math.exp(-5 * dt)); const n = Math.max(1, Math.ceil(f.vel.length() * dt / .2));
  for (let i = 0; i < n; i++) { f.pos.addScaledVector(f.vel, dt / n); shove(f); extra(); } fence(f);
}
const aloft = (f) => DEF?.loft && f.pos.y > DEF.loft; // 天花夾層唔屬於任何房間
function fence(f) { if (roomOf(f.pos.x, f.pos.z) < 0 && !aloft(f)) { f.pos.copy(f.safeAt); } else f.safeAt.copy(f.pos); }
// 匿埋：頭頂 1.6（16 厘米）內有嘢遮住
const under = (p) => p.y < 3 && !!DEF?.hides?.some(([a, b, c, d]) => p.x > a && p.z > b && p.x < c && p.z < d); // 枱底暗位
export const hiding = (f) => f.on && f.normal.y > .5 && under(f.pos) || f.on && f.normal.y > .5 && sweep(f.pos, f.pos.clone().setY(f.pos.y + 1.6), 0) < 1;
