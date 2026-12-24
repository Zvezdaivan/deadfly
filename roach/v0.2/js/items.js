import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG, KINDS } from './config.js';
import { LITE, M, rbox, at, merge } from './kit.js';
import { roomOf } from './nav.js';
import { BUILD } from './models.js';
import { tvReset, tvHurt, tvNext } from './tv.js';
import { sfx } from './audio.js';

const LAYOUT_ALL = [ // 種類, x, 承托面高度, z, 轉向
  ['rice', 11, 7.75, -.6], ['bun', 15.4, 7.75, -5.6], ['bowl', 9.4, 7.75, -5.8], ['bowl', 16.8, 7.75, -1], ['bowl', 13.2, 7.75, -7.2], ['glass', 9.2, 7.75, -2.8], ['glass', 17, 7.75, -3.6], ['glass', 13.8, 7.75, .9], ['vase', 13, 7.75, -3.4], ['apple', 11.6, 7.75, -5], ['orange', 15.2, 7.75, .6],
  ['stool', 13, 0, 5], ['stool', 5.6, 0, -6], ['stool', 13, 0, -11],
  ['tv', -20.4, 5, 2], ['clock', -19.6, 5, 9, Math.PI / 2],
  ['melon', -10.95, 3.75, 4], ['remote', -9.55, 3.75, .6, .4], ['glass', -12.75, 3.75, -1.4], ['apple', -9.15, 3.75, 5.8],
  ...Array.from({ length: 10 }, (_, i) => ['tile', -12.65 + (i % 5) * .62, 3.75, .6 + (i / 5 | 0) * .8]),
  ['statue', 13, 10, 15.8], ['incense', 13, 10, 14.2], ['orange', 11, 10, 14.7], ['orange', 15, 10, 14.7], ['apple', 11.4, 10, 16.2], ['vase', 9.7, 10, 14.8],
  ['vase', -17.4, 7, 16], ['frame', -14, 7, 16.2, Math.PI], ['pig', -11, 7, 15.8, .5],
  ['pig', 19, 16, -14.4, 2.4], ['lamp', 8, 0, -15.4],
  // 廚房（枱面 8.5）
  ['wok', 12.9, 9.05, 34.8, Math.PI], ['cooker', 20.6, 8.5, 34.4, -Math.PI / 2], ['thermos', 21.6, 8.5, 31], ['soy', 19.6, 8.5, 31.2], ['soy', 15.6, 8.5, 35.8], ['fish', 20.2, 8.5, 21.4, .4], ['banana', 20.8, 8.5, 23.8, 1], ['plate', 6.6, 8.5, 34.4], ['plate', 6.6, 8.79, 34.4], ['plate', 6.6, 9.08, 34.4], ['bowl', 16.8, 8.5, 34], ['bowl', 19.6, 8.5, 29.4], ['glass', 21.8, 8.5, 29],
  // 睡房
  ['monitor', -2.4, 7.45, 36], ['desklamp', -2.6, 7.45, 31.4, Math.PI], ['chips', -4.6, 7.45, 40.2, -Math.PI / 2], ['glass', -2.7, 7.45, 33.4], ['robot', -19.8, 13.8, 41.7], ['robot', -17.2, 13.8, 41.7, .3], ['robot', -14.6, 13.8, 41.7, -.3], ['frame', -20.6, 5.15, 28, .4],
  // 廁所
  ['cup', -31.6, 7.9, -16.6], ['cream', -27.5, 7.9, -16.6], ['cream', -28, 10.75, -17], ['cup', -31, 10.75, -17], ['dryer', -27.3, 7.9, -15, .8], ['shampoo', -40.6, 5.4, -9.6, Math.PI / 2], ['shampoo', -40.6, 5.4, -11, Math.PI / 2], ['duck', -38, 3.3, -10], ['duck', -35.4, 5.4, -9, 1.2], ['roll', -29.4, 8.7 - 0, -2], ['roll', -36, 8.2, -3.2], ['roll', -34.8, 8.2, -3.4]
];
const LAYOUT = LAYOUT_ALL.filter(([, x, , z]) => { const r = roomOf(x, z); return r === 0 || r === 3; });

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
  constructor(scene, world, m, onDamage) { Object.assign(this, { scene, world, m, onDamage }); this.queue = []; this.live = false; this.pool = []; } // pool：每局重用同一批模型，唔會愈玩愈食記憶體
  reset() {
    for (const i of items) { this.scene.remove(i.mesh); if (!i.dead) this.world.removeBody(i.body); } for (const s of shards) { this.scene.remove(s.mesh); if (s.body) this.world.removeBody(s.body); }
    for (const s of shoes) { this.scene.remove(s.mesh); this.world.removeBody(s.body); } items.length = shards.length = shoes.length = 0; this.queue.length = 0; this.live = false; tvReset();
    for (const [kind, x, y, z, ry = 0] of LAYOUT) this.spawn(kind, x, y, z, ry);
  }
  spawn(kind, x, y, z, ry) {
    const k = KINDS[kind], slot = this.pool[items.length] ??= (() => { const [mesh, s] = BUILD[kind](); mesh.visible = true; if (LITE) mesh.children.forEach((k, i) => { k.castShadow = i === 0; }); return { mesh, s, parts: partsOf(mesh) }; })(), { mesh, s } = slot, r = typeof s === 'number';
    const half = r ? s : s[1], body = new C.Body({ mass: k.mass, material: this.m, collisionFilterGroup: 2, collisionFilterMask: 1 | 2 | 4, linearDamping: .05, angularDamping: r ? .45 : .15, allowSleep: true, sleepSpeedLimit: .6, sleepTimeLimit: .4 });
    body.addShape(r ? new C.Sphere(s) : new C.Box(new C.Vec3(...s)));
    body.position.set(x, y + half + .01, z); body.quaternion.setFromEuler(0, ry, 0);
    const it = { kind, k, mesh, body, y0: body.position.y, r: r ? s : Math.min(1.8, Math.hypot(...s) * .75), half: r ? [s, s, s] : s, hp: k.hp || 1, parts: slot.parts, paid: 0, dropped: false, dead: false, hurt: 0, home: body.position.clone() };
    const bb = new T.Box3().setFromObject(mesh); it.rad = Math.hypot(...['x', 'y', 'z'].map((c) => Math.max(-bb.min[c], bb.max[c])));
    mesh.traverse((o) => { o.userData.item = it; });
    body.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v > 6 && this.live) sfx.thud(v, it.kind, it.body.position);
      if (this.live) this.hit(it, v);
    });
    this.world.addBody(body); body.sleep(); this.scene.add(mesh); items.push(it); this.sync(it); return it;
  }
  hit(it, v) { if (!it.k.brk || it.dead || v < it.k.brk || this.time - it.hurt < .35) return; it.hurt = this.time; if (--it.hp <= 0) { it.dead = true; this.queue.push(it); } else { sfx.crash(it.kind, it.body.position); this.shatter(it, 4); if (it.kind === 'tv') tvHurt(); } }
  sync(it) { it.mesh.position.copy(it.body.position); it.mesh.quaternion.copy(it.body.quaternion); it.mesh.updateMatrixWorld(true); }
  // 屋企人出手直接打中
  // 阿爸掟出嚟嘅拖鞋：真係一件物理物件，撞到乜就郁乜
  throwShoe(pos, vel) {
    if (shoes.length > 9) { const o = shoes.shift(); this.scene.remove(o.mesh); this.world.removeBody(o.body); }
    const mesh = shoeMesh(); this.scene.add(mesh); const body = new C.Body({ mass: .9, material: this.m, collisionFilterGroup: 2, collisionFilterMask: 1 | 2, shape: new C.Box(new C.Vec3(.5, .22, 1.15)), angularDamping: .25, allowSleep: true, sleepSpeedLimit: .8, sleepTimeLimit: .4 });
    body.position.set(pos.x, pos.y, pos.z); body.velocity.set(vel.x, vel.y, vel.z); body.quaternion.setFromEuler(0, Math.atan2(-vel.x, -vel.z), 0); body.angularVelocity.set(13, 2, 0); body.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > 12) sfx.smack(body.position); s.hot = false; });
    const s = { mesh, body, prev: pos.clone(), hot: true, age: 0 }; this.world.addBody(body); shoes.push(s);
  }
  strike(it, v, speed) { it.body.wakeUp(); it.body.velocity.vadd(new C.Vec3(v.x, v.y, v.z), it.body.velocity); it.body.angularVelocity.set((Math.random() - .5) * 14, (Math.random() - .5) * 10, (Math.random() - .5) * 14); this.hit(it, speed); if (it.kind === 'remote') tvNext(); }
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
      this.shatter(it, it.kind === 'tv' || it.kind === 'lamp' || it.kind === 'monitor' ? 16 : 9); this.world.removeBody(it.body); this.scene.remove(it.mesh); sfx.crash(it.kind, it.body.position);
      const gain = it.k.price - it.paid; it.paid = it.k.price; this.onDamage(it, gain, true);
    }
    for (const it of items) {
      if (it.dead) continue; const b = it.body;
      if (b.sleepState !== C.Body.SLEEPING) {
        const v = b.velocity.length(); if (v > 60) b.velocity.scale(60 / v, b.velocity);
        if (b.position.y < -1 || b.position.y > 27 || roomOf(b.position.x, b.position.z) < 0) { b.position.copy(it.ok || it.home); b.velocity.setZero(); } else it.ok = (it.ok || new C.Vec3()).copy(b.position);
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
