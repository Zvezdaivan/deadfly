import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG, KINDS } from './config.js';
import { LITE, TIER, M, rbox, at, merge, collapse } from './kit.js';
const SWAPS = new Set(['apple', 'banana', 'clock', 'desklamp', 'duck', 'frame', 'micro', 'plant', 'thermos', 'vase']); // 高畫質會換掃描模型
import { roomOf } from './nav.js';
import { DEF } from './scene.js';
import { BUILD } from './models.js';
import { GOODS, MAKE } from './goods.js';
import { tvReset, tvHurt, tvNext } from './tv.js';
import { sfx } from './audio.js';

Object.assign(KINDS, GOODS); Object.assign(BUILD, MAKE); // v0.9 新物件
const PI = Math.PI, LAYOUT = [ // 種類, x, 承托面高度, z, 轉向
  // 飯廳
  ['rice', 18, 7.75, -.6], ['bun', 22.4, 7.75, -5.6], ['bowl', 16.4, 7.75, -5.8], ['fish', 23.4, 7.75, -1], ['bowl', 20.2, 7.75, -7.2], ['glass', 16.2, 7.75, -2.8], ['glass', 24, 7.75, -3.8], ['glass', 20.8, 7.75, .9], ['vase', 20, 7.75, -3.4], ['apple', 18.4, 7.75, -5], ['orange', 21.4, 7.75, -7],
  ['stool', 20, 0, 5], ['stool', 12.4, 0, -6], ['stool', 20, 0, -11], ['stool', 27.4, 0, -3],
  ['plant', 19.4, 10.7, -16.9], ['plant', 24.6, 10.7, -16.9], ['vase', 30, 1.25, -15.4], ['trophy', 28.6, 5.15, -15.4], ['bowl', 31, 5.15, -15.4], ['teapot', 28.8, 8.95, -15.2], ['teapot', 31.2, 8.95, -15.2, 2.6], ['robot', 28.7, 12.75, -15.4], ['robot', 31.2, 12.75, -15.4, .3], ['pig', 30, 16.25, -15.6, 2.4],
  ['tank', 23.8, 7, 16.1], ['frame', 28.4, 7, 16.4, PI],
  // 客廳
  ['tv', -20.4, 5, 2], ['clock', -19.6, 5, 8.6, PI / 2], ['tfan', -20.2, 5, -4.6, PI / 2],
  ['melon', -10.95, 3.75, 4], ['remote', -9.55, 3.75, .6, .4], ['glass', -12.75, 3.75, -1.4], ['apple', -9.15, 3.75, 5.8],
  ...Array.from({ length: 10 }, (_, i) => ['tile', -12.65 + (i % 5) * .62, 3.75, .6 + (i / 5 | 0) * .8]),
  ['statue', 13, 10, 15.8], ['incense', 13, 10, 14.2], ['orange', 11, 10, 14.7], ['orange', 15, 10, 14.7], ['apple', 11.4, 10, 16.2], ['vase', 9.7, 10, 14.8], ['lamp', 8, 0, -15.4],
  ['vase', -12.2, 13.2, 16], ['frame', -8.6, 13.2, 16, PI], ['plant', -4.2, 13.2, 15.8],
  // 走廊
  ['vase', -44.2, 7.25, 11.1], ['pig', -41.4, 7.25, 11.1, -PI / 2],
  // 廚房（枱面 8.5）
  ['wok', 12.9, 9.05, 34.8, PI], ['cooker', 20.6, 8.5, 34.4, -PI / 2], ['thermos', 21.6, 8.5, 31], ['soy', 19.6, 8.5, 31.2], ['soy', 17.8, 8.5, 35.9], ['micro', 21.1, 8.5, 21.6, -PI / 2], ['banana', 21, 10.5, 21.6, 1], ['plate', 16.2, 8.5, 34], ['plate', 16.2, 8.79, 34], ['plate', 16.2, 9.08, 34], ['bowl', 19.6, 8.5, 29.6], ['glass', 21.8, 8.5, 29.2], ['thermos', 3.2, 16.1, 34.4],
  // 仔女房
  ['monitor', -25.8, 7.45, -8], ['desklamp', -26, 7.45, -12.6, PI], ['chips', -28, 7.45, -3.8, -PI / 2], ['glass', -26.1, 7.45, -10.8], ['robot', -25.6, 14.8, -12.4, -PI / 2], ['robot', -25.6, 14.8, -9.9, -PI / 2], ['globe', -25.6, 14.8, -6.8], ['trophy', -25.6, 14.8, -3.8, PI / 2], ['plant', -36.4, 9.7, -16.7], ['duck', -31, 9.7, -16.6, .6], ['teddy', -43, 3.6, -11.2], ['teddy', -43, 13.25, -11.2, .5], ['robot', -33.6, 9.7, -16.7, .3],
  // 主人房
  ['desklamp', -71.8, 5, -.6, PI], ['clock', -70.1, 5, .1, PI / 2], ['tfan', -71, 5, 16.1, PI / 2], ['cream', -70, 7.25, -5], ['perfume', -69.6, 7.25, -6.6], ['perfume', -70.6, 7.25, -9.8, .4], ['cream', -69.7, 7.25, -11], ['frame', -71.4, 7.25, -11.6, PI / 2], ['teddy', -60, 5.85, -15.4, PI * 0], ['plant', -57, 5.85, -16.4],
  // 廁所
  ['cup', -37.6, 7.9, 20.8], ['cream', -33.5, 7.9, 20.8], ['cream', -34, 10.75, 20.4], ['cup', -37, 10.75, 20.4], ['dryer', -33.3, 7.9, 22.4, .8], ['shampoo', -46.6, 5.4, 27.8, PI / 2], ['shampoo', -46.6, 5.4, 26.4, PI / 2], ['duck', -44, 3.3, 27.4], ['duck', -41.4, 5.4, 28.4, 1.2], ['roll', -35.4, 8.7, 35.4], ['roll', -42, 8.2, 34.2], ['roll', -40.8, 8.2, 34], ['shampoo', -26.2, 9.1, 32.6], ['roll', -26.2, 9.1, 35]
];

// 由模型每個零件整返碰撞形狀，等烏蠅撞到嘅同睇到嘅一樣
function partsOf(mesh) {
  return mesh.children.map((k) => {
    k.geometry.computeBoundingBox(); const b = k.geometry.boundingBox, h = b.getSize(new T.Vector3()).multiplyScalar(.5).multiply(k.scale), c = b.getCenter(new T.Vector3()).multiply(k.scale).applyQuaternion(k.quaternion).add(k.position), t = k.geometry.type;
    return { c, q: k.quaternion.clone(), h, type: /^(Cyl|Lat|Cir)/.test(t) ? 'cyl' : /^(Box|Rou|Pla)/.test(t) ? 'box' : 'ball' };
  }).filter((p) => Math.max(p.h.x, p.h.z) > .1);
}
const _p = new T.Vector3(), _q = new T.Quaternion(), _n = new T.Vector3();
// 將半徑 R 嘅球推出物件外面；有撞到就回傳法線
export function pushItem(it, pos, R) {
  let hit = null;
  for (const s of it.parts) {
    _q.copy(it.mesh.quaternion).multiply(s.q); _p.copy(s.c).applyQuaternion(it.mesh.quaternion).add(it.mesh.position); _p.subVectors(pos, _p).applyQuaternion(_q.clone().invert());
    const X = s.h.x + R, Y = s.h.y + R, Z = s.h.z + R, { x, y, z } = _p; let d = 0;
    if (s.type === 'ball') { const l = Math.sqrt((x / X) ** 2 + (y / Y) ** 2 + (z / Z) ** 2); if (l >= 1) continue; if (l < .001) _n.set(0, 1, 0), d = Y; else { _n.copy(_p); d = _n.length() * (1 / l - 1); _n.normalize(); } }
    else if (s.type === 'cyl') { const l = Math.hypot(x / X, z / Z), y1 = Y - Math.abs(y); if (l >= 1 || y1 <= 0) continue; const r = l < .001 ? X : Math.hypot(x, z) * (1 / l - 1); if (r < y1) { l < .001 ? _n.set(1, 0, 0) : _n.set(x, 0, z).normalize(); d = r; } else { _n.set(0, Math.sign(y) || 1, 0); d = y1; } }
    else { const a = X - Math.abs(x), b = Y - Math.abs(y), c = Z - Math.abs(z); if (a <= 0 || b <= 0 || c <= 0) continue; d = Math.min(a, b, c); d === a ? _n.set(Math.sign(x) || 1, 0, 0) : d === b ? _n.set(0, Math.sign(y) || 1, 0) : _n.set(0, 0, Math.sign(z) || 1); }
    hit = _n.applyQuaternion(_q).clone(); pos.addScaledVector(hit, d + .001);
  }
  return hit;
}

export const items = [], shards = [], shoes = [];
export const shoeMesh = () => { const m = new T.Mesh(shoeGeo ??= merge([at(rbox(1, .24, 2.4, .1), 0, -.1, 0), at(new T.TorusGeometry(.45, .13, 8, 20, Math.PI), 0, -.02, -.45, 0, 0, 0, [1, 1, 3])]), M(0x2f6fb5, { roughness: .4 })); m.castShadow = true; return m; }; let shoeGeo; const shardGeo = new T.TetrahedronGeometry(1);
export class Items {
  constructor(scene, world, m, onDamage) { Object.assign(this, { scene, world, m, onDamage }); this.queue = []; this.live = false; this.pool = {}; this.used = {}; } // pool：每局重用同一批模型，唔會愈玩愈食記憶體
  reset() {
    for (const i of items) { this.scene.remove(i.mesh); if (!i.dead) this.world.removeBody(i.body); } for (const s of shards) { this.scene.remove(s.mesh); if (s.body) this.world.removeBody(s.body); }
    for (const s of shoes) { this.scene.remove(s.mesh); this.world.removeBody(s.body); } items.length = shards.length = shoes.length = 0; this.used = {}; this.onReset?.(); this.queue.length = 0; this.live = false; tvReset();
    for (const [kind, x, y, z, ry = 0, pc] of DEF ? DEF.layout : LAYOUT) if (!pc || !LITE) this.spawn(kind, x, y, z, ry); // 尾嗰格 1 = 電腦版先有
  }
  spawn(kind, x, y, z, ry) {
    const k = KINDS[kind], at0 = this.used[kind] = (this.used[kind] ?? -1) + 1, slot = (this.pool[kind] ??= [])[at0] ??= (() => { const [mesh, s] = BUILD[kind](); mesh.visible = true; const parts = partsOf(mesh); if (LITE) { mesh.children.forEach((k, i) => { k.castShadow = i === 0; }); if (!TIER || !SWAPS.has(kind)) collapse(mesh, { keep: new Set([mesh.userData.spin, mesh.userData.wave]) }); } else if (k.one) { mesh.children.forEach((q) => { q.geometry.computeBoundingSphere(); if (q.geometry.boundingSphere.radius < .5) q.castShadow = false; }); collapse(mesh, {}); } return { mesh, s, parts }; })(), { mesh, s } = slot, r = typeof s === 'number';
    const half = r ? s : s[1], body = new C.Body({ mass: k.mass, material: this.m, collisionFilterGroup: 2, collisionFilterMask: 1 | 2 | 4, linearDamping: .05, angularDamping: r ? .45 : .15, allowSleep: true, sleepSpeedLimit: .6, sleepTimeLimit: .4 });
    body.addShape(r ? new C.Sphere(s) : new C.Box(new C.Vec3(...s)));
    body.position.set(x, y + half + .01, z); body.quaternion.setFromEuler(0, ry, 0);
    const it = { kind, k, mesh, body, y0: body.position.y, r: r ? s : Math.min(1.8, Math.hypot(...s) * .75), half: r ? [s, s, s] : s, hp: k.hp || 1, parts: slot.parts, paid: 0, dropped: false, dead: false, hurt: 0, home: body.position.clone(), ry0: ry };
    const bb = new T.Box3().setFromObject(mesh); it.rad = Math.hypot(...['x', 'y', 'z'].map((c) => Math.max(-bb.min[c], bb.max[c])));
    mesh.traverse((o) => { o.userData.item = it; });
    body.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v > 6 && this.live) sfx.thud(v, it.kind, it.body.position);
      if (it.hung) { if (v > 9 && this.live) it.kick = 1; } else if (this.live) this.hit(it, v);
    });
    this.world.addBody(body); body.sleep(); this.scene.add(mesh); items.push(it); this.sync(it); this.onSpawn?.(it); return it;
  }
  // gimmick 要用嘅嘢：未做嗰場戲之前打唔爛、推唔走，淨係搖兩搖
  pin(it) { it.guard = true; if (it.hung) return; const b = it.body; b.type = C.Body.STATIC; b.mass = 0; b.updateMassProperties(); b.velocity.setZero(); b.angularVelocity.setZero(); }
  unpin(it) { if (!it.guard) return; it.guard = false; if (it.hung || it.dead) return; const b = it.body; b.type = C.Body.DYNAMIC; b.mass = it.k.mass; b.updateMassProperties(); b.velocity.setZero(); b.angularVelocity.setZero(); b.sleep(); }
  hit(it, v) { if (it.guard) { if (it.k.brk && v >= it.k.brk && this.time - it.hurt > .8) { it.hurt = this.time; sfx.thud(v, it.kind, it.body.position); this.onGuard?.(it); } return; } if (!it.k.brk || it.dead || it.hung || it.rocket || v < it.k.brk || this.time - it.hurt < .35) return; if (this.onRocket && (it.kind === 'cola' || it.kind === 'exting')) return this.onRocket(it); it.hurt = this.time; if (--it.hp <= 0) { it.dead = true; this.queue.push(it); } else { sfx.crash(it.kind, it.body.position); this.shatter(it, 4); if (it.kind === 'tv') tvHurt(); } }
  sync(it) { it.mesh.position.copy(it.body.position); it.mesh.quaternion.copy(it.body.quaternion); it.mesh.updateMatrixWorld(true); }
  // 屋企人出手直接打中
  // 阿爸掟出嚟嘅拖鞋：真係一件物理物件，撞到乜就郁乜
  throwShoe(pos, vel) {
    if (shoes.length > 9) { const o = shoes.shift(); this.scene.remove(o.mesh); this.world.removeBody(o.body); }
    const mesh = shoeMesh(); this.scene.add(mesh); const body = new C.Body({ mass: .9, material: this.m, collisionFilterGroup: 2, collisionFilterMask: 1 | 2, shape: new C.Box(new C.Vec3(.5, .22, 1.15)), angularDamping: .25, allowSleep: true, sleepSpeedLimit: .8, sleepTimeLimit: .4 });
    body.position.set(pos.x, pos.y, pos.z); body.velocity.set(vel.x, vel.y, vel.z); body.quaternion.setFromEuler(0, Math.atan2(-vel.x, -vel.z), 0); body.angularVelocity.set(13, 2, 0); body.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 12) sfx.smack(body.position); s.hot = false; });
    const s = { mesh, body, prev: pos.clone(), hot: true, age: 0 }; this.world.addBody(body); shoes.push(s);
  }
  strike(it, v, speed) { if (it.guard) return this.hit(it, speed); if (it.hung) { if (speed > 8 || v.length() > 14) this.release(it, v); return; } it.body.wakeUp(); it.body.velocity.vadd(new C.Vec3(v.x, v.y, v.z), it.body.velocity); it.body.angularVelocity.set((Math.random() - .5) * 14, (Math.random() - .5) * 10, (Math.random() - .5) * 14); this.hit(it, speed); if (it.kind === 'remote') tvNext(); }
  shatter(it, n) {
    const p = it.body.position, v = it.body.velocity, h = it.half, big = Math.min(1.1, Math.cbrt(h[0] * h[1] * h[2]) * .55);
    for (let i = 0; i < n; i++) {
      const s = big * (.5 + Math.random() * .8), mesh = new T.Mesh(shardGeo, M(it.k.col ?? 0xffffff, { flatShading: true })); mesh.scale.setScalar(s); mesh.castShadow = true;
      const b = new C.Body({ mass: .1, material: this.m, collisionFilterGroup: 8, collisionFilterMask: 1, shape: new C.Sphere(s * .38), angularDamping: .5, linearDamping: .1 });
      b.position.set(p.x + (Math.random() - .5) * h[0] * 1.6, Math.max(.4, p.y + (Math.random() - .5) * h[1] * 1.6), p.z + (Math.random() - .5) * h[2] * 1.6);
      b.velocity.set(v.x * .4 + (Math.random() - .5) * 18, Math.abs(v.y) * .15 + Math.random() * 14, v.z * .4 + (Math.random() - .5) * 18); b.angularVelocity.set(Math.random() * 12, Math.random() * 12, 0);
      this.world.addBody(b); this.scene.add(mesh); shards.push({ mesh, body: b, age: 0 });
    }
  }
  step(dt, time) {
    this.time = time;
    for (const it of this.queue.splice(0)) {
      this.shatter(it, it.k.n || (it.k.big || it.kind === 'tv' || it.kind === 'lamp' || it.kind === 'monitor' ? 16 : 9)); this.onBreak?.(it); this.world.removeBody(it.body); this.scene.remove(it.mesh); sfx.crash(it.kind, it.body.position);
      const gain = it.k.price - it.paid; it.paid = it.k.price; this.onDamage(it, gain, true);
    }
    for (const it of items) {
      if (it.dead) continue; const b = it.body;
      if (b.sleepState !== C.Body.SLEEPING) {
        const v = b.velocity.length(); if (v > 60) b.velocity.scale(60 / v, b.velocity);
        if (b.position.y < -1 || b.position.y > (DEF ? DEF.height : 27) || roomOf(b.position.x, b.position.z) < 0) { b.position.copy(it.ok || it.home); b.velocity.setZero(); } else it.ok = (it.ok || new C.Vec3()).copy(b.position);
        this.sync(it);
      }
      const tipped = it.kind === 'stool' || it.kind === 'lamp' ? Math.abs(it.mesh.matrixWorld.elements[5]) < .5 : it.y0 - b.position.y > 2.4;
      if (this.live && !it.dropped && tipped) { it.dropped = true; it.paid = Math.max(1, Math.round(it.k.price * CFG.dropShare)); this.onDamage(it, it.paid, false); }
    }
    for (const s of shoes) { s.age += dt; s.mesh.position.copy(s.body.position); s.mesh.quaternion.copy(s.body.quaternion); }
    let n = 0; for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]; if (!s.body) continue; n++; s.age += dt; s.mesh.position.copy(s.body.position); s.mesh.quaternion.copy(s.body.quaternion);
      if ((s.age > .8 && s.body.velocity.lengthSquared() < .5) || s.age > 6 || n > (LITE ? 32 : CFG.maxShards)) { this.world.removeBody(s.body); s.body = null; if (n > CFG.maxShards) s.mesh.position.y = .2; }
    }
  }
}
