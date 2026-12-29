// 將 people.js 隻公仔嘅關節，每格搬落擬真人物度。碰撞、判定、動作時間全部照舊
import * as T from '../vendor/three.module.js';
import { loadHuman } from './human.js';
import { castWear } from './cast.js';
import { ACTS } from '../js/acts.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), X = V(1, 0, 0), UP = V(0, 1, 0), cl = (v, a, b) => Math.max(a, Math.min(b, v)), HOT = new T.Color(0xe8513a), WHITE = new T.Color(1, 1, 1);
const SPINE = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
export async function dress(p) { // p：Person
  const h = await loadHuman(p.id), { rest, idx, bones } = h, B = (n) => bones[idx[n]], keep = new Set([p.swat, p.shoe, ...Object.values(p.props)].filter(Boolean).flatMap((o) => { const L = []; o.traverse((q) => L.push(q)); return L; })), sole = p.legs.map((l) => l.sole);
  p.rig.traverse((o) => { if (o.isMesh && !keep.has(o)) o.layers.set(7); }); p.g.add(h.rig); // 舊公仔仲喺度計位，只係唔畫
  // 每條骨：靜止方向；世界（相對 g）位同轉向
  const P = {}, W = {}, par = {}; for (const b of bones) { P[b.name] = V(); W[b.name] = new T.Quaternion(); par[b.name] = b.parent?.isBone ? b.parent.name : null; }
  const place = (n) => { const q = par[n]; if (q) P[n].copy(rest[n]).sub(rest[q]).applyQuaternion(W[q]).add(P[q]); }, dir = (a, b) => rest[b].clone().sub(rest[a]).normalize();
  const sides = ['R', 'L'].map((s) => { // 右手行先，同 people.js 一致
    const u = 'upperarm01.' + s, f = 'lowerarm01.' + s, w = 'wrist.' + s, th = 'upperleg01.' + s, sh = 'lowerleg01.' + s, ft = 'foot.' + s, knuckles = [2, 3, 4, 5].map((i) => `finger${i}-1.${s}`), across = rest[knuckles[3]].clone().sub(rest[knuckles[0]]).normalize(), fwd = rest[knuckles[1]].clone().sub(rest[w]).normalize();
    return { s, u, f, w, th, sh, ft, cla: 'clavicle.' + s, ud: dir(u, f), fd: dir(f, w), ul: rest[u].distanceTo(rest[f]), fl: rest[f].distanceTo(rest[w]), td: dir(th, sh), sd: dir(sh, ft), tl: rest[th].distanceTo(rest[sh]), sl: rest[sh].distanceTo(rest[ft]), across, fwd, hd: fwd, sign: s === 'R' ? 1 : -1 };
  });
  // 手指屈曲軸：指骨方向 × 掌心方向
  for (const S of sides) S.palm = V().crossVectors(S.across, S.fwd).multiplyScalar(-S.sign).normalize();
  const hipY = rest.root.y, ankleY = rest['foot.R'].y, headR = .98 * h.H / 15.7;
  const slip = sole.map((m) => { const k = new T.Group(); m.parent.updateWorldMatrix(true, false); for (const q of m.parent.children) if (q === m || q.geometry?.type !== 'x' && q.material === m.material) { const c = new T.Mesh(q.geometry, q.material); c.position.copy(q.position); c.position.y += 3.28; c.castShadow = true; k.add(c); } return k; });
  if (!p.F) sides.forEach((S, i) => { const k = slip[S.s === 'R' ? 1 : 0], foot = rest[S.ft], o = B(S.ft); o.add(k); k.position.set((S.sign * .02), -foot.y + .11, -.28); k.scale.set(.92, .85, 1.12); k.rotation.y = -S.sign * .12; });
  const eye = V().addVectors(h.meshes.find((m) => m.name === 'eyes').geometry.boundingBox?.getCenter(V()) ?? (() => { const g = h.meshes.find((m) => m.name === 'eyes').geometry; g.computeBoundingBox(); return g.boundingBox.getCenter(V()); })(), V()), eb = h.meshes.find((m) => m.name === 'eyes').geometry.boundingBox, ex = (eb.max.x - eb.min.x) / 2 - .16, H = B('head'), onHead = (m, x, y, z) => { m.position.set(x, y, z).sub(rest.head); m.castShadow = true; H.add(m); return m; };
  if (p.F) castWear(h); else if (p.kind !== 'mum') { // 眼鏡：幼框＋真透明鏡片
    const f = h.mats.frame, r = p.kind === 'girl' ? .27 : .25, z = eb.min.z - .16, lens = new T.MeshStandardMaterial({ color: 0xdfeaf0, transparent: true, opacity: .13, roughness: .03, metalness: .2, envMapIntensity: 2, depthWrite: false }), sh = p.kind === 'girl' ? [1, 1] : [1.12, .78];
    for (const s of [-1, 1]) { const o = onHead(new T.Mesh(new T.TorusGeometry(r, .022, 8, 36), f), s * ex, eye.y - .02, z); o.scale.set(...sh, 1); o.rotation.y = s * -.1; const l = onHead(new T.Mesh(new T.CircleGeometry(r, 28), lens), s * ex, eye.y - .02, z); l.scale.set(...sh, 1); l.rotation.y = Math.PI + s * -.1; l.castShadow = false; const a = V(s * (ex + r * sh[0]), eye.y + .04, z + .02), b = V(s * .84 * headR, eye.y + .06, z + 1.12), t = onHead(new T.Mesh(new T.CylinderGeometry(.02, .02, a.distanceTo(b), 6), f), ...a.clone().add(b).multiplyScalar(.5)); t.quaternion.setFromUnitVectors(UP, b.sub(a).normalize()); }
    const br = onHead(new T.Mesh(new T.CylinderGeometry(.02, .02, (ex - r * sh[0]) * 2, 6), f), 0, eye.y + .03, z - .01); br.rotation.z = Math.PI / 2;
  } else { // 髮捲：沿住頭髮表面排三行
    const g = h.meshes.find((m) => m.name === 'hair').geometry.attributes.position, c = V(0, eye.y + .25, eye.z + .85), pts = []; for (let i = 0; i < g.count; i++) pts.push(V().fromBufferAttribute(g, i).sub(c)); const cols = [0xf06a9b, 0x59bcc6].map((x) => new T.MeshStandardMaterial({ color: x, roughness: .45 }));
    for (const [n, tilt] of [[4, -.62], [5, .05], [4, .72]]) for (let i = 0; i < n; i++) { const a = -1.05 + i / (n - 1) * 2.1, d = V(Math.sin(a), Math.cos(a) * Math.cos(tilt), Math.sin(tilt) * Math.cos(a * .6)).normalize(); let m = 0; for (const q of pts) { const l = q.length(); if (q.dot(d) > l * .96) m = Math.max(m, q.dot(d)); } const o = onHead(new T.Mesh(new T.CylinderGeometry(.17, .17, .52, 16, 1, true), cols[(i + n) % 2]), ...c.clone().addScaledVector(d, m + .07)); o.material.side = T.DoubleSide; o.quaternion.setFromUnitVectors(UP, V(d.y, -d.x, 0).normalize()); for (let k = -1; k < 2; k++) { const t = new T.Mesh(new T.TorusGeometry(.178, .018, 5, 16), o.material); t.position.y = k * .22; t.rotation.x = Math.PI / 2; o.add(t); } }
  }
  const tint = h.mats.skin.color.clone(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), inv = new T.Matrix4(), I = new T.Quaternion(), v1 = V(), v2 = V(), v3 = V(); const seed = (p.id.length * 1.7 + p.id.charCodeAt(0)) % 6.28; let shift = 0; const sp = V(), sv = V(), sl = new Map(); let grip = [.4, .4], blink = 1, last = 0, twist = 0, bend = 0, lunge = V();
  // 兩節 IK：畀返中間關節位
  const mid = (a, b, l1, l2, pole, out) => { const d = cl(a.distanceTo(b), Math.abs(l1 - l2) + .02, l1 + l2 - .01), u = v1.copy(b).sub(a).normalize(), ca = (d * d + l1 * l1 - l2 * l2) / (2 * d * l1), pp = v2.copy(pole).addScaledVector(u, -pole.dot(u)).normalize(); return out.copy(a).addScaledVector(u, l1 * ca).addScaledVector(pp, l1 * Math.sqrt(Math.max(0, 1 - ca * ca))); };
  const aim = (n, restDir, want, base) => { v3.copy(restDir).applyQuaternion(base); W[n].setFromUnitVectors(v3, want).multiply(base); };
  const spine = (rx, ry, rz) => { q1.setFromEuler(new T.Euler(rx / 5, ry / 5, rz / 5)); let prev = W.root; for (const n of SPINE) { place(n); W[n].copy(prev).multiply(q1); prev = W[n]; } };
  h.short = 0; h.p = p;
  h.update = () => {
    if (!p.rig.visible) return; const g = p.g, now = p.clock, dt = cl(now - last, 0, .1); last = now; g.updateMatrix(); inv.copy(g.matrix).invert();
    const st = p.spot?.hip ? p.sit : 0, dn = cl((p.drop || 0) / 5.1, 0, 1), k = Math.max(cl(st, 0, 1), dn), lean = p.torso.rotation.x;
    // 盆骨：企嘅時候用真人身高，坐低／瞓低就跟公仔個盆骨
    P.root.copy(rest.root); P.root.y = T.MathUtils.lerp(hipY, 6.4 + (rest.root.y - rest['upperleg01.R'].y) + .25, k); P.root.z = rest.root.z + T.MathUtils.lerp(-lean * -.9, .1, k); W.root.setFromAxisAngle(X, lean * .22 * (1 - k) + (st ? .12 * k : 0));
    // 腳
    const knees = {}, ankles = {}; let low = 1e9;
    for (const S of sides) { place(S.th); const l = p.legs[S.s === 'R' ? 1 : 0], a = l.rotation.x, b = l.knee.rotation.x, ank = V(0, 0, 0); ank.copy(S.td).multiplyScalar(S.tl).applyAxisAngle(X, a); ank.add(v1.copy(S.sd).multiplyScalar(S.sl).applyAxisAngle(X, a + b)).add(P[S.th]); const pup = V(0, -2.62, 0).applyEuler(l.knee.rotation).add(V(0, -3, 0)).applyEuler(l.rotation).add(l.position); pup.x *= 1.15; if (!dn) pup.y = Math.max(pup.y, ankleY + (p.spot?.hip ? -g.position.y : 0)); ank.lerp(pup, k); ankles[S.s] = ank; low = Math.min(low, ank.y); }
    const walk = cl((p.vel || 0) / 3, 0, 1), still = p.F ? (1 - k) * (1 - walk) : 0, ph = p.clock * .42 + seed, sq = Math.tanh(Math.sin(ph) * 4) * still; shift += (sq - shift) * Math.min(1, dt * 3);
    if (k < 1) { const dy = (ankleY + Math.min(0, p.base ? 0 : 0) - low) * (1 - k); P.root.y += dy; for (const S of sides) { place(S.th); ankles[S.s].y += dy; } } if (Math.abs(shift) > .01) { P.root.x += shift * .34; P.root.y -= Math.abs(shift) * .05; W.root.multiply(q2.setFromEuler(new T.Euler(0, shift * .07, -shift * .06))); }
    // 上身：先跟公仔彎，掂唔到隻手就再彎多啲、側埋去
    const hand = [0, 1].map((i) => p.hands[i].position.clone().applyMatrix4(inv)), stick = p.swat.visible || p.shoe?.visible; if (p.swat.visible) hand[0].add(v1.copy(UP).applyQuaternion(p.hands[0].quaternion).applyQuaternion(q2.copy(g.quaternion).invert()).multiplyScalar(.5));
    let tx = 0, ty = -shift * .1, tz = shift * .11 + (p.F ? Math.sin(p.clock * 1.7 + seed) * .012 : 0); const base = P.root.clone(); lunge.set(0, 0, 0);
    for (let it = 0; it < 6; it++) {
      P.root.copy(base).add(lunge); spine(lean * .8 + tx, ty, tz); W['clavicle.R'].copy(W.spine01); W['clavicle.L'].copy(W.spine01); let gx = 0, gy = 0, gz = 0, far = 0;
      for (const [i, S] of sides.entries()) { place(S.cla); place(S.u); const d = hand[i].clone().sub(P[S.u]), miss = d.length() - (S.ul + S.fl) * .985; if (miss <= 0) continue; const u = d.normalize(), w = i ? .5 : 1; far = Math.max(far, miss * w); gx += -u.z * -miss * w / 4.2; gz += -u.x * miss * w / 5; gy += S.sign * -u.z * miss * w / 2.4; lunge.addScaledVector(V(u.x, Math.min(0, u.y) * 1.1, u.z), miss * .3 * (1 - k)); }
      if (!far) break; tx = cl(tx + gx, -1.05, .3); ty = cl(ty + gy, -.6, .6); tz = cl(tz + gz, -.4, .4); if (lunge.length() > 2.8) lunge.setLength(2.8);
    }
    // 腳喺盆骨移完之後先計
    for (const S of sides) { place(S.th); const kn = mid(P[S.th], ankles[S.s], S.tl, S.sl, V(S.sign * .12, dn ? 1 : .25, -1), knees[S.s] = V()); aim(S.th, S.td, v3.clone().copy(kn).sub(P[S.th]).normalize(), W.root); place(S.sh); aim(S.sh, S.sd, ankles[S.s].clone().sub(P[S.sh]).normalize(), W[S.th]); place(S.ft); q1.identity(); W[S.ft].copy(q1).slerp(q2.copy(W[S.sh]).multiply(q1), dn ? .9 : .28 * (1 - k)); const toe = Math.max(0, P[S.ft].y - ankleY) * .22 * (1 - k); if (toe > .01 && !dn) W[S.ft].premultiply(q2.setFromAxisAngle(X, -Math.min(.7, toe))); }
    // 頸同頭
    q1.setFromAxisAngle(X, lean); q2.setFromEuler(p.head.rotation); const face = q1.clone().multiply(q2); place('neck01'); W.neck01.copy(W.spine01).slerp(face, .5); place('head'); W.head.copy(face);
    // 手
    h.short = 0;
    for (const [i, S] of sides.entries()) {
      const L = hand[i], a = P[S.u], el = p.elbows[i].position.clone().applyMatrix4(inv), d = L.distanceTo(a), full = S.ul + S.fl, s = cl(d / (full * .995), 1, 1.14); h.short = Math.max(h.short, d - full * s); if (d > full * s) L.sub(a).setLength(full * s * .998).add(a);
      const pole = el.sub(a.clone().add(L).multiplyScalar(.5)); if (pole.lengthSq() < .02) pole.set(S.sign, -1, .3); pole.y -= .4; const e = mid(a, L, S.ul * s, S.fl * s, pole, V()); aim(S.u, S.ud, e.clone().sub(a).normalize(), W[S.cla]); P[S.f].copy(e); aim(S.f, S.fd, L.clone().sub(e).normalize(), W[S.u]); P[S.w].copy(L);
      const fore = v3.copy(L).sub(e).normalize().clone(), to = i === 0 && stick ? v1.copy(UP).applyQuaternion(p.hands[0].quaternion).applyQuaternion(q2.copy(g.quaternion).invert()).clone().lerp(fore, .3).normalize() : fore; aim(S.w, S.hd, to, W[S.f]);
      const busy = !p.armed, want = i === 0 && stick ? 1 : busy && p.sit > .5 && (p.F ? ACTS[p.spot.act]?.grip : ['pad', 'paper', 'stir', 'brush'].includes(p.spot.act)) ? .95 : p.flail > .3 ? .12 : .35; grip[i] += (want - grip[i]) * Math.min(1, dt * 12 + .02);
      for (let f = 1; f < 6; f++) for (let j = 1; j < 3; j++) { const n = `finger${f}-${j}.${S.s}`; q1.setFromAxisAngle(f === 1 ? S.fwd : S.across, (f === 1 ? .5 : 1) * grip[i] * (j === 1 ? 1.15 : 1.35) * -S.sign * (f === 1 ? 1 : 1) * S.curl); W[n].copy(W[par[n]]).multiply(q1); place(n); }
    }
    if (p.shoe?.visible) p.shoe.position.copy(P['wrist.R']).addScaledVector(v3.copy(sides[0].hd).applyQuaternion(W['wrist.R']), .75).applyMatrix4(g.matrix); // 隻拖鞋跟真人隻手
    for (const b of bones) { const n = b.name, q = par[n]; if (q) { q1.copy(W[q]).invert(); b.quaternion.copy(q1).multiply(W[n]); b.position.copy(P[n]).sub(P[q]).applyQuaternion(q1); } else { b.quaternion.copy(W[n]); b.position.copy(P[n]); } }
    // 身上會擺嘅嘢：慢半拍、永遠想垂直
    if (h.sway?.length && dt > 0) for (const s of h.sway) { sp.copy(s.o.position).applyQuaternion(W[s.bone]).add(P[s.bone]).applyMatrix4(g.matrix); const was = sl.get(s) || sl.set(s, sp.clone()).get(s); sv.copy(sp).sub(was).divideScalar(dt); was.copy(sp); if (sv.lengthSq() > 3600) sv.set(0, 0, 0); q2.copy(g.quaternion).invert(); sv.applyQuaternion(q2); const tx2 = cl(sv.z * -.035 * s.s, -.9, .9), tz2 = cl(sv.x * .035 * s.s, -.7, .7), n = Math.max(1, Math.ceil(dt / .02)), e = dt / n; for (let i = 0; i < n; i++) { s.vx += ((tx2 - s.x) * 46 - s.vx * 6.5) * e; s.vz += ((tz2 - s.z) * 46 - s.vz * 6.5) * e; s.x += s.vx * e; s.z += s.vz * e; } if (s.bone === 'head') s.x = Math.max(-.12, s.x); else s.x = Math.min(.1, s.x); s.o.quaternion.copy(W[s.bone]).invert().multiply(q2.setFromEuler(new T.Euler(s.x, 0, s.z))); }
    // 表情
    const faint = p.state === 'faint'; blink -= dt; if (blink < -.14) blink = 1.5 + Math.random() * 3.5; const R = p.rage / 100; h.morph('open', cl((p.mouth.scale.y - .22) / 1.3, 0, .64)); h.morph('shut', faint ? 1 : p.nod ? .8 : blink < 0 ? 1 - Math.abs(blink + .07) / .07 : 0); { const m = h.mood || {}, q = faint ? 0 : cl(1 - p.flail * 1.6 - (p.gape > .7 ? 1 : 0), 0, 1), c = p.cine; h.morph('up', cl(Math.max(p.flail * 1.1, (m.up || 0) * q, c ? (c.gape > .7 ? 1 : c.wide || 0) : 0), 0, 1)); h.morph('mad', cl(Math.max(R * 1.3 - p.flail, (m.mad || 0) * q), 0, 1)); if (p.F) for (const k of ['smile', 'worry', 'sleepy']) h.morph(k, (m[k] || 0) * q * (R > .3 ? .3 : 1)); if (p.F && p.spot?.act === 'sleep' && !p.armed && p.sit > .8) h.morph('shut', 1); } h.mats.skin.color.copy(tint).lerp(HOT, R * .32);
  };
  // 屈手指方向：試一次，指尖要向掌心嗰邊
  for (const S of sides) { S.curl = 1; const n = `finger3-1.${S.s}`, t = `finger3-2.${S.s}`, d = rest[t].clone().sub(rest[n]); q1.setFromAxisAngle(S.across, -S.sign * .6); const m = d.clone().applyQuaternion(q1).sub(d), body = V(-S.sign, 0, .0).addScaledVector(UP, -.4); if (m.dot(body) < 0) S.curl = -1; }
  return h;
}
