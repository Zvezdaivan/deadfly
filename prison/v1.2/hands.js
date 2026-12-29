import * as THREE from 'three';
const N = ['index', 'mid', 'ring', 'pinky', 'thumb'];
export async function loadHands(T, rep) {
  const J = Object.fromEntries((await (await fetch('hand.json')).json()).map(r => [r.k, r])), dec = (k, C) => { const b = Uint8Array.from(atob(J[k].d), c => c.charCodeAt(0)); return new C(b.buffer); };
  const q = dec('pos', Uint16Array), n = q.length / 3, P = new Float32Array(n * 3), U = new Float32Array(n * 2), { lo, hi, joints } = J.meta; for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = lo[k] + (hi[k] - lo[k]) * q[i * 3 + k] / 65535; U[i * 2] = P[i * 3]; U[i * 2 + 1] = P[i * 3 + 2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dec('nrm', Int8Array), 3, true)); const c8 = dec('col', Uint8Array), C = new Float32Array(c8.length), tc = new THREE.Color(); for (let i = 0; i < c8.length; i += 3) { tc.setRGB(c8[i] / 255, c8[i + 1] / 255, c8[i + 2] / 255, THREE.SRGBColorSpace); C[i] = tc.r; C[i + 1] = tc.g; C[i + 2] = tc.b; }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(dec('si', Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(dec('sw', Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(dec('idx', n > 65535 ? Uint32Array : Uint16Array), 1));
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .56, normalMap: rep(T.skin_n, 22), normalScale: new THREE.Vector2(.35, .35) });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x7a4627, map: rep(T.cloth, 5, 5), normalMap: rep(T.cloth_n, 5, 5), roughness: .95, side: THREE.DoubleSide });
  const sleeveGeo = (() => { const s = new THREE.CylinderGeometry(1, 1, 1, 48, 60, true), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); let r = .037 + .020 * t; const cuff = t < .11; r *= cuff ? .94 + .02 * Math.sin(a * 60) : 1 + .055 * Math.sin(t * 38 + Math.sin(a * 2) * 2.2 + a) * (1 - t * .4) + .035 * Math.sin(a * 3 + t * 17); if (t > .11 && t < .17) r += .005; if (t < .012) r *= .90; p.setXYZ(i, Math.cos(a) * r * 1.12, Math.sin(a) * r * .92, .035 + t * .42); } s.computeVertexNormals(); return s; })();
  const extGeo = new THREE.CylinderGeometry(.058, .075, .6, 48, 1, true); extGeo.rotateX(-Math.PI / 2); extGeo.scale(1.12, .92, 1); extGeo.translate(0, 0, .445 + .3);
  function make(mirror) {
    const root = new THREE.Group(); if (mirror) root.scale.x = -1; const arm = new THREE.Group(); root.add(arm);
    const bones = [new THREE.Bone()]; joints.forEach((p, f) => { let par = bones[0], prev = [0, 0, 0]; for (let k = 0; k < 3; k++) { const b = new THREE.Bone(); b.position.set(p[k][0] - prev[0], p[k][1] - prev[1], p[k][2] - prev[2]); par.add(b); bones.push(b); par = b; prev = p[k]; } });
    const m = new THREE.SkinnedMesh(g, skin); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); m.frustumCulled = false; arm.add(m); const sl = new THREE.Mesh(sleeveGeo, cloth); sl.frustumCulled = false; arm.add(sl); const ext = new THREE.Mesh(extGeo, cloth); ext.frustumCulled = false; ext.visible = false; arm.add(ext);
    return { root, arm, bones, ext, cur: null };
  }
  return { R: make(false), L: make(true), skin, cloth, joints };
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), TA = new THREE.Vector3(-.35, -.9, .25).normalize(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
export function setFingers(h, c) { // c: [食指,中指,無名,尾指] 彎曲(弧度)×3、張開；拇指 [外展,彎曲1,彎曲2]
  for (let f = 0; f < 4; f++) for (let k = 0; k < 3; k++) { const b = h.bones[1 + f * 3 + k]; b.quaternion.setFromAxisAngle(X, -c.f[f] * [1, 1.15, .7][k]); if (!k) b.quaternion.premultiply(q1.setFromAxisAngle(Y, c.s * (1.5 - f) * .5)); }
  h.bones[13].quaternion.setFromAxisAngle(TA, c.t[0]); if (c.t[3]) h.bones[13].quaternion.premultiply(q1.setFromAxisAngle(X, -c.t[3])); h.bones[14].quaternion.setFromAxisAngle(TA, c.t[1]); h.bones[15].quaternion.setFromAxisAngle(TA, c.t[2]);
}
export function basis(f, p) { // 指尖方向 f、掌心方向 p → 四元數
  const F = new THREE.Vector3(...f).normalize(), P = new THREE.Vector3(...p); P.addScaledVector(F, -P.dot(F)).normalize(); const th = F.clone().cross(P); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(th.negate(), P.clone().negate(), F.clone().negate()));
}
const po = (p, f, pl, fc, s, t) => ({ p: new THREE.Vector3(...p), q: basis(f, pl), f: fc, s, t });
export const POSE = { // 相機座標；左手會鏡射，所以一律用右手寫
  idle: po([.225, -.325, -.42], [-.16, .20, -1], [-.80, -.58, 0], [.42, .55, .64, .72], .02, [.42, .22, .2]),
  low: po([.25, -.42, -.30], [-.2, .1, -1], [-.5, -.8, 0], [.5, .6, .6, .7], .1, [.2, .1, .1]),
  point: po([.13, -.125, -.44], [-.26, .16, -1], [-.35, -.9, 0], [.05, .95, 1.1, 1.15], 0, [.55, .4, .4]),
  reach: po([.12, -.14, -.46], [-.28, .10, -1], [-.65, -.75, 0], [.35, .4, .45, .5], .22, [-.05, .1, .1]),
  hold: po([.075, -.215, -.33], [-.12, 1, -.32], [-.12, .30, 1], [.55, .6, .68, .75], .08, [.35, .45, .4]),
  brush: po([.135, -.185, -.31], [-.85, .42, -.35], [-.2, -.1, 1], [1.25, 1.3, 1.35, 1.4], 0, [.55, .55, .5]),
  book: po([.225, -.185, -.375], [-.80, .60, -.10], [.12, .10, 1], [.12, .14, .18, .22], .16, [.10, .25, .3]),
  ear: po([.165, -.185, -.30], [-.04, .06, -1], [-1, -.03, 0], [1.30, 1.35, 1.40, 1.45], 0, [.30, .55, .50]),
  grab: po([.15, -.20, -.52], [-.12, -.42, -1], [-.35, -.85, .35], [.60, .70, .75, .80], .10, [.45, .35, .3]),
  carry: po([.205, -.25, -.44], [-.10, .12, -1], [-1, -.15, 0], [.55, .65, .7, .8], .05, [.15, .3, .3]),
  pack: po([.205, -.165, -.335], [-.80, .50, -.33], [0, .02, 1], [.60, .60, .62, .66], .05, [-.30, .66, .74, .41]),
  packN: po([.088, -.055, -.225], [-.82, .54, -.16], [0, .02, 1], [.60, .60, .62, .66], .05, [-.30, .66, .74, .41]),
  sill: po([.235, -.155, -.235], [-.10, .50, -.95], [-.1, -.65, -.85], [1.15, 1.2, 1.25, 1.3], .03, [.8, .5, .4]),
  bars: po([.268, -.10, -.315], [-.02, .55, -.9], [-.1, -.65, -.85], [1.15, 1.2, 1.25, 1.3], .03, [.85, .5, .4])
};
