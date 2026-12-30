// 健身台：自動行位、自動做動作、火柴人示範。玩家跟住做，唔使撳掣
import * as THREE from 'three';
import { basis, setFingers } from './hands.js';
import { MOVES, N, HI, SAFE, WARM, READY, REST, COOL, BYE, QUIT, HALT, BACK, NIGHT, IDLE, OUTSIDE, TALLY } from './fitline.js';
const V3 = THREE.Vector3, cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = t => (t = cl(t, 0, 1), t * t * (3 - 2 * t)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// 位置：x、z、面向
const SPOT = { mid: [1.22, -.95, 0], bed: [1.04, -1.20, -Math.PI / 2], wall: [1.40, -1.60, -Math.PI / 2] };
// ---------- 第一身姿勢：以企位地面做原點，[右, 上, 前] ----------
// e 眼 a [俯仰, 側, 轉] s 膊頭相對眼 h 手 [腕位, 指尖方向, 掌心方向, 手踭方向, 屈指]；l 左手（唔寫＝同右手鏡射）
const DN = [[.27, .84, .06], [0, -1, .12], [-1, 0, 0], [.4, 0, -1], .35], FL = z => [[.23, .036, z], [-.08, 0, 1], [0, -1, 0], [1, .25, -.9], .03];
const POSES = {
  stand: { e: [0, 1.60, 0], a: [-.06, 0, 0], h: DN },
  mA: { e: [0, 1.625, 0], a: [-.05, .012, .02], h: [[.19, 1.36, .37], [-.25, .75, 1], [-1, .1, .2], [.4, -1, -.4], 1.1], l: [[.27, .92, -.12], [0, -.9, .3], [-1, 0, 0], [.4, 0, -1], 1.1] },
  mB: { e: [0, 1.625, 0], a: [-.05, -.012, -.02], h: [[.27, .92, -.12], [0, -.9, .3], [-1, 0, 0], [.4, 0, -1], 1.1], l: [[.19, 1.36, .37], [-.25, .75, 1], [-1, .1, .2], [.4, -1, -.4], 1.1] },
  sqU: { e: [0, 1.60, 0], a: [-.12, 0, 0], h: [[.16, 1.33, .50], [-.06, .05, 1], [-.15, -1, 0], [.6, -1, 0], .1] },
  sqD: { e: [0, 1.02, .08], a: [-.10, 0, 0], h: [[.16, .78, .58], [-.06, .05, 1], [-.15, -1, 0], [.6, -1, 0], .1] },
  jC: { e: [0, 1.60, 0], a: [-.03, 0, 0], h: DN },
  jM: { e: [0, 1.70, 0], a: [.12, 0, 0], h: [[.60, 1.50, .24], [1, .35, .35], [0, -.4, 1], [.3, -1, 0], .1] },
  jO: { e: [0, 1.60, 0], a: [.36, 0, 0], s: [.23, -.24, 0], h: [[.13, 1.90, .46], [-.35, 1, .10], [-1, -.2, .2], [1, .1, .1], .08] },
  cr: { e: [0, .74, .44], a: [-1.0, 0, 0], s: [.19, -.13, -.10], h: FL(.66) },
  hi: { e: [0, .64, .73], a: [-1.02, 0, 0], s: [.19, -.07, -.12], h: FL(.66) },
  lo: { e: [0, .30, .72], a: [-.86, 0, 0], s: [.19, -.05, -.16], h: FL(.66) },
  jump: { e: [0, 1.92, .02], a: [.34, 0, 0], s: [.23, -.24, 0], h: [[.17, 2.22, .48], [-.12, 1, .15], [-.6, -.1, 1], [1, .1, .1], .08] },
  pl: { e: [0, .44, .78], a: [-1.0, 0, 0], s: [.19, -.07, -.20], h: [[.15, .05, .84], [-.25, .02, 1], [-1, -.25, 0], [.1, -1, -.5], 1.25] },
  dU: { e: [0, 1.14, 0], a: [-.14, 0, .62], h: [[.29, .54, -.20], [0, -.35, .9], [0, -1, -.3], [.3, 0, -1], .7] },
  dD: { e: [0, .88, .05], a: [-.06, 0, .62], h: [[.29, .54, -.20], [0, -.35, .9], [0, -1, -.3], [.3, 0, -1], .7] },
  wU: { e: [0, 1.56, .02], a: [-.05, 0, 0], h: [[.22, 1.30, .555], [-.06, 1, 0], [0, 0, 1], [1, -.8, -.2], .03] },
  wD: { e: [0, 1.52, .31], a: [-.05, 0, 0], h: [[.22, 1.30, .555], [-.06, 1, 0], [0, 0, 1], [1, -.8, -.2], .03] },
  sU: { e: [0, 1.61, 0], a: [.44, 0, 0], s: [.23, -.24, 0], h: [[.085, 1.95, .46], [-.10, 1, .10], [-.9, -.2, .5], [1, .1, .1], .12] },
  sR: { e: [.14, 1.55, 0], a: [.38, -.24, 0], s: [.23, -.24, 0], h: [[.32, 1.86, .46], [.28, 1, .10], [-.9, -.2, .5], [1, .1, .1], .12], l: [[-.15, 1.92, .46], [-.45, 1, .10], [-.6, -.2, .7], [1, .1, .1], .12] },
  sL: { e: [-.14, 1.55, 0], a: [.38, .24, 0], s: [.23, -.24, 0], h: [[-.15, 1.92, .46], [-.45, 1, .10], [-.6, -.2, .7], [1, .1, .1], .12], l: [[.32, 1.86, .46], [.28, 1, .10], [-.9, -.2, .5], [1, .1, .1], .12] }
};
const vec = p => { const h = q => q.flat(); return [...p.e, ...p.a, ...(p.s || [.19, -.25, -.06]), ...h(p.h), ...h(p.l || p.h)]; }, VP = Object.fromEntries(Object.entries(POSES).map(([k, p]) => [k, vec(p)])); // 9 + 13×2
// ---------- 火柴人：[頭, 膊, 踭, 手, 髖, 膝, 腳]；第二邊唔寫＝一樣 ----------
const B = { st: [.02, 1.64, 0, 1.42, .02, 1.14, .05, .88, 0, .92, .03, .48, 0, .05] }, FIG = {
  mA: [[...B.st.slice(0, 4), .10, 1.18, .32, 1.34, 0, .92, .03, .48, 0, .05], [-.12, 1.18, -.10, .92, .36, .74, .28, .34]], mB: [[...B.st.slice(0, 4), -.12, 1.18, -.10, .92, 0, .92, .36, .74, .28, .34], [.10, 1.18, .32, 1.34, .03, .48, 0, .05]],
  stand: [B.st], sqU: [[.02, 1.64, 0, 1.42, .28, 1.42, .55, 1.44, 0, .92, .03, .48, 0, .05]], sqD: [[.12, 1.12, .02, .92, .29, .94, .56, .97, -.28, .50, .16, .46, 0, .05]],
  cr: [[.24, .92, .10, .74, .22, .45, .30, .05, -.26, .42, .14, .40, 0, .05]], hi: [[.48, .66, .28, .56, .30, .30, .30, .05, -.20, .40, -.60, .24, -.98, .06]], lo: [[.52, .27, .30, .22, .05, .26, .30, .05, -.20, .17, -.60, .12, -.98, .06]],
  jump: [[.04, 1.88, 0, 1.66, .08, 1.93, .06, 2.20, 0, 1.16, .02, .72, -.03, .30]], pl: [[.48, .42, .28, .33, .30, .05, .56, .05, -.20, .29, -.60, .19, -.98, .06]],
  dU: [[.04, 1.22, .02, 1.00, -.08, .77, -.04, .53, .10, .52, .52, .46, .58, .05]], dD: [[.08, .98, .05, .76, -.20, .74, -.04, .53, .12, .26, .54, .42, .58, .05]],
  wU: [[.10, 1.60, .06, 1.38, .34, 1.32, .60, 1.36, 0, .90, -.05, .47, -.10, .05]], wD: [[.36, 1.57, .30, 1.36, .40, 1.12, .60, 1.36, .12, .89, 0, .47, -.10, .05]]
}, FRONT = { jC: [0, 1.66, .17, 1.42, .23, 1.16, .24, .90, .09, .92, .09, .48, .08, .05, 0], jM: [0, 1.76, .17, 1.52, .44, 1.52, .70, 1.54, .09, 1.02, .16, .60, .22, .16, 0], jO: [0, 1.64, .17, 1.42, .32, 1.66, .10, 1.90, .09, .90, .22, .49, .36, .05, 0], sU: [0, 1.64, .16, 1.44, .22, 1.70, .06, 1.95, .09, .92, .09, .48, .08, .05, 0], sR: [0, 1.62, .16, 1.42, .22, 1.68, .06, 1.92, .09, .92, .09, .48, .08, .05, .34], sL: [0, 1.62, .16, 1.42, .22, 1.68, .06, 1.92, .09, .92, .09, .48, .08, .05, -.34] };
const fv = k => FRONT[k] || (([a, b]) => [...a, ...(b || [...a.slice(4, 8), ...a.slice(10, 14)])])(FIG[k] || FIG.stand);
// ---------- 動作時間表：[點, 姿勢, 提示, 聲] ----------
const K = {
  march: [[0, 'mA', '左', 'hi'], [.5, 'mB', '右', 'lo'], [1, 'mA']],
  push: [[0, 'hi', '落', 'lo'], [.42, 'lo', '推', 'hi'], [.52, 'lo'], [.88, 'hi'], [1, 'hi']],
  burpee: [[0, 'stand', '踎低撐地', 'lo'], [.17, 'cr', '踢腳', 'lo'], [.30, 'hi'], [.42, 'hi', '收腳', 'lo'], [.55, 'cr'], [.60, 'cr', '跳！', 'hi'], [.75, 'jump'], [.87, 'stand', '企定', 'land'], [1, 'stand']],
  jack: [[0, 'jC', '開', 'hi'], [.22, 'jM'], [.44, 'jO', '合', 'lo'], [.52, 'jO'], [.74, 'jM'], [.96, 'jC'], [1, 'jC']],
  squat: [[0, 'sqU', '坐低', 'lo'], [.44, 'sqD', '起身', 'hi'], [.54, 'sqD'], [.90, 'sqU'], [1, 'sqU']],
  dip: [[0, 'dU', '落', 'lo'], [.42, 'dD', '撐', 'hi'], [.52, 'dD'], [.88, 'dU'], [1, 'dU']],
  wall: [[0, 'wU', '埋去', 'lo'], [.42, 'wD', '推', 'hi'], [.52, 'wD'], [.88, 'wU'], [1, 'wU']],
  plank: [[0, 'pl', '頂住'], [1, 'pl']], st_up: [[0, 'sU', '拉長'], [1, 'sU']], st_r: [[0, 'sR', '側右'], [1, 'sR']], st_l: [[0, 'sL', '側左'], [1, 'sL']]
};
function at(k, u, f) { const L = K[k]; let i = 0; while (i < L.length - 2 && u >= L[i + 1][0]) i++; const a = f(L[i][1]), b = f(L[i + 1][1]), t = ss((u - L[i][0]) / (L[i + 1][0] - L[i][0])); return a.map((v, j) => v + (b[j] - v) * t); }
const bagsR = {}, draw1 = (k, a) => { if (!(bagsR[k] || []).length) bagsR[k] = a.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]); return bagsR[k].pop(); };

export function buildFit(C) { // C：主程式畀嘅功能
  const { P, cam, vm, hands, snd, radio, blob } = C, el = C.el, S = { on: false, act: false, pose: false, paused: false, up: 0, move: null, i: 0, n: 0 };
  let g = null, dt = 0, T = 0, cur = VP.stand.slice(), tgt = VP.stand.slice(), rate = 4, spot = SPOT.mid, tired = 0, seq = -1, arm = 0, res = 0, mode = '', sub = null, u = 0, cue = '', shoutN = 0, idleT = 0, why = '', beat = 0, total = 0, nagged = 0;
  // ---- 手臂：前臂同上臂兩節 ----
  const arms = ['R', 'L'].map(k => { const up = new THREE.Mesh(new THREE.CylinderGeometry(.060, .052, 1, 28, 1, true), hands.cloth), el2 = new THREE.Mesh(new THREE.SphereGeometry(.0535, 20, 14), hands.cloth), fo = new THREE.Mesh(hands[k].arm.children[1].geometry, hands.cloth); up.geometry.translate(0, .5, 0); const a = { k, up, el: el2, fo, sh: blob() }; for (const m of [up, el2, fo]) { m.visible = false; m.frustumCulled = false; vm.add(m); } return a; });
  const mI = new THREE.Matrix4(), qI = new THREE.Quaternion(), W = new V3(), Sh = new V3(), Pd = new V3(), El = new V3(), F = new V3(), A = new V3(), Dv = new V3(), Yx = new V3(0, 1, 0), Zx = new V3(0, 0, 1);
  const world = (o, x, y, z) => { const [sx, sz, a] = spot, c = Math.cos(a), s = Math.sin(a); return o.set(sx + x * c - z * s, y, sz - x * s - z * c); }, dir = (o, x, y, z) => { const a = spot[2], c = Math.cos(a), s = Math.sin(a); return o.set(x * c - z * s, y, -x * s - z * c); };
  function camera() { const c = cur, sh = tired * (S.move && MOVES[S.move].hold ? .0035 : .0018) * (C.calm ? 0 : 1), br = Math.sin(T * (2.2 + tired * 2)) * (.004 + tired * .007), k = C.calm ? .7 : 1; world(cam.position, c[0], c[1] + br + Math.sin(T * 31) * sh, c[2]); cam.rotation.set(c[3] * k + Math.sin(T * 27) * sh, spot[2] + c[5], c[4] * k); P.pitch = c[3]; P.yaw = spot[2]; }
  function show(v) { for (const k of ['R', 'L']) { hands[k].arm.children[1].visible = !v; if (v) hands[k].ext.visible = false; } for (const a of arms) { a.up.visible = a.el.visible = a.fo.visible = v; a.sh.visible = false; } }
  function handsStep() { vm.rotation.set(0, 0, 0); cam.updateMatrixWorld(); mI.copy(cam.matrixWorld).invert(); qI.setFromRotationMatrix(mI); const L1 = .29, L2 = .27; for (const a of arms) { const sd = a.k === 'R' ? 1 : -1, o = a.k === 'R' ? 9 : 22, h = hands[a.k], c = cur;
      world(W, sd * c[o], c[o + 1], c[o + 2]); a.sh.visible = c[o + 1] < .16; a.sh.position.set(W.x, .0035, W.z); world(Sh, c[0] + sd * c[6], c[1] + c[7], c[2] + c[8]); dir(Pd, sd * c[o + 9], c[o + 10], c[o + 11]);
      W.applyMatrix4(mI); Sh.applyMatrix4(mI); Pd.applyQuaternion(qI); Dv.copy(W).sub(Sh); const d = Dv.length(), r = Math.max(1, d / (L1 + L2 - .004)), l1 = L1 * r, l2 = L2 * r; Dv.divideScalar(d || 1); const x = cl((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)); Pd.addScaledVector(Dv, -Pd.dot(Dv)).normalize(); El.copy(Sh).addScaledVector(Dv, x).addScaledVector(Pd, y);
      a.el.position.copy(El); a.up.position.copy(El); a.up.quaternion.setFromUnitVectors(Yx, F.copy(Sh).sub(El).normalize()); a.up.scale.set(1, l1, 1); a.fo.position.copy(W); a.fo.quaternion.setFromUnitVectors(Zx, F.copy(El).sub(W).normalize()); a.fo.scale.set(1, 1, l2 / .44);
      dir(F, sd * c[o + 3], c[o + 4], c[o + 5]).applyQuaternion(qI); dir(A, sd * c[o + 6], c[o + 7], c[o + 8]).applyQuaternion(qI); h.arm.position.set(W.x * sd, W.y, W.z); h.arm.quaternion.copy(basis([F.x * sd, F.y, F.z], [A.x * sd, A.y, A.z])); const b = c[o + 12]; setFingers(h, { f: [b, b * 1.05, b * 1.1, b * 1.15], s: b < .15 ? .22 : .04, t: b > .9 ? [.35, .55, .5, 0] : [-.05, .1, .1, 0] }); } }
  // ---- 劇本工具 ----
  function* wait(t) { while (t > 0) { t -= dt; yield; } }
  function* talk(...L) { for (const s of L.flat()) radio.tell(s); yield; let t = 0; while (!radio.idle && t < 40) { t += dt; yield; } yield* wait(.15); }
  function* walk(k) { const s = SPOT[k]; if (S.pose) { tgt = VP.stand; rate = 5; yield* wait(.75); S.pose = false; show(false); P.x = cam.position.x; P.z = cam.position.z; } spot = s; let t = 0; P.v.set(0, 0); for (; ;) { const dx = s[0] - P.x, dz = s[1] - P.z, l = Math.hypot(dx, dz); if (l < .02 || t > 5) break; t += dt; const v = Math.min(1.15, .3 + l * 2.4), m = Math.min(l, v * dt), y = l > .35 ? Math.atan2(-dx, -dz) : s[2]; P.yaw += wrap(y - P.yaw) * (1 - Math.exp(-dt * 6)); P.pitch += (-.12 - P.pitch) * (1 - Math.exp(-dt * 4)); let q = [P.x + dx / l * m, P.z + dz / l * m]; if (t < 3) q = C.collide(...q); beat += Math.hypot(q[0] - P.x, q[1] - P.z); P.bob += Math.hypot(q[0] - P.x, q[1] - P.z) * 5.2; [P.x, P.z] = q; if (beat > .55) { beat = 0; snd.step(); } yield; }
    const x0 = P.x, z0 = P.z; for (let i = 0; i < .7; i += dt) { const e = 1 - Math.exp(-dt * 7); P.yaw += wrap(s[2] - P.yaw) * e; P.pitch += (-.06 - P.pitch) * e; P.x = x0 + (s[0] - x0) * ss(i / .6); P.z = z0 + (s[1] - z0) * ss(i / .6); yield; } P.yaw = P.yaw - wrap(P.yaw - s[2]); P.x = s[0]; P.z = s[1]; spot = [s[0], s[1], P.yaw]; cur = VP.stand.slice(); tgt = VP.stand; S.pose = true; show(true); }
  const say1 = s => radio.shout(s);
  function* set(k, quiet) { const m = MOVES[k], L = K[k]; S.move = k; S.i = 0; S.n = m.c; cue = ''; paint(0); panel(); rate = 3.2; tgt = VP[L[0][1]]; yield* wait(quiet ? .9 : 1.5); if (!quiet) { snd.whistle(); yield* wait(.55); } let qd = 0;
    for (let r = 0; r < m.c;) { u = 0; let ci = -1; if (!m.hold) { S.i = r + 1; panel(); } if (!m.hold) say1(k === 'march' ? (r % 2 ? '二' : '一') : m.c - r === 2 ? '最後兩下' : N(r + 1)); while (u < 1) { u += dt / m.T; rate = Math.min(26, rate + dt * 26); tgt = at(k, Math.min(1, u), n => VP[n]); for (let i = ci + 1; i < L.length && u >= L[i][0]; i++) { ci = i; if (L[i][2]) { cue = L[i][2]; panel(); } const f = L[i][3]; if (f) snd.beat(f === 'hi'); if (f === 'land' || (k === 'jack' && f)) { snd.boot(.5); } if (f === 'hi' && k !== 'march' && tired > .15) snd.pant(tired); } if (m.hold) { const left = Math.ceil(m.T * (1 - u)); if (left !== S.i) { S.i = left; panel(); if (m.T > 12 && left <= 5 && left > 0) say1(N(left)); if (m.T > 12 && left % 10 === 0 && left > 5 && left < m.T) snd.beat(1); } if (!qd && m.q.length && u > .32) { qd = 1; radio.tell(draw1('q' + k, m.q)); } tired = Math.min(1, tired + dt * (m.T > 12 ? .008 : -.02)); } yield; }
      r++; if (!m.hold) { total++; tired = Math.min(1, tired + (k === 'burpee' ? .035 : k === 'march' ? .002 : .012)); }
    }
    if (!quiet) { snd.whistle(); } cue = ''; tgt = VP[L[L.length - 1][1]]; }
  function* rest(k, next) { tgt = VP.stand; rate = 4; S.move = next; S.i = 0; S.n = MOVES[next].c; cue = '唞一唞'; panel(); yield* wait(.8); snd.pant(tired); const m = MOVES[k]; const l = [m.q.length && !m.hold ? draw1('q' + k, m.q) : null, draw1('rest', REST)].filter(Boolean); yield* talk(l[Math.random() < .5 && l.length > 1 ? 0 : l.length - 1]); let t = 5; while (t > 0) { t -= dt; tired = Math.max(.1, tired - dt * .03); yield; } }
  function* show1() {
    const hi = draw1('hi', HI), day = C.stat(); total = 0; tired = 0; nagged = 0; S.move = null; cue = ''; panel();
    radio.quiet = true; radio.tell(hi[0]); yield* wait(2.4); while (!C.ready()) yield; C.clear(); S.act = true; C.normal(); C.keys(); panel(); yield* talk(hi[1]); yield* walk('mid'); yield* talk(SAFE, draw1('warm', WARM)); yield* set('march', 1); total = 0;
    const o = ['squat', 'jack', 'dip', 'plank', 'wall'].map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]).slice(0, 2), list = [o[0], 'push', o[1], 'burpee'];
    for (let i = 0; i < list.length; i++) { const k = list[i], m = MOVES[k]; S.move = k; S.i = 0; S.n = m.c; cue = '示範'; tgt = VP.stand; rate = 4; panel(); if (spot[0] !== SPOT[m.spot][0]) yield* walk(m.spot); demo = 1; yield* talk(m.how[0], m.how[1], draw1('rd', READY)); demo = 0; yield* set(k); if (m.loud && !nagged && C.night()) { nagged = 1; yield* wait(.8); snd.boot(1, 1); C.toast(NIGHT[0]); yield* wait(2.6); yield* talk(NIGHT[1]); } yield* rest(k, list[i + 1] || 'st_up'); }
    if (spot[0] !== SPOT.mid[0]) yield* walk('mid'); yield* talk(draw1('cool', COOL)); for (const k of ['st_up', 'st_r', 'st_l']) { S.move = k; S.i = 10; panel(); radio.tell(MOVES[k].how[0]); yield* set(k, 1); tired = Math.max(0, tired - .1); }
    tgt = VP.stand; rate = 3; cue = '做完'; panel(); const all = C.done(total); total = 0; yield* talk(TALLY(all[0], all[1]), draw1('bye', BYE)); }
  let demo = 0, demoU = 0;
  // ---- 右上角：火柴人、動作名、次數 ----
  const cv = el.querySelector('canvas'), x = cv.getContext('2d'), nm = el.querySelector('b'), ct = el.querySelector('.num'), cu = el.querySelector('p');
  function panel() { const m = S.move && MOVES[S.move]; el.hidden = !S.on || !S.act && !S.paused; nm.textContent = m ? m.n : '健身台'; ct.innerHTML = !m || demo || cue === '唞一唞' || cue === '示範' || cue === '做完' ? '' : m.hold ? `${S.i}<small> 秒</small>` : `${S.i}<small> ／ ${S.n}</small>`; cu.textContent = S.paused ? '暫停' : cue === '唞一唞' && m ? '唞一唞，跟住：' + m.n : cue; if (cue === '唞一唞') nm.textContent = '休息'; }
  function paint(uu) { const w = cv.width, h = cv.height, k = S.move || 'march', q = K[k], fr = !!FRONT[q[0][1]], v = at(k, uu, fv), s = h / 2.42, ox = fr ? w / 2 : ['push', 'plank', 'burpee'].includes(k) ? w * .62 : k === 'wall' ? w * .42 : k === 'dip' ? w * .42 : w * .46, X = a => ox + a * s, Y = b => h - 12 - b * s; x.clearRect(0, 0, w, h); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#6d756c'; x.lineWidth = 3; x.beginPath(); x.moveTo(8, Y(0)); x.lineTo(w - 8, Y(0)); x.stroke(); x.fillStyle = '#59614f'; if (k === 'dip') x.fillRect(X(-.75), Y(.50), .74 * s, .50 * s); if (k === 'wall') x.fillRect(X(.63), Y(2.2), .10 * s, 2.2 * s);
    const line = (c, lw, ...p) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.stroke(); }, y = '#d8b03a', dk = '#8d7a3c', lw = 13;
    if (fr) { const sk = (a, b) => [a + (b > .92 ? v[14] * (b - .92) * .9 : 0), b], p = i => [v[i * 2], v[i * 2 + 1]]; for (const m of [1, -1]) { const j = i => sk(p(i)[0] * m, p(i)[1]); line(y, lw, j(4), j(5), j(6)); line(y, lw - 2, j(1), j(2), j(3)); } line(y, lw + 3, sk(-v[2], v[3]), sk(v[2], v[3])); line(y, lw + 12, sk(0, v[3] - .04), sk(0, v[9] + .04)); x.fillStyle = y; x.beginPath(); x.arc(...(([a, b]) => [X(a), Y(b)])(sk(v[0], v[1])), .115 * s, 0, 7); x.fill(); return; }
    const p = i => [v[i * 2], v[i * 2 + 1]]; line(dk, lw, p(4), p(9), p(10)); line(dk, lw - 2, p(1), p(7), p(8)); line(y, lw + 6, p(1), p(4)); line(y, lw, p(4), p(5), p(6)); x.strokeStyle = '#141715'; x.fillStyle = y; x.beginPath(); x.arc(X(v[0]), Y(v[1]), .115 * s, 0, 7); x.fill(); line('#f0d27a', lw - 2, p(1), p(2), p(3)); }
  // ---- 開始、暫停、停 ----
  function release() { if (S.pose) { S.up = cur[1] - 1.6; P.x = cam.position.x; P.z = cam.position.z; P.pitch = cam.rotation.x; [P.x, P.z] = C.collide(P.x, P.z); show(false); } S.pose = false; S.act = false; P.v.set(0, 0); }
  function end(line) { const was = S.on; g = null; sub = null; mode = ''; S.on = false; S.paused = false; demo = 0; release(); if (total) { C.done(total); total = 0; } radio.quiet = false; panel(); el.hidden = true; if (was) C.keys(); if (line && radio.on && radio.ch === 2) { radio.cut(); radio.tell(line); } }
  function begin() { S.on = true; g = show1(); mode = 'run'; paint(0); }
  function* downTo() { tgt = VP.stand; rate = 5; if (S.pose) yield* wait(.7); release(); S.paused = true; C.keys(); panel(); }
  function* backTo(sp, ps) { C.clear(); S.act = true; S.paused = false; C.normal(); C.keys(); panel(); radio.tell(draw1('back', BACK)); if (ps) { const k = Object.keys(SPOT).find(q => SPOT[q][0] === sp[0]); yield* walk(k); } rate = 3; }
  let keep = null;
  function step(d) { dt = d; if (d <= 0) return; T += d; S.up *= Math.exp(-d * 5);
    if (radio.seq !== seq) { seq = radio.seq; if (S.on) end(); if (radio.on && radio.ch === 2) arm = 1; else arm = 0; }
    if (arm && C.play()) { arm = 0; if (C.where()) begin(); else radio.tell(OUTSIDE); }
    if (!S.on) return; if (!radio.on || radio.ch !== 2 || !C.where()) return end();
    const h = S.act || S.paused ? C.halt() : '';
    if (mode === 'run') { if (h) { keep = [spot, S.pose]; why = h; mode = 'down'; radio.cut(); radio.tell(draw1('halt', HALT)); sub = downTo(); } else if (g.next().done) return end(); }
    if (mode === 'down') { if (sub.next().done) { mode = 'wait'; res = 0; idleT = 0; } }
    else if (mode === 'wait') { idleT += d; if (idleT > 300) return end(QUIT[1]); res = h || !C.ready() || P.v.length() > .2 ? 0 : res + d; if (res > 2.2) { mode = 'up'; sub = backTo(...keep); } }
    else if (mode === 'up') { if (h) { mode = 'down'; sub = downTo(); } else if (sub.next().done) { mode = 'run'; } }
    if (demo) { demoU = (demoU + d / Math.max(2, MOVES[S.move].T * 1.1)) % 1; paint(MOVES[S.move].hold ? .5 : demoU); } else if (S.move) paint(cue === '唞一唞' ? 0 : Math.min(1, u));
    if (S.pose) { const k = 1 - Math.exp(-d * rate); for (let i = 0; i < cur.length; i++) cur[i] += (tgt[i] - cur[i]) * k; } }
  return Object.assign(S, { step, camera, hands: handsStep, stop() { if (S.on) { C.toast('停咗。部收音機仲開住。'); end(draw1('quit', QUIT)); } }, end, idle: () => draw1('idle', IDLE), dbg: { K, VP, SPOT, pose(k, u2 = 0) { spot = SPOT[MOVES[k].spot]; S.on = S.act = S.pose = true; mode = 'dbg'; S.move = k; S.i = 3; S.n = MOVES[k].c; show(true); cur = at(k, u2, n => VP[n]); tgt = cur.slice(); cue = ''; panel(); paint(u2); }, skip(k) { g = (function* () { yield* walk(MOVES[k].spot); yield* set(k); })(); } } });
}
