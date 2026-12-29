// 生蛋：一個卵鞘，幾秒後爆出一竇細曱甴。佢哋自己揀目標：跳上枱面推跌嘢，或者圍住人隻腳轉
import * as T from '../vendor/three.module.js';
import { mat, ball, cyl, at, LITE } from './kit.js';
import { boxes, sweep } from './room.js';
import { roomOf, findPath } from './nav.js';
import { CFG } from './config.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), R = Math.random, r0 = .17;
// 幾件唔同色嘅細件併做一個 mesh，一隻細曱甴只使畫一次
function paint(list) {
  const P = [], N = [], C = [], c = new T.Color(); for (const [g0, col] of list) { const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count; c.setHex(col); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) C.push(c.r, c.g, c.b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}
const babyGeo = () => {
  const L = [[at(ball(.3, 12, 8), 0, 0, .12, 0, 0, 0, [1, .55, 1.6]), 0xb06a2c], [at(ball(.29, 12, 8), 0, .07, .2, 0, 0, 0, [.98, .5, 1.45]), 0x9a5320], [at(ball(.25, 12, 8), 0, .05, -.4, 0, 0, 0, [1.05, .7, .85]), 0x7a3d16]];
  for (const s of [-1, 1]) { L.push([at(ball(.15, 10, 8), s * .14, .2, -.55), 0xffffff], [at(ball(.075, 8, 6), s * .16, .22, -.68), 0x0c0704]); for (let i = 0; i < 3; i++) L.push([at(cyl(.014, .03, .5, 5), s * .42, -.06, -.28 + i * .28, (i - 1) * .5, 0, s * 1.25), 0x3a1c0a]); L.push([at(cyl(.008, .014, .7, 4), s * .2, .25, -.92, -1.1, 0, -s * .45), 0x3a1c0a]); }
  return paint(L);
};
const eggGeo = () => { const L = [[at(ball(.3, 20, 14), 0, 0, 0, 0, 0, 0, [.72, .8, 1.55]), 0x6b2f12]]; for (let i = 0; i < 9; i++) L.push([at(new T.TorusGeometry(.225 * Math.sqrt(Math.max(.08, 1 - ((i - 4) / 4.7) ** 2)), .022, 5, 14), 0, 0, (i - 4) * .1, 0, 0, 0, [1, 1.1, 1]), 0x8f4a1e]); L.push([at(ball(.07, 8, 6), 0, .24, 0, 0, 0, 0, [.8, .7, 5.5]), 0xb5692e]); return paint(L); };

export function makeBrood(X) { // X：scene, items, sys, sfx, here, shock, puff, note, hatched, squish
  const { scene, items, sys, sfx } = X, C = CFG.brood, MAX = LITE ? C.lite * 2 : C.max * 2, skin = mat(0xffffff, { vertexColors: true, roughness: .38, side: T.FrontSide });
  const bg = babyGeo(), eg = eggGeo(), mk = (g) => { const m = new T.Mesh(g, skin); m.castShadow = !LITE; m.receiveShadow = false; m.visible = false; scene.add(m); return m; };
  const pool = Array.from({ length: MAX }, () => mk(bg)), eggM = [mk(eg), mk(eg)]; let live = [], eggs = [], pathed = 0, half = 0, odd = false; const at0 = V();
  // 腳下最近嗰塊實嘢
  const under = (p) => { let y = 0; for (const b of boxes) if (p.x > b.min[0] - .1 && p.x < b.max[0] + .1 && p.z > b.min[2] - .1 && p.z < b.max[2] + .1 && b.max[1] <= p.y + .35 && b.max[1] > y) y = b.max[1]; return y; };
  const near = (b, d) => b.pos.distanceTo(d);
  function leap(b, to, t) { b.mode = 'air'; b.vel.set((to.x - b.pos.x) / t, (to.y - b.pos.y) / t + CFG.gravity * t / 2, (to.z - b.pos.z) / t); b.air = 0; }
  function arcClear(b, to) { const m = b.pos.clone().lerp(to, .5).setY(Math.max(b.pos.y, to.y) + 1.4); return sweep(b.pos, m, .05) > .98 && sweep(m, to, .05) > .9; }
  function choose(b) {
    b.goal = b.who = null; b.path = []; b.think = 2.4 + R(); const rm = roomOf(b.pos.x, b.pos.z);
    const men = X.here().filter((p) => p.active && !p.cine && !['faint', 'stare'].includes(p.state) && Math.hypot(p.pos.x - b.pos.x, p.pos.z - b.pos.z) < 34).sort((p, q) => p.pos.distanceTo(b.pos) - q.pos.distanceTo(b.pos));
    if (men.length && R() < (b.hits >= C.hits ? 1 : C.people) && b.pos.y < 1) { b.who = men[Math.min(men.length - 1, R() * 2 | 0)]; return; }
    if (b.hits < C.hits) { const L = []; for (const it of items) { if (it.dead || it.hung || it.guard || it.k.mass > C.mass || it.babyT > b.now) continue; const p = it.mesh.position, d = p.distanceTo(b.pos); if (d < 36 && p.y < 15 && (roomOf(p.x, p.z) === rm || d < 12)) L.push([d + R() * 7, it]); } L.sort((p, q) => p[0] - q[0]); if (L.length) { b.goal = L[0][1]; b.tries++; b.goal.babyT = b.now + 2.5; return; } }
    b.who = men[0] || null; if (!b.who) b.roam = b.pos.clone().add(V((R() - .5) * 16, 0, (R() - .5) * 16));
  }
  function route(b, x, z) { if (pathed) return false; pathed = 1; b.path = findPath(b.pos.x, b.pos.z, x, z); b.pathT = .9 + R() * .5; return true; } // 每格最多幫一隻計路
  function bash(b, it) {
    const d = V(it.mesh.position.x - b.from.x, 0, it.mesh.position.z - b.from.z); if (d.lengthSq() < .01) d.set(R() - .5, 0, R() - .5); d.normalize(); const k = 15 / (1 + it.k.mass * .55);
    it.by = b.now; b.hits++; sfx.thud(9, it.kind, it.mesh.position); sys.strike(it, d.multiplyScalar(k).add(V(0, 3.5, 0)), 17); b.vel.copy(d).multiplyScalar(-.35).setY(9); b.mode = 'air'; b.air = .3; b.goal = null; b.think = .25;
  }
  const api = {
    get eggs() { return eggs.length; }, get count() { return live.length; }, list: () => live, sacs: () => eggs,
    lay(pos, normal, head) { const m = eggM.find((q) => !q.visible); if (!m) return false; m.visible = true; m.position.copy(pos).addScaledVector(normal, -.06); const f = head.clone().addScaledVector(normal, -head.dot(normal)); if (f.lengthSq() < .01) f.set(1, 0, 0); m.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(V(), f.normalize(), normal)); m.scale.setScalar(.1); eggs.push({ m, n: normal.clone(), t: C.wait, beat: 0 }); sfx.lay(pos); return true; },
    hatch(e) { const n = LITE ? C.lite : C.min + (R() * (C.max - C.min + 1) | 0); e.m.visible = false; const p = e.m.position.clone().addScaledVector(e.n, .25); X.puff(p); X.puff(p); sfx.hatch(p); let k = 0;
      for (const m of pool) { if (k >= n) break; if (m.visible) continue; m.visible = true; const a = k / n * 6.283 + R() * .4, s = 5 + R() * 5; live.push({ m, pos: p.clone(), vel: V(Math.cos(a) * s, 9 + R() * 8, Math.sin(a) * s).addScaledVector(e.n, e.n.y < .5 ? 7 : 0), from: p.clone(), dir: V(Math.cos(a), 0, Math.sin(a)), mode: 'air', air: 0, y: 0, life: C.life + R() * 3, size: .5 + R() * .14, ph: R() * 9, hits: 0, tries: 0, think: 0, pathT: 0, path: [], now: 0, sp: 12 + R() * 4 }); k++; }
      X.hatched(k); },
    step(dt, now) {
      if (LITE) { half += dt; if ((odd = !odd)) return; dt = half; half = 0; } // 手機：隔格先計，慳一半力
      pathed = 0;
      for (let i = eggs.length - 1; i >= 0; i--) { const e = eggs[i]; e.t -= dt; const k = 1 - e.t / C.wait, w = Math.max(0, k - .45) * 1.8; e.m.scale.setScalar(1.25 * Math.min(1, (C.wait - e.t) * 5) * (1 + Math.sin(e.t * 34) * .09 * w)); e.m.rotateZ(Math.sin(e.t * 41) * .1 * w); if ((e.beat -= dt) <= 0) { e.beat = Math.max(.16, .8 - k * .7); sfx.tick(e.m.position, k); } if (e.t <= 0) { eggs.splice(i, 1); api.hatch(e); } }
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i]; b.now = now; b.life -= dt; b.think -= dt; b.pathT -= dt; if (b.life <= 0) { b.m.visible = false; live.splice(i, 1); continue; }
        if (b.mode === 'air') {
          b.air += dt; b.vel.y -= CFG.gravity * dt; const nx = b.pos.clone().addScaledVector(b.vel, dt); if (sweep(b.pos, nx, .05) < 1 && b.vel.y > -6) { b.vel.x *= -.3; b.vel.z *= -.3; nx.x = b.pos.x; nx.z = b.pos.z; }
          if (b.goal && !b.goal.dead && b.air > .08 && nx.distanceTo(b.goal.mesh.position) < b.goal.r + .75) { bash(b, b.goal); continue; }
          const y = under(V(nx.x, Math.max(b.pos.y, nx.y), nx.z)); if (nx.y <= y + r0 && b.vel.y <= 0) { nx.y = y + r0; b.y = y; b.mode = 'run'; b.pathT = 0; if (b.goal && b.pos.y > 1) b.think = Math.min(b.think, .5); } if (nx.y < -2 || roomOf(nx.x, nx.z) < 0) { nx.x = b.pos.x; nx.z = b.pos.z; b.vel.x = b.vel.z = 0; if (nx.y < r0) { nx.y = r0; b.y = 0; b.mode = 'run'; } } b.pos.copy(nx); if (Math.hypot(b.vel.x, b.vel.z) > .5) b.dir.set(b.vel.x, 0, b.vel.z).normalize();
        } else {
          if (b.goal?.dead || b.think <= 0 && !b.who || b.who && (b.who.state === 'faint' || b.think < -3)) choose(b); const T0 = b.goal ? b.goal.mesh.position : b.who ? b.who.pos : b.roam || b.pos; let tx = T0.x, tz = T0.z; const d = Math.hypot(tx - b.pos.x, tz - b.pos.z), low = b.pos.y < 1;
          if (b.goal) { const up = T0.y - b.pos.y; if (d < 9 && d > .6 && up < 12 && (up > 1 || d < 3.4)) { const to = T0.clone().add(V(0, .1, 0)); if (arcClear(b, to)) { b.from.copy(b.pos); leap(b, to, .34 + Math.max(0, up) * .024 + d * .016); sfx.pip(b.pos); continue; } if ((b.miss = (b.miss || 0) + 1) > 24) { b.miss = 0; b.goal = null; b.think = 0; } } }
          else if (b.who && d < 3.2) { // 圍住隻腳轉
            const a = Math.atan2(b.pos.z - tz, b.pos.x - tx) + (i % 2 ? 1 : -1) * .9, r = 1.9 + Math.sin(b.ph + now * 3) * .6; tx += Math.cos(a) * r; tz += Math.sin(a) * r; if (!b.met || b.met !== b.who) { b.met = b.who; X.shock(b.who, C.scare); } if (now - (b.who.stompT || 0) > .55) { b.who.stompT = now; if (b.who.armed && R() < C.stomp) { b.m.visible = false; live.splice(i, 1); X.squish(b.pos, b.who); continue; } }
          }
          if (low && d > 4 && !(b.who && d < 3.2)) { if (b.pathT <= 0) route(b, tx, tz); while (b.path.length && Math.hypot(b.path[0][0] - b.pos.x, b.path[0][1] - b.pos.z) < .9) b.path.shift(); if (b.path.length) { tx = b.path[0][0]; tz = b.path[0][1]; } }
          const w = V(tx - b.pos.x, 0, tz - b.pos.z), l = w.length(); if (l > .05) w.divideScalar(l); const j = Math.sin(now * 9 + b.ph * 5) * .5; w.applyAxisAngle(UP, j); b.dir.lerp(w, 1 - Math.exp(-14 * dt)).normalize(); const nx = b.pos.clone().addScaledVector(b.dir, Math.min(b.sp, l * 8) * dt);
          if (sweep(V(b.pos.x, b.y + .5, b.pos.z), V(nx.x, b.y + .5, nx.z), .12) < 1) { b.stuck = (b.stuck || 0) + dt; b.dir.applyAxisAngle(UP, 1.2 * (i % 2 ? 1 : -1)); if (b.stuck > .5) { b.stuck = 0; b.pathT = 0; b.think = Math.min(b.think, .2); } } else if (roomOf(nx.x, nx.z) >= 0) { b.pos.x = nx.x; b.pos.z = nx.z; b.stuck = 0; }
          const y = under(b.pos); if (y < b.y - .4) { b.mode = 'air'; b.air = 0; b.vel.copy(b.dir).multiplyScalar(b.sp).setY(0); } else { b.y = y; b.pos.y = y + r0; }
        }
      }
    },
    draw(t, hide) { for (const e of eggs) e.m.visible = !hide; for (const b of live) { b.m.visible = !hide; if (hide) continue; const run = b.mode === 'run', s = b.size * Math.min(1, b.life * 2); at0.set(b.pos.x, b.pos.y + (run ? Math.abs(Math.sin(t * 31 + b.ph)) * .05 : 0), b.pos.z); if (LITE && b.m.position.distanceToSquared(at0) < 9) b.m.position.lerp(at0, .55); else b.m.position.copy(at0); b.m.rotation.set(run ? 0 : Math.max(-.9, Math.min(.9, b.vel.y * .05)), Math.atan2(-b.dir.x, -b.dir.z) + (run ? Math.sin(t * 38 + b.ph) * .2 : 0), 0); b.m.scale.setScalar(Math.max(.01, s)); } },
    meshes: () => [...live.map((b) => b.m), ...eggs.map((e) => e.m)],
    reset() { for (const m of [...pool, ...eggM]) m.visible = false; live = []; eggs = []; }
  };
  return api;
}
