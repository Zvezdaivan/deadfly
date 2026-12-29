// 新場景嘅搭建工具：牆、玻璃牆、地板、天花、冷氣槽。座標單位同遊戲一樣（1 = 10 厘米）；場景檔用米寫，X()／Z() 換算
import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { bumpy, LITE, canvasTex, mat, M, rbox, cyl, ball, lathe, at, merge, wood, cloth, collapse } from './kit.js';
import { ROOMS, buildGrid } from './nav.js';
import { ROOM, OUT, boxes, bumps, landables, nav, groups, lights, bakeAO, corners, setStage } from './room.js';
const SERIF = '"Noto Serif HK","Noto Serif CJK HK","Songti TC","PMingLiU",serif', SANS = '"PingFang HK","Microsoft JhengHei","Noto Sans HK","Noto Sans CJK HK",sans-serif';
export function buildStage(D, scene, world, ground) {
  const Y = D.wallTop, ceil = D.ceil; ROOM.y = D.height; Object.assign(OUT, { x0: D.W[0] - 1, x1: D.W[1] + 1, z0: D.W[2] - 1, z1: D.W[3] + 1 });
  for (const _ of ROOMS) { const g = new T.Group(); scene.add(g); groups.push(g); } const shell = new T.Group(); scene.add(shell); let cur = shell; const floors = [], keep = new Set(), fans = [], tick = [];
  const X = (m) => m * 10 + D.W[0], Z = (m) => m * 10 + D.W[2], use = (i) => { cur = i < 0 ? shell : groups[i]; };
  const add = (m, x, y, z, sh = true) => { m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; cur.add(m); return m; }, mt = (c) => c.isMaterial ? c : M(c);
  const hard = (x0, x1, y0, y1, z0, z1, o) => { boxes.push({ min: [x0, y0, z0], max: [x1, y1, z1], ...o }); const b = new C.Body({ mass: 0, material: ground, shape: new C.Box(new C.Vec3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)), collisionFilterGroup: 1 }); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); world.addBody(b); };
  // 一次過落多個實心方塊（枱、凳）：物理只用一件，慳力
  const hards = (L, o) => { const b = new C.Body({ mass: 0, material: ground, collisionFilterGroup: 1 }), c = L[0], ox = (c[0] + c[1]) / 2, oz = (c[4] + c[5]) / 2; b.position.set(ox, 0, oz); for (const [x0, x1, y0, y1, z0, z1, noBody] of L) { boxes.push({ min: [x0, y0, z0], max: [x1, y1, z1], ...o }); if (!noBody) b.addShape(new C.Box(new C.Vec3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)), new C.Vec3((x0 + x1) / 2 - ox, (y0 + y1) / 2, (z0 + z1) / 2 - oz)); } world.addBody(b); };
  // 實心：睇到又撞到；x、z 用米，y 用遊戲單位
  const box = (x0, x1, y0, y1, z0, z1, c, soft = .12) => { const a = X(x0), b = X(x1), e = Z(z0), f = Z(z1); hard(a, b, y0, y1, e, f); const m = add(new T.Mesh(rbox(b - a, y1 - y0, f - e, soft), mt(c)), (a + b) / 2, (y0 + y1) / 2, (e + f) / 2); landables.push(m); return m; };
  const show = (x0, x1, y0, y1, z0, z1, c, soft = .08, sh = true) => { const a = X(x0), b = X(x1), e = Z(z0), f = Z(z1); return add(new T.Mesh(rbox(b - a, y1 - y0, f - e, soft), mt(c)), (a + b) / 2, (y0 + y1) / 2, (e + f) / 2, sh); }; // 淨係畫
  const ghost = (x0, x1, y0, y1, z0, z1, o) => hard(X(x0), X(x1), y0, y1, Z(z0), Z(z1), o); // 淨係撞
  const fine = (geo, c, x = 0, y = 0, z = 0, sh = true) => add(new T.Mesh(geo, mt(c)), X(x), y, Z(z), sh);
  const block = (x0, x1, z0, z1) => nav.push([X(x0), Z(z0), X(x1), Z(z1)]);
  const paint = (w, h, x, y, z, ry, tw, draw, o) => { const p = add(new T.Mesh(new T.PlaneGeometry(w, h), mat(0xffffff, { roughness: .6, map: canvasTex(tw, Math.round(tw * h / w), draw), ...o })), X(x), y, Z(z), false); p.rotation.y = ry; return p; };
  const glow = (w, h, x, y, z, ry, tw, draw) => { const p = add(new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: canvasTex(tw, Math.round(tw * h / w), draw), toneMapped: false })), X(x), y, Z(z), false); p.rotation.y = ry; return p; };
  const text = (g, s, x, y, size, c, font = SERIF, w = 900, align = 'center') => { g.font = `${w} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
  // ---- 牆 ----
  const edge = M(0xe4dccb), H = .07, DH = 19.5;
  const slab = (x0, x1, y0, y1, z0, z1, mats, solid) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, geo = new T.BoxGeometry(w, h, d), p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) + cz : p.getX(i) + cx) / 10, (p.getY(i) + cy) / Y);
    landables.push(add(new T.Mesh(geo, mats), cx, cy, cz, false)); hard(x0, x1, y0, y1, z0, z1, { wall: true }); if (solid) nav.push([x0, z0, x1, z1]);
  };
  // 牆中線用米寫；side：[細座標嗰面, 大座標嗰面] 嘅物料；gaps：[由, 到, 底, 頂]
  const wall = (ax, x0, z0, x1, z1, side, gaps = [], frame) => {
    const h = H * 10, along = z0 === z1, f = side.map((k) => k || edge), mats = along ? [edge, edge, edge, edge, f[1], f[0]] : [f[1], f[0], edge, edge, edge, edge], c = along ? Z(z0) : X(x0), t0 = ax < 0 ? c - 2 * h : ax > 0 ? c : c - h, t1 = t0 + 2 * h, a0 = along ? X(x0) : Z(z0), a1 = along ? X(x1) : Z(z1), U = along ? X : Z;
    const seg = (a, b, y0, y1, s) => b - a > .01 && y1 - y0 > .01 && (along ? slab(a, b, y0, y1, t0, t1, mats, s) : slab(t0, t1, y0, y1, a, b, mats, s)); let cut = a0;
    for (const [p, q, lo = 0, hi = DH] of gaps) { const P = U(p), R = U(q); seg(cut, P, 0, Y, true); seg(P, R, 0, lo, true); seg(P, R, hi, Y, false); cut = R; if (!frame) continue;
      const m = (P + R) / 2, k = (t0 + t1) / 2, th = 2 * h + .5, put = (w, hh, u, y) => { const g = add(new T.Mesh(along ? rbox(w, hh, th, .06) : rbox(th, hh, w, .06), mt(frame)), along ? u : k, y, along ? k : u); if (hh > 1) along ? hard(u - w / 2, u + w / 2, y - hh / 2, y + hh / 2, k - th / 2, k + th / 2) : hard(k - th / 2, k + th / 2, y - hh / 2, y + hh / 2, u - w / 2, u + w / 2); return g; };
      put(.3, hi - lo, P + .15, (lo + hi) / 2); put(.3, hi - lo, R - .15, (lo + hi) / 2); put(R - P, .3, m, hi - .15); }
    seg(cut, a1, 0, Y, true);
  };
  const glassM = mat(0xcfe4ea, { roughness: .04, transparent: true, opacity: .14, depthWrite: false, envMapIntensity: 1.4, side: T.DoubleSide }), frameM = M(0x1d1f22, { roughness: .4, metalness: .4 });
  // 玻璃牆：黑框，中間一條磨砂帶
  const glass = (x0, z0, x1, z1, gaps = [], { step = 1.2, top = Y, frost = true, fm = frameM } = {}) => {
    const along = z0 === z1, U = along ? X : Z, c = along ? Z(z0) : X(x0), a0 = along ? x0 : z0, a1 = along ? x1 : z1, bar = (u0, u1, y0, y1, t = .8, s = true) => { const w = U(u1) - U(u0), u = (U(u0) + U(u1)) / 2; add(new T.Mesh(along ? rbox(w, y1 - y0, t, .05) : rbox(t, y1 - y0, w, .05), fm), along ? u : c, (y0 + y1) / 2, along ? c : u); };
    const pane = (p, q, y0, y1, low) => { if (q - p < .02) return; const w = U(q) - U(p), u = (U(p) + U(q)) / 2, g = add(new T.Mesh(along ? new T.BoxGeometry(w, y1 - y0, .12) : new T.BoxGeometry(.12, y1 - y0, w), glassM), along ? u : c, (y0 + y1) / 2, along ? c : u, false); g.receiveShadow = false; along ? hard(U(p), U(q), y0, y1, c - .4, c + .4, { wall: true, glass: true }) : hard(c - .4, c + .4, y0, y1, U(p), U(q), { wall: true, glass: true });
      if (low) { along ? nav.push([U(p), c - .4, U(q), c + .4]) : nav.push([c - .4, U(p), c + .4, U(q)]); bar(p, q, y0, y0 + .6); const n = Math.max(1, Math.round((q - p) / step)); for (let i = 0; i <= n; i++) { const v = p + (q - p) * i / n; bar(v - .02, v + .02, y0, y1); } if (frost) { const s = add(new T.Mesh(along ? new T.BoxGeometry(w, 2.6, .16) : new T.BoxGeometry(.16, 2.6, w), M(0xe6eef0, { roughness: .8, transparent: true, opacity: .55 })), along ? u : c, 11, along ? c : u, false); s.receiveShadow = false; } } bar(p, q, y1 - .5, y1); };
    let cut = a0; for (const [p, q] of gaps) { pane(cut, p, 0, top, true); pane(p, q, DH, top, false); bar(p - .02, p + .02, 0, DH); bar(q - .02, q + .02, 0, DH); cut = q; } pane(cut, a1, 0, top, true);
  };
  const floorOf = (i, m, rep, c) => { const r = ROOMS[i], w = r.x1 - r.x0, d = r.z1 - r.z0, g = new T.PlaneGeometry(w, d), uv = g.attributes.uv, p = g.attributes.position, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) + cx) / rep, (p.getY(k) - cz) / rep); m = m.clone(); if (m.map) m.map.wrapS = m.map.wrapT = T.RepeatWrapping; if (m.roughnessMap) m.roughnessMap.wrapS = m.roughnessMap.wrapT = T.RepeatWrapping;
    use(i); const f = add(new T.Mesh(g, bumpy(m, .8)), cx, .005, cz, false); f.rotation.x = -Math.PI / 2; landables.push(f); floors.push([f, r]); if (c) { const g2 = new T.PlaneGeometry(w, d), u2 = g2.attributes.uv; for (let k = 0; k < 4; k++) u2.setXY(k, (g2.attributes.position.getX(k) + cx) / 12, (g2.attributes.position.getY(k) + cz) / 12); const t = add(new T.Mesh(g2, c), cx, ceil, cz, false); t.rotation.x = Math.PI / 2; } };
  // 長方形減長方形：天花開窿、冷氣槽四邊填實
  const minus = (B, holes) => { const xs = [...new Set([B[0], B[2], ...holes.flatMap((h) => [h[0], h[2]])])].filter((v) => v >= B[0] && v <= B[2]).sort((a, b) => a - b), zs = [...new Set([B[1], B[3], ...holes.flatMap((h) => [h[1], h[3]])])].filter((v) => v >= B[1] && v <= B[3]).sort((a, b) => a - b), out = []; let open = [];
    for (let j = 0; j < zs.length - 1; j++) { const row = []; for (let i = 0; i < xs.length - 1; i++) { const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; if (holes.some((h) => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue; const l = row[row.length - 1]; if (l && Math.abs(l[2] - xs[i]) < 1e-6) l[2] = xs[i + 1]; else row.push([xs[i], zs[j], xs[i + 1], zs[j + 1]]); }
      const next = []; for (const r of row) { const o = open.find((q) => q[0] === r[0] && q[2] === r[2] && Math.abs(q[3] - r[1]) < 1e-6); if (o) { o[3] = r[3]; next.push(o); } else { out.push(r); next.push(r); } } open = next; } return out; };
  const tubeM = M(0xffffff, { emissive: 0xfff6e6, emissiveIntensity: 1.6 });
  const tube = (x, z, l = 8, turn = false, y = ceil) => { const r = turn ? Math.PI / 2 : 0; fine(at(rbox(l + .6, .4, 1.2, .15), 0, 0, 0, 0, r), 0xe6e4da, x, y - .3, z, false); fine(at(at(cyl(.26, .26, l, 12), 0, 0, 0, 0, 0, Math.PI / 2), 0, 0, 0, 0, r), tubeM, x, y - .75, z, false); };
  const panel = (x, z, w = 6, d = 6) => { fine(rbox(w + .5, .12, d + .5, .04), 0xd8dcdc, x, ceil - .06, z, false); fine(rbox(w, .06, d, .02), D.panelM ??= M(0xffffff, { emissive: 0xf2f6ff, emissiveIntensity: 1.25 }), x, ceil - .14, z, false); };
  { const u = add(new T.Mesh(new T.PlaneGeometry(D.W[1] - D.W[0] + 2, D.W[3] - D.W[2] + 2), M(D.sill || 0x6a5a48, { roughness: .6 })), 0, -.04, 0, false); u.rotation.x = -Math.PI / 2; } // 門檻、玻璃牆腳：底下鋪返一層
  for (const y of [-2, D.height + 2]) { const b = new C.Body({ mass: 0, material: ground, shape: new C.Box(new C.Vec3(140, 2, 95)), collisionFilterGroup: 1 }); b.position.set(0, y, 0); world.addBody(b); }
  const K = { T, X, Z, use, add, hard, hards, box, show, ghost, fine, block, paint, glow, text, wall, glass, floorOf, minus, tube, panel, keep, fans, tick, bumps, boxes, landables, cur: () => cur, SERIF, SANS, H, DH, Y, ceil, frameM, glassM, mat, M, rbox, cyl, ball, lathe, at, merge, wood, cloth, canvasTex, LITE, D };
  D.build(K); D.fans = fans; D.tick = (dt, t) => { for (const f of tick) f(dt, t); };
  buildGrid(nav);
  for (const g of [...groups, shell]) if (LITE) collapse(g, { keep, hide: true }); else { const by = new Map(); g.updateMatrixWorld(true); for (const m of g.children) { if (!m.isMesh || keep.has(m) || Array.isArray(m.material)) continue; const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const list of by.values()) { if (list.length < 2) continue; const m = new T.Mesh(merge(list.map((q) => q.geometry.clone().applyMatrix4(q.matrixWorld))), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; for (const q of list) q.visible = false; g.add(m); } }
  for (const [m, r] of floors) bakeAO(m, r, true); corners(ceil);
  scene.add(lights.hemi = new T.HemisphereLight(...D.hemi, LITE ? 1.15 : .8));
  const sun = lights.key = new T.DirectionalLight(D.sun, LITE ? 2.15 : 1.75), w = (D.W[1] - D.W[0]) / 2 + 6, d = (D.W[3] - D.W[2]) / 2 + 6; sun.position.set(-6, 60, -9); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -w, right: w, top: d, bottom: -d, near: 60 - D.ceil + .5, far: 70 }); sun.shadow.mapSize.setScalar(LITE ? 1536 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = LITE ? 1 : 3; scene.add(sun, sun.target);
  for (const k of ['tv', 'lamp', 'pc', 'bath']) lights[k] = new T.PointLight(0xffffff, 0, 1, 2); // 屋企先用到，呢度留個空位
  setStage({ fan: fans[0] || new T.Group(), hands: D.hands });
}
