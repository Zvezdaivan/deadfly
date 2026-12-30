// 畫畫用：由遊戲嗰對手模型即場影兩張相（右手揸筆、左手按紙），跟住游標行
import * as THREE from 'three';
import { basis, setFingers } from './hands.js';
import { PF } from './eat.js';
const V3 = THREE.Vector3, mt = (c, r = .5, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
export const GRIPS = {
  R: { f: [-.62, -.42, -.75], p: [-.80, -.45, 0], c: { f: [.80, .92, 1.10, 1.22], s: .02, t: PF.t }, d: [-.66, -.62, -.30] },
  L: { f: [-.40, -.10, -.92], p: [-.10, -1, .05], c: { f: [.10, .12, .15, .20], s: .16, t: [.10, .12, .12] } }
};
export function penModel(k, col, len) { // 筆尖喺原點，筆身向 +Y
  const g = new THREE.Group(), add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; g.add(o); return o; }, cy = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
  if (k === 'pen') { add(cy(.0042, .0042, .118, 6), mt(0xdfeaf0, .12, { transparent: true, opacity: .42 }), .076); add(cy(.0015, .0015, .104, 10), mt(0x1c3fae, .4), .066); add(cy(.0042, .0011, .014, 14), mt(0xb9bec4, .3, { metalness: .6 }), .010); add(cy(.0012, .0006, .004, 10), mt(0xc9a24a, .3, { metalness: .8 }), .002); add(cy(.0046, .0046, .010, 14), mt(0x1c3fae, .4), .139); return g; }
  if (k === 'rub') { const b = add(new THREE.BoxGeometry(.017, .040, .011), mt(0xf1efe8, .9), .020); b.rotation.y = .5; const s = add(new THREE.BoxGeometry(.0176, .024, .0116), mt(0x2f5fa8, .7), .027); s.rotation.y = .5; return g; }
  const c = new THREE.Color(col), L = len; add(cy(.0037, .0037, L, 6), mt(k === 'pencil' ? 0xc9a11c : c, .38), .017 + L / 2); add(cy(.0037, .0011, .012, 12), mt(0xe2bd8a, .85), .011); add(cy(.0011, .0002, .005, 10), mt(k === 'pencil' ? 0x3a3a3e : c, .6), .0025); add(cy(.0037, .0037, .0008, 6), mt(0xcaa67a, .9), .0174 + L); if (k === 'pencil') { add(cy(.0039, .0039, .011, 12), mt(0xb8bcc0, .3, { metalness: .7 }), .017 + L); add(cy(.0037, .0037, .009, 12), mt(0xd98a86, .9), .027 + L); } return g;
}
export function handShot(ctx, side, tool, size = 1100, span = .46) { // 用黑底白底各影一次，計返透明度
  const { hands, vm, iS, renderer, K } = ctx, h = hands[side], G = GRIPS[side], hold = new THREE.Group(), old = [...iS.children.filter(o => o.isGroup)], vis = old.map(o => o.visible), bg = iS.background; old.forEach(o => o.visible = false);
  const S0 = { p: h.arm.position.clone(), q: h.arm.quaternion.clone(), e: h.ext.visible }; hold.add(h.root); iS.add(hold); h.arm.position.set(0, 0, 0); h.arm.quaternion.copy(basis(G.f, G.p)); h.ext.visible = true; setFingers(h, G.c); hold.updateMatrixWorld(true);
  const tip = new V3(); let pen = null; if (side === 'R') { const d = new V3(...G.d).normalize(), k = K.clone().applyQuaternion(h.arm.quaternion); if (tool.k === 'rub') tip.copy(k).addScaledVector(d, .024); else tip.copy(k).addScaledVector(d, .034); pen = penModel(tool.k, tool.c, tool.len || .10); pen.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.negate()); pen.position.copy(tip); hold.add(pen); }
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.5); sun.position.set(-1.2, 3, -1.2); hold.add(sun);
  const c = side === 'R' ? [tip.x + span * .36, tip.z + span * .36] : [-.02, .03], oc = new THREE.OrthographicCamera(-span / 2, span / 2, span / 2, -span / 2, .01, 4); oc.position.set(c[0], 1.5, c[1]); oc.up.set(0, 0, -1); oc.lookAt(c[0], 0, c[1]); oc.updateMatrixWorld();
  const pr = renderer.getPixelRatio(), exp = renderer.toneMappingExposure, sz = renderer.getSize(new THREE.Vector2()), R = []; renderer.toneMappingExposure = .62; renderer.setRenderTarget(null); renderer.setPixelRatio(1); renderer.setSize(size, size, false); renderer.setViewport(0, 0, size, size); renderer.setScissorTest(false);
  for (const b of [0x000000, 0xffffff]) { iS.background = new THREE.Color(b); renderer.render(iS, oc); const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(renderer.domElement, 0, 0); R.push([cv, x, x.getImageData(0, 0, size, size)]); }
  const w0 = R[1][2].data[0], A = R[0][2].data, B = R[1][2].data; for (let i = 0; i < A.length; i += 4) { const a = 1 - Math.max(0, Math.min(1, ((B[i] - A[i]) + (B[i + 1] - A[i + 1]) + (B[i + 2] - A[i + 2])) / 3 / w0)); if (a <= .004) { A[i + 3] = 0; continue; } for (let k = 0; k < 3; k++) A[i + k] = Math.min(255, A[i + k] / a); A[i + 3] = a * 255; } R[0][1].putImageData(R[0][2], 0, 0);
  renderer.setPixelRatio(pr); renderer.setSize(sz.x, sz.y, false); renderer.setViewport(0, 0, sz.x, sz.y); renderer.toneMappingExposure = exp; iS.background = bg; iS.remove(hold); old.forEach((o, i) => o.visible = vis[i]); vm.add(h.root); h.arm.position.copy(S0.p); h.arm.quaternion.copy(S0.q); h.ext.visible = S0.e; pen && pen.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return { cv: R[0][0], span, tip: [(tip.x - c[0]) / span + .5, (tip.z - c[1]) / span + .5] };
}
