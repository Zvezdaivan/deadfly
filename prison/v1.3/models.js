// 囚室模型。單位：米。x 0→2 左牆到右牆；z 0 = 鐵閘，z -3.5 = 後牆。
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export const W = 2, D = 3.5, H = 2.8;
export const L = { T: { value: new THREE.Color(1, 1, 1) }, C: { value: new THREE.Color(1, 1, 1) }, D: { value: new THREE.Color(1, 1, 1) }, ref: { value: 1 }, sunD: { value: new THREE.Vector3(0, -1, 0) }, sunC: { value: new THREE.Color(0, 0, 0) }, open: { value: 0 } };
export const WIN = { x0: .09, x1: 1.31, y0: 2.20, y1: 2.505, n: 12 }; // 四尺乘一尺
const GOBO = `uniform vec3 sunD,sunC; varying vec3 vW;
float win(vec3 p,vec3 s){ if(s.z>-.03) return 0.; float t=(-3.60-p.z)/s.z; if(t<=0.) return 0.; vec3 q=p+s*t, a=p+s*((-3.5-p.z)/s.z), c=p+s*((-3.75-p.z)/s.z); float b=.0025+t*.0046, m=1.;
 for(int i=0;i<3;i++){ vec3 k=i==0?q:i==1?a:c; m*=smoothstep(${WIN.x0}-b,${WIN.x0}+b,k.x)*smoothstep(-${WIN.x1}-b,-${WIN.x1}+b,-k.x)*smoothstep(${WIN.y0.toFixed(2)}-b,${WIN.y0.toFixed(2)}+b,k.y)*smoothstep(-${WIN.y1}-b,-${WIN.y1}+b,-k.y); }
 float u=mod(q.x-${WIN.x0},.101667)-.050833, v=mod(q.y-${WIN.y0.toFixed(2)},.050833)-.025417; float o=smoothstep(.025-b,.025+b,abs(u)), h=(1.-smoothstep(.0115-b,.0115+b,length(vec2(u,v))))*step(b,.03); return m*max(o,h); }`; // 三組燈：走廊光管 / 囚室燈 / 日光
export const BS = 30; // 烘焙編碼比例
const lmT = { value: null }, lmC = { value: null }, lmD = { value: null };

let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + (b - a) * rnd();

function patch(m, planar) {
  m.onBeforeCompile = s => {
    if (m.userData.inox) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float gr=fract(sin(floor(vW.x*900.)*12.99+floor(vW.y*2.5+sin(vW.x*70.)*2.)*7.1)*43758.5); gr=mix(gr,.5,smoothstep(.25,.9,max(fwidth(vW.x)*900.,fwidth(vW.y)*2.5))); float sm=sin(vW.y*4.1+vW.x*9.)*sin(vW.y*9.7-vW.x*5.)*.5+.5; roughnessFactor=clamp(roughnessFactor+gr*.05+sm*.10,.05,1.);`).replace('#include <opaque_fragment>', `float nx=normalize(normal).x, bnd=.74+1.05*exp(-(nx+.38)*(nx+.38)/.0729)+.40*exp(-(nx-.72)*(nx-.72)/.0169); outgoingLight*=vec3(1.10,1.17,1.26)*bnd*(.94+.10*gr)*(.93+.10*sm);\n#include <opaque_fragment>`);
    Object.assign(s.uniforms, { sunD: L.sunD, sunC: L.sunC, uT: L.T, uC: L.C, uD: L.D, uRef: L.ref, uOp: L.open, lmT, lmC, lmD });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      ${planar ? 'attribute vec2 auv; varying vec2 vA;' : 'attribute vec3 bT; attribute vec3 bC; attribute vec3 bD; uniform vec3 uT,uC,uD; varying vec3 vIrr;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vW=(modelMatrix*vec4(transformed,1.)).xyz;
      ${planar ? 'vA=auv;' : `vIrr=(bT*bT*uT+bC*bC*uC+bD*bD*uD)*${BS.toFixed(1)};`}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${GOBO}
      uniform float uRef,uOp; ${planar ? 'uniform vec3 uT,uC,uD; uniform sampler2D lmT,lmC,lmD; varying vec2 vA;' : 'varying vec3 vIrr;'}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      ${planar ? `vec3 a0=texture2D(lmT,vA).rgb,a1=texture2D(lmC,vA).rgb,a2=texture2D(lmD,vA).rgb; vec3 irr=(a0*a0*uT+a1*a1*uC+a2*a2*uD)*${BS.toFixed(1)};` : 'vec3 irr=vIrr;'}
      vec3 gN=normalize(vNormal); vec3 ld=normalize((viewMatrix*vec4(.12,.55,.83,0.)).xyz);
      irr*=clamp(1.+1.25*dot(normal-gN*faceDirection,ld),.35,1.7);
      irr*=1.+uOp*.20*smoothstep(-1.5,-.05,vW.z)*step(vW.z,.02)*step(vW.y,2.4);
      if(sunC.r>.001){ vec3 wn=inverseTransformDirection(normal,viewMatrix); float nd=dot(wn,sunD); if(nd>0.) irr+=sunC*nd*win(vW,sunD); }
      reflectedLight.directDiffuse=vec3(0.); reflectedLight.directSpecular=vec3(0.);
      reflectedLight.indirectDiffuse=irr*BRDF_Lambert(material.diffuseColor);
      reflectedLight.indirectSpecular*=clamp(dot(irr,vec3(.33))/uRef,0.,1.15);`);
  };
  m.customProgramCacheKey = () => (planar ? 'bakeP' : 'bakeV') + (m.userData.inox ? 'S' : '');
  return m;
}

// ---------- 幾何工具 ----------
function axis(s, r, step) { // 倒角邊 + 均勻細分
  const h = s / 2, a = [-h, -h + r * .12, -h + r * .4, -h + r], n = Math.max(1, Math.ceil((s - 2 * r) / step));
  for (let i = 1; i < n; i++) a.push(-h + r + (s - 2 * r) * i / n);
  a.push(h - r, h - r * .4, h - r * .12, h); return a;
}
export function rbox(w, h, d, r = .006, step = .09, disp) {
  r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const A = [axis(w, r, step), axis(h, r, step), axis(d, r, step)], hs = [w / 2 - r, h / 2 - r, d / 2 - r];
  const P = [], N = [], U = [], I = [];
  for (const [u, v, k] of [[0, 1, 2], [2, 1, 0], [0, 2, 1]]) for (const sg of [1, -1]) {
    const o = P.length / 3, nu = A[u].length, nv = A[v].length;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = [0, 0, 0]; p[u] = A[u][i]; p[v] = A[v][j]; p[k] = sg * [w, h, d][k] / 2;
      const q = p.map((c, a) => Math.max(-hs[a], Math.min(hs[a], c))), n = p.map((c, a) => c - q[a]), l = Math.hypot(...n) || 1;
      for (let a = 0; a < 3; a++) { n[a] /= l; P.push(q[a] + n[a] * r); } N.push(...n);
      U.push(p[u] * (k === 0 ? -sg : 1) * (k === 2 ? sg : 1), p[v]);
    }
    const flip = (k === 2) === (sg > 0);
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = o + j * nu + i, b = a + 1, c = a + nu, e = c + 1;
      flip ? I.push(a, b, e, a, e, c) : I.push(a, e, b, a, c, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  if (disp) { const p = g.attributes.position, v = new THREE.Vector3(), n = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const t = disp(v); p.setXYZ(i, v.x + n.getX(i) * t, v.y + n.getY(i) * t, v.z + n.getZ(i) * t); } weldNormals(g); }
  return g;
}
export function weldNormals(g) { // 依位置平均法線
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 5e3)).join(); let a = m.get(k); if (!a) m.set(k, a = [0, 0, 0]); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 5e3)).join(), a = m.get(k), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
}
const inside = g => { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } g.computeVertexNormals(); return g; };
export const cyl = (r, h, seg = 14, hs = 1, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, seg, hs, open);
export const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)); m.setPosition(x, y, z); return g.applyMatrix4(m); };
export const merge = a => mergeGeometries(a.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
export function extr(shape, depth, bevel = .008, steps = 1, seg = 28) { return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, steps, curveSegments: seg }); }
export function roundPoly(pts, r) { // 圓角多邊形
  const s = new THREE.Shape(), n = pts.length, v = pts.map(p => new THREE.Vector2(...p));
  for (let i = 0; i < n; i++) { const p = v[i], a = v[(i + n - 1) % n], b = v[(i + 1) % n], A = p.clone().add(a.clone().sub(p).setLength(r)), B = p.clone().add(b.clone().sub(p).setLength(r)); i ? s.lineTo(A.x, A.y) : s.moveTo(A.x, A.y); s.quadraticCurveTo(p.x, p.y, B.x, B.y); }
  s.closePath(); return s;
}
export function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); c.lang = 'zh-HK'; draw(x, w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export const SANS = '"Noto Sans HK","PingFang HK","Microsoft JhengHei","Noto Sans CJK HK",sans-serif', SERIF = '"Noto Serif HK","Songti TC",PMingLiU,"Noto Serif CJK HK","Noto Serif CJK TC",serif';

export async function buildCell(onProgress = () => { }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050606);
  const TL = new THREE.TextureLoader(); let done = 0; const names = ['left', 'left_n', 'right', 'right_n', 'back', 'back_n', 'floor', 'floor_n', 'floor_r', 'paint', 'paint_n', 'steel', 'steel_r', 'cloth', 'cloth_n', 'plastic_n', 'grime', 'skin_n', 'bag_n'], T = {};
  await Promise.all(names.map(async n => { const t = await TL.loadAsync(`tex/${n}.jpg`); if (!/_/.test(n)) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (!/^(left|right|back|floor)/.test(n)) t.wrapS = t.wrapT = THREE.RepeatWrapping; T[n] = t; onProgress(++done / names.length); }));
  const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };

  const std = o => { const { ns, ...p } = o; const m = new THREE.MeshStandardMaterial(p); if (ns !== undefined) m.normalScale.setScalar(ns); return patch(m, false); };
  const wallTile = std({ color: 0xd9d3c0, roughness: .55, normalMap: rep(T.plastic_n, 3), ns: .22 });
  const M = {
    wall: wallTile,
    paint: std({ map: rep(T.paint, 3), normalMap: rep(T.paint_n, 3), roughness: .46, metalness: .25, ns: .5 }),
    paintD: std({ color: 0x59646c, map: rep(T.paint, 2.2), normalMap: rep(T.paint_n, 2.2), roughness: .5, metalness: .2, ns: .5 }),
    inox: std({ color: 0xcfd6db, roughness: .30, metalness: 1, userData: { inox: 1 } }),
    strap: std({ color: 0xb9bfbf, map: rep(T.paint, 5), normalMap: rep(T.paint_n, 5), roughness: .5, metalness: .2, ns: .13 }),
    post: std({ color: 0x252a2f, roughness: .5, metalness: .3, normalMap: rep(T.paint_n, 3), ns: .5 }),
    steel: std({ map: rep(T.steel, 1.7), roughnessMap: rep(T.steel_r, 1.7), metalnessMap: rep(T.steel_r, 1.7), metalness: .72, roughness: 1 }),
    steelIn: std({ color: 0x9a9488, map: rep(T.steel, 2.4), roughness: .42, metalness: .8, side: THREE.DoubleSide }),
    grime: std({ map: rep(T.grime, 1.2), roughness: .8, normalMap: rep(T.paint_n, 2), ns: .8 }),
    bed: std({ color: 0x9aa1a4, roughness: .48, normalMap: rep(T.plastic_n, 5), ns: .5 }),
    table: std({ color: 0xa3acac, roughness: .5, normalMap: rep(T.plastic_n, 6), ns: .5 }),
    stool: std({ color: 0x4b5054, roughness: .55, normalMap: rep(T.plastic_n, 6), ns: .5 }),
    navy: std({ color: 0x20242e, map: rep(T.cloth, 7), normalMap: rep(T.cloth_n, 7), roughness: .95, ns: .8 }),
    grey: std({ color: 0x7c8399, map: rep(T.cloth, 6), normalMap: rep(T.cloth_n, 6), roughness: .95, ns: .9 }),
    brown: std({ color: 0x8a4a26, map: rep(T.cloth, 9), normalMap: rep(T.cloth_n, 9), roughness: .92, ns: .7 }),
    brownD: std({ color: 0x4d2a1a, map: rep(T.cloth, 9), normalMap: rep(T.cloth_n, 9), roughness: .92, ns: .7 }),
    kraft: std({ color: 0x9b7248, map: rep(T.cloth, 1.2), roughness: .85, normalMap: rep(T.plastic_n, 6), ns: .4 }),
    blue: std({ color: 0x1c62b0, roughness: .32 }), green: std({ color: 0x1f8a4c, roughness: .3 }), greenD: std({ color: 0x0c6b45, roughness: .4 }),
    white: std({ color: 0xe9e9e4, roughness: .5 }), black: std({ color: 0x17181a, roughness: .42 }), dark: std({ color: 0x0b0c0c, roughness: .8 }),
    red: std({ color: 0xa32018, roughness: .4 }), chrome: std({ color: 0xc9c9c6, roughness: .22, metalness: 1 }),
    clear: std({ color: 0xdfe8ea, roughness: .15, transparent: true, opacity: .34, depthWrite: false, side: THREE.DoubleSide }),
    frost: std({ color: 0xe8eceb, roughness: .4, transparent: true, opacity: .8 }),
    slip: std({ color: 0x1b1d1f, roughness: .7 }), slipS: std({ color: 0x43474a, roughness: .9 }),
    paper: std({ color: 0xe9e4d6, roughness: .9 }), water: std({ color: 0x5f6d6a, roughness: .04, metalness: .1, transparent: true, opacity: .8 })
  };
  const tmat = (tex, r = .6, o = {}) => std({ map: tex, roughness: r, ...o });
  const verts = [], planes = []; let bakeId = 0;
  function add(geo, mat, parent = scene, x = 0, y = 0, z = 0, ry = 0) { if (!geo.index) geo = mergeVertices(geo, 1e-4); const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); m.userData.bake = bakeId++; verts.push(m); return m; }
  const G = (x = 0, y = 0, z = 0, ry = 0, p = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };

  // ---------- 光照貼圖平面 ----------
  const AT = 1024;
  function plane(name, o, u, v, n, slot, mat, uvw = 1, uvh = 1, hole = null) { // o 為貼圖左上角；u 向右、v 向下（世界向量）
    const [sx, sy, sw, sh] = slot, g = new THREE.BufferGeometry(), P = [], A = [], U = [];
    const qs = hole ? [[0, 0, 1, hole[1]], [0, hole[3], 1, 1], [0, hole[1], hole[0], hole[3]], [hole[2], hole[1], 1, hole[3]]] : [[0, 0, 1, 1]], Nn = [], Ix = [];
    for (const [a0, b0, a1, b1] of qs) for (const [a, b] of [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]) { Nn.push(...n); P.push(o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b); U.push(a * uvw, (1 - b) * uvh); A.push((sx + a * sw) / AT, 1 - (sy + b * sh) / AT); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('auv', new THREE.Float32BufferAttribute(A, 2));
    const c = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).dot(new THREE.Vector3(...n)); qs.forEach((_, i) => Ix.push(...(c > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(k => k + i * 4))); g.setIndex(Ix);
    const m = new THREE.Mesh(g, mat); m.name = name; scene.add(m); planes.push({ name, o, u, v, n, slot, mesh: m }); return m;
  }
  const pm = o => { const { ns = 1, ...p } = o; const m = new THREE.MeshStandardMaterial(p); m.normalScale.setScalar(ns); return patch(m, true); };
  plane('left', [0, H, 0], [0, 0, -D], [0, -H, 0], [1, 0, 0], [2, 2, 444, 354], pm({ map: T.left, normalMap: T.left_n, roughness: .5, ns: .22 }));
  plane('right', [W, H, -D], [0, 0, D], [0, -H, 0], [-1, 0, 0], [2, 362, 444, 354], pm({ map: T.right, normalMap: T.right_n, roughness: .5, ns: .22 }));
  plane('back', [0, H, -D], [W, 0, 0], [0, -H, 0], [0, 0, 1], [452, 2, 254, 354], pm({ map: T.back, normalMap: T.back_n, roughness: .5, ns: .22 }), 1, 1, [WIN.x0 / W, (H - WIN.y1) / H, WIN.x1 / W, (H - WIN.y0) / H]);
  plane('floor', [0, 0, -D], [W, 0, 0], [0, 0, D], [0, 1, 0], [712, 2, 254, 444], pm({ map: T.floor, normalMap: T.floor_n, roughnessMap: T.floor_r, roughness: 1, ns: .4 }));
  const ceilM = pm({ color: 0xe4dfd2, roughness: .8, normalMap: rep(T.plastic_n, 1), ns: .5 });
  plane('ceil', [0, H, -D], [W, 0, 0], [0, 0, D], [0, -1, 0], [712, 452, 254, 444], ceilM, 5, 8);
  // 走廊
  const cx0 = -2.6, cw = 7.2, cz = 2.0;
  const fl2 = T.floor.clone(); fl2.wrapS = fl2.wrapT = THREE.MirroredRepeatWrapping; fl2.needsUpdate = true;
  plane('cfloor', [cx0, 0, 0], [cw, 0, 0], [0, 0, cz], [0, 1, 0], [2, 724, 444, 124], pm({ color: 0x7d868c, normalMap: rep(T.paint_n, 1), roughness: .34, ns: .25 }), 6, 2);
  plane('copp', [cx0 + cw, H, cz], [-cw, 0, 0], [0, -H, 0], [0, 0, -1], [2, 852, 444, 168], pm({ roughness: .5, map: canvasTex(64, 512, (x, w, h) => { x.fillStyle = '#a5a59e'; x.fillRect(0, 0, w, h); x.fillStyle = '#434c53'; x.fillRect(0, h * .62, w, h); x.fillStyle = '#3c444a'; x.fillRect(0, h * .955, w, h); }) }));
  plane('cceil', [cx0, H, 0], [cw, 0, 0], [0, 0, cz], [0, -1, 0], [452, 904, 444, 116], pm({ color: 0xdedcd4, roughness: .8 }), 6, 2);

  // ---------- 前牆、鐵閘 ----------
  add(rbox(W + .9, .66, .14, .008, .1), M.wall, scene, W / 2, 2.47, .07);
  add(rbox(.42, 2.16, .14, .008, .12), M.wall, scene, -.21, 1.06, .07); add(rbox(.42, 2.16, .14, .008, .12), M.wall, scene, W + .21, 1.06, .07);
  const bars = [], bz = .06;
  for (let i = 0; i < 9; i++) bars.push(at(cyl(.0135, 2.12, 12, 18), .075 + i * .122, 1.07, bz));
  for (const y of [.035, .98, 2.10]) bars.push(at(rbox(1.12, .05, .022, .003, .09), .575, y, bz));
  add(merge(bars), M.inox); add(rbox(.055, 2.14, .07, .004, .1), M.inox, scene, 1.165, 1.07, bz);
  const door = G(0, 0, 0); door.name = 'door'; const db = [];
  for (let i = 0; i < 5; i++) db.push(at(cyl(.0135, 2.06, 12, 18), 1.33 + i * .125, 1.07, bz));
  for (const y of [.045, .98, 2.09]) db.push(at(rbox(.70, .055, .026, .003, .09), 1.565, y, bz));
  for (const x of [1.222, 1.908]) db.push(at(rbox(.045, 2.10, .034, .004, .1), x, 1.07, bz));
  add(merge(db), M.inox, door);
  add(rbox(.30, .40, .05, .006, .07), M.inox, door, 1.355, 1.10, bz); add(merge([at(cyl(.021, .062, 20), 1.33, 1.10, bz, Math.PI / 2), at(rbox(.09, .022, .066, .006), 1.42, 1.17, bz)]), M.chrome, door);
  add(merge([at(cyl(.016, .13, 14), 1.945, .45, bz + .02), at(cyl(.016, .13, 14), 1.945, 1.7, bz + .02)]), M.inox); add(rbox(.045, 2.14, .07, .004, .1), M.inox, scene, 1.975, 1.07, bz);
  const numT = canvasTex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#33383a'; x.font = `800 190px "Arial Narrow",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('14', 128, 140); x.globalCompositeOperation = 'destination-out'; x.fillRect(82, 0, 9, 256); x.fillRect(166, 0, 9, 256); });
  add(new THREE.PlaneGeometry(.30, .30), tmat(numT, .7, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), scene, 1.0, 2.46, .1425);

  // ---------- 走廊佈景 ----------
  for (const s of [-1, 1]) add(rbox(.1, H, cz, .004, .2), M.wall, scene, s < 0 ? cx0 - .05 : cx0 + cw + .05, H / 2, cz / 2);
  add(rbox(1.75, H, .14, .004, .2), M.wall, scene, cx0 + .875 + .2, H / 2, .07); add(rbox(1.75, H, .14, .004, .2), M.wall, scene, cx0 + cw - 1.1, H / 2, .07);
  const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .72), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true })); winGlass.position.set(1.0, 2.08, cz - .012); winGlass.rotation.y = Math.PI; scene.add(winGlass);
  { const w = []; for (let i = 0; i < 13; i++) w.push(at(cyl(.011, .74, 8, 4), .08 + i * .153, 2.08, cz - .06)); w.push(at(rbox(2.0, .05, .09, .005, .1), 1, 1.69, cz - .05), at(rbox(2.0, .05, .09, .005, .1), 1, 2.47, cz - .05), at(rbox(.05, .8, .09, .005, .1), .02, 2.08, cz - .05), at(rbox(.05, .8, .09, .005, .1), 1.98, 2.08, cz - .05)); add(merge(w), M.paintD); }
  const tubes = []; for (const x of [-1.5, 1.0, 3.5]) { add(rbox(1.3, .05, .16, .006, .1), M.white, scene, x, H - .03, 1.0); const t = new THREE.Mesh(cyl(.016, 1.18, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); t.rotation.z = Math.PI / 2; t.position.set(x, H - .085, 1.0); scene.add(t); tubes.push(t); }
  add(merge([at(cyl(.024, cw, 14, 30), 1, H - .16, 1.55, 0, 0, Math.PI / 2), at(cyl(.016, .32, 10, 2), 1.7, H - .16, 1.40, Math.PI / 2), ...[-1.5, .4, 2.6].map(x => at(cyl(.031, .05, 14), x, H - .16, 1.55, 0, 0, Math.PI / 2))]), M.red);
  function fan(parent, blades, R) { // 罩網 + 扇葉（扇葉為動態）
    const g = []; for (let i = 0; i < 5; i++) { const r = R * (i + 1) / 5; g.push(at(new THREE.TorusGeometry(r, .0028, 6, 48), 0, -.12 + .03 * (i / 4) ** 3, 0, Math.PI / 2)); } for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; g.push(at(cyl(.0017, R, 5), Math.cos(a) * R / 2, -.115, Math.sin(a) * R / 2, 0, -a, Math.PI / 2)); g.push(at(cyl(.0017, .1, 5), Math.cos(a) * R, -.045, Math.sin(a) * R)); }
    g.push(at(new THREE.TorusGeometry(R, .004, 6, 48), 0, 0, 0, Math.PI / 2)); add(merge(g), M.paint, parent);
    const s = new THREE.Group(); s.position.y = -.055; parent.add(s); const b = []; for (let i = 0; i < blades; i++) { const p = new THREE.PlaneGeometry(R * .78, R * .36, 6, 3), q = p.attributes.position; for (let k = 0; k < q.count; k++) { const u = q.getX(k) / (R * .78) + .5; q.setY(k, q.getY(k) * (.45 + .75 * u)); } p.rotateX(-Math.PI / 2 + .42); p.translate(R * .5, 0, 0); p.rotateY(i / blades * 6.283); b.push(p); }
    const bg = mergeGeometries(b); bg.computeVertexNormals(); s.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: 0x8c9696, roughness: .5, side: THREE.DoubleSide }))); add(at(cyl(.04, .09, 20), 0, -.045, 0), M.stool, parent); return s;
  }
  // 滾筒風機：不鏽鋼蜂巢孔板盒，貼住床上方天花（跟懲教署囚室安全扇嘅公開相片）
  const VP = .0084, vK = () => { const w = 512, h = 443, n = 8, c = [0, 1, 2].map(() => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q; }), X = c.map(q => q.getContext('2d')), I = X.map(q => q.createImageData(w, h)), p = w / n, ry = h / n, R = p * .335;
    const hx = (x, y) => { let b = 1e9, bx = 0, by = 0; const r0 = Math.round(y / ry); for (let r = r0 - 1; r <= r0 + 1; r++) { const ox = (r & 1) ? p / 2 : 0, k = Math.round((x - ox) / p); for (let j = k - 1; j <= k + 1; j++) { const dx = x - ox - j * p, dy = y - r * ry, d = Math.max(Math.abs(dx), Math.abs(dx) * .5 + Math.abs(dy) * .866); if (d < b) { b = d; bx = dx; by = dy; } } } return [b, bx, by]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [d, dx, dy] = hx(x, y), o = (y * w + x) * 4, a = Math.max(0, Math.min(1, (d - R) / 2 + .5)), e = Math.max(0, 1 - Math.abs(d - R - 2.5) / 3.5), l = Math.hypot(dx, dy) || 1, g = 184 + 10 * Math.sin(y * .9 + x * .013) * Math.sin(x * .05) + 34 * e; I[0].data.set([g, g * 1.008, g * 1.015, 255 * a], o); I[1].data.set([255, 88 + 50 * (1 - e), 235, 255], o); const s = -.62 * e; I[2].data.set([128 + 127 * s * dx / l, 128 - 127 * s * dy / l, 128 + 127 * Math.sqrt(1 - s * s), 255], o); }
    return X.map((q, i) => { q.putImageData(I[i], 0, 0); const t = new THREE.CanvasTexture(c[i]); if (!i) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t; }); };
  const ventG = G(.37, H, -1.15), VL = .86, [vm0, vm1, vm2] = vK(); M.perf = std({ map: vm0, roughnessMap: vm1, metalnessMap: vm1, normalMap: vm2, roughness: 1, metalness: 1, ns: .9 }); M.perf.alphaToCoverage = true; M.ventF = std({ color: 0xaeb4b7, roughness: .36, metalness: .92, normalMap: rep(T.paint_n, 3), ns: .10 }); M.ventIn = std({ color: 0x3b3f41, roughness: .6, metalness: .35, side: THREE.DoubleSide });
  { const S = [[-.17, 0], [-.17, -.20], [.075, -.20], [.17, -.095], [.17, 0]], face = (a, b, l, z0 = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nu = Math.max(2, Math.round(l / .05)), nv = Math.max(2, Math.round(L / .04)), P = [], U = [], Ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const t = j / nv, z = z0 + (i / nu - .5) * l; P.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z); U.push(z / (VP * 8), t * L / (VP * 8 * .866)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i, r = q + nu + 1; Ix.push(q, r, q + 1, q + 1, r, r + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(Ix); g.computeVertexNormals(); return g; };
    const pan = []; for (let i = 0; i < 4; i++) pan.push(face(S[i], S[i + 1], VL)); // 兩塊端板都係孔板
    for (const s of [1, -1]) { const c = [.004, -.092], P = [], U = [], Nn = [], Ix = [], K = [1, .84, .55, 0], E = []; for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const a = S[i], b = S[(i + 1) % 5]; E.push([a[0] + (b[0] - a[0]) * k / 3, a[1] + (b[1] - a[1]) * k / 3]); } // 端板：由邊到中心四圈，烘焙先有光
      for (const k of K) for (const [x, y] of E) { const X = c[0] + (x - c[0]) * k, Y = c[1] + (y - c[1]) * k; P.push(X, Y, s * VL / 2); U.push(X / (VP * 8), Y / (VP * 8 * .866)); Nn.push(0, 0, s); } const n = E.length; for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, q = [a, b, b + n, a, b + n, a + n]; if (s < 0) q.reverse(); Ix.push(...q); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(Ix); pan.push(g); }
    add(merge(pan), M.perf, ventG);
    const fr = []; for (const [x, y] of S) fr.push(at(rbox(.011, .011, VL + .008, .002, .06), x - Math.sign(x) * .003, Math.min(y + .003, -.006), 0)); for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const a = S[i], b = S[(i + 1) % 5], L = Math.hypot(b[0] - a[0], b[1] - a[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]); fr.push(at(rbox(L + .006, .012, .006, .0015, .05), (a[0] + b[0]) / 2 * .985, Math.min((a[1] + b[1]) / 2 * .985, -.006), s * (VL / 2 + .002), 0, 0, an)); }
    for (const z of [-.145, .145]) fr.push(at(rbox(.245, .003, .010, .0008, .05), -.048, -.2005, z)); for (const s of [1, -1]) fr.push(at(rbox(.012, .003, VL, .0008, .06), .17 * s + .010 * s, -.0025, 0));
    add(merge(fr), M.ventF, ventG);
    const sc = []; for (const z of [-.41, -.205, 0, .205, .41]) for (const x of [-.158, .064]) sc.push(at(cyl(.0052, .0022, 14), x, -.2022, z)); add(merge(sc), M.chrome, ventG);
    add(merge([at(new THREE.BoxGeometry(.32, .004, VL - .02), 0, -.010, 0), at(new THREE.BoxGeometry(.004, .18, VL - .02), -.160, -.098, 0), at(new THREE.BoxGeometry(.004, .085, VL - .02), .160, -.050, 0), ...[1, -1].map(s => { const g = new THREE.ShapeGeometry(new THREE.Shape(S.map(([x, y]) => new THREE.Vector2(x * .95, y * .95)))).translate(0, 0, s * (VL / 2 - .010)); return g; }), at(new THREE.BoxGeometry(.004, .10, .60), -.078, -.125, 0, 0, 0, .5), at(new THREE.BoxGeometry(.004, .11, .60), .088, -.075, 0, 0, 0, -.7), at(new THREE.BoxGeometry(.17, .13, .015), 0, -.10, .315), at(new THREE.BoxGeometry(.17, .13, .015), 0, -.10, -.315), at(cyl(.042, .10, 18), 0, -.10, .372, Math.PI / 2)]), M.ventIn, ventG);
    add(merge([at(rbox(.050, .030, .705, .002, .08), 0, -.015, .7885), at(rbox(.062, .036, .040, .003, .03), 0, -.018, .455)]), M.ventF, ventG); }
  const drum = new THREE.Group(); drum.position.set(.002, -.108, 0); ventG.add(drum); { const b = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; b.push(at(new THREE.BoxGeometry(.0016, .017, .60), Math.cos(a) * .050, Math.sin(a) * .050, 0, 0, 0, a + .9)); } for (const z of [-.3, -.1, .1, .3]) b.push(at(cyl(.058, .004, 28), 0, 0, z, Math.PI / 2)); drum.add(new THREE.Mesh(merge(b), new THREE.MeshStandardMaterial({ color: 0x8f9698, roughness: .45, metalness: .5 }))); }
  const wfG = G(2.55, 2.2, cz - .02); wfG.rotation.x = Math.PI / 2; const fanW = fan(wfG, 4, .2);

  // ---------- 囚室燈、花灑 ----------
  const lampG = G(1.0, H, -.72); add(merge([at(rbox(.66, .05, .035, .004, .1), 0, -.02, .165), at(rbox(.66, .05, .035, .004, .1), 0, -.02, -.165), at(rbox(.035, .05, .30, .004, .1), .3125, -.02, 0), at(rbox(.035, .05, .30, .004, .1), -.3125, -.02, 0)]), M.paint, lampG);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(.6, .3), new THREE.MeshBasicMaterial({ color: 0xffffff })); lamp.rotation.x = Math.PI / 2; lamp.position.y = -.03; lampG.add(lamp);
  add(merge([0, 1, 2, 3].map(i => at(cyl(.003, .31, 6), -.2 + i * .133, -.045, 0, Math.PI / 2))), M.paint, lampG);
  const spk = G(1.62, H, -1.15); add(merge([at(cyl(.045, .006, 28), 0, -.003, 0), at(new THREE.TorusGeometry(.045, .004, 8, 28), 0, -.006, 0, Math.PI / 2)]), M.chrome, spk); add(at(cyl(.022, .004, 20), 0, -.0075, 0), M.dark, spk);

  // ---------- 窗：四尺乘一尺，打孔扁鐵 ----------
  { const { x0, x1, y0, y1, n } = WIN, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0, dz = .255, z = -3.504 - dz / 2;
    add(rbox(w + .2, .1, dz, .002, .05), M.wall, scene, cx, y0 - .05, z); add(rbox(w + .2, .1, dz, .002, .05), M.wall, scene, cx, y1 + .05, z); add(rbox(.1, h, dz, .002, .05), M.wall, scene, x0 - .05, cy, z); add(rbox(.1, h, dz, .002, .05), M.wall, scene, x1 + .05, cy, z);
    const g = [], pt = w / n; for (let i = 0; i < n; i++) { const s = new THREE.Shape(); s.moveTo(-.025, -h / 2); s.lineTo(.025, -h / 2); s.lineTo(.025, h / 2); s.lineTo(-.025, h / 2); s.closePath(); for (let k = 0; k < 6; k++) { const q = new THREE.Path(); q.absellipse(0, -h / 2 + (k + .5) * h / 6, .0115, .0115, 0, Math.PI * 2, true); s.holes.push(q); } g.push(at(extr(s, .006, .0008, 1, 14), x0 + (i + .5) * pt, cy, -3.606)); }
    g.push(at(rbox(w, .016, .030, .002, .06), cx, y0 + .008, -3.60), at(rbox(w, .016, .030, .002, .06), cx, y1 - .008, -3.60)); add(merge(g), M.strap).userData.even = 1; }
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0), new THREE.ShaderMaterial({ uniforms: { t: { value: null }, r: { value: new THREE.Vector2(1, 1) }, flat_: { value: 0 }, c: { value: new THREE.Color() }, k: { value: 1 } }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform vec2 r;uniform float flat_;uniform vec3 c;uniform float k;void main(){gl_FragColor=vec4(flat_>.5?c:texture2D(t,gl_FragCoord.xy/r).rgb*k,1.);}' })); portal.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, -3.752); scene.add(portal);

  // ---------- 矮牆 ----------
  add(rbox(.88, .98, .10, .012, .05), M.wall, scene, .44, .49, -2.21);

  // ---------- 膠床 ----------
  const bed = G(.375, 0, -1.17);
  add(rbox(.73, .055, 1.92, .022, .05, p => p.y > .02 ? -.007 * Math.max(0, 1 - (p.x / .31) ** 6) * Math.max(0, 1 - (p.z / .90) ** 10) : 0), M.bed, bed, 0, .485, 0);
  { const s = roundPoly([[-.95, 0], [-.80, 0], [-.77, .385], [.77, .385], [.80, 0], [.95, 0], [.95, .465], [-.95, .465]], .03); for (const x of [.325, -.36]) add(at(extr(s, .022, .006, 1, 10), x, 0, 0, 0, Math.PI / 2), M.bed, bed); for (const z of [-.93, .90]) add(rbox(.66, .44, .035, .008, .07), M.bed, bed, 0, .24, z); }

  // ---------- 不銹鋼廁所連洗手盆 ----------
  const san = G(.30, 0, -3.5), rivets = [];
  add(rbox(.38, .64, .47, .007, .055), M.steel, san, 0, .32, .24);
  { const s = roundPoly([[-.19, -.235], [.19, -.235], [.19, .235], [-.19, .235]], .008); const h = new THREE.Path(); h.absellipse(0, -.045, .142, .135, 0, Math.PI * 2, true); s.holes.push(h); add(at(extr(s, .19, .003, 4, 36), 0, .832, .24, Math.PI / 2), M.steel, san); }
  { const b = new THREE.SphereGeometry(.1, 40, 18, 0, 6.2832, Math.PI / 2, Math.PI / 2); b.scale(1.42, 1.25, 1.35); inside(b); add(b, M.steelIn, san, 0, .834, .285); add(at(cyl(.019, .004, 20), 0, .712, .285), M.dark, san); add(at(new THREE.TorusGeometry(.021, .003, 8, 24), 0, .714, .285, Math.PI / 2), M.chrome, san); }
  add(rbox(.38, .16, .115, .006, .05), M.steel, san, 0, .912, .0625);
  add(merge([at(cyl(.017, .02, 20), .07, .905, .128, Math.PI / 2), at(rbox(.036, .022, .05, .006), -.02, .885, .14)]), M.chrome, san);
  add(rbox(.006, .50, .34, .0028, .07), M.steel, san, .192, .36, .235);
  for (const y of [.13, .28, .44, .59]) for (const z of [.08, .39]) rivets.push(at(new THREE.SphereGeometry(.0055, 8, 6), .195, y, z)); for (const z of [.155, .315]) for (const y of [.125, .595]) rivets.push(at(new THREE.SphereGeometry(.0055, 8, 6), .195, y, z));
  for (const x of [-.15, -.05, .05, .15]) rivets.push(at(new THREE.SphereGeometry(.005, 8, 6), x, .97, .12)); add(merge(rivets), M.chrome, san);
  const btn = add(at(cyl(.018, .014, 24), 0, 0, 0, Math.PI / 2), M.chrome, san, .10, .57, .482); add(at(cyl(.009, .016, 18), .10, .57, .484, Math.PI / 2), M.blue, san);
  { const oval = (rx, rz) => { const s = new THREE.Shape(); s.absellipse(0, 0, rx, rz, 0, Math.PI * 2); return s; };
    add(at(extr(oval(.155, .245), .345, .004, 8, 44), 0, .35, .70, Math.PI / 2), M.grime, san);
    const s = oval(.183, .285), h = new THREE.Path(); h.absellipse(0, .012, .118, .205, 0, Math.PI * 2, true); s.holes.push(h); add(at(extr(s, .05, .009, 1, 48), 0, .415, .72, Math.PI / 2), M.steel, san);
    const b = new THREE.SphereGeometry(.1, 40, 18, 0, 6.2832, Math.PI / 2, Math.PI / 2); b.scale(1.2, 2.5, 2.08); inside(b); add(b, M.steelIn, san, 0, .413, .732); }
  const wc = add(at(new THREE.CircleGeometry(.092, 36), 0, 0, 0, -Math.PI / 2), M.water, san, 0, .235, .745); wc.scale.z = 1.6;
  add(merge([[.565, .985], [.665, .985]].map(([x, y]) => at(cyl(.017, .008, 16), x, y, -3.497, Math.PI / 2))), M.greenD);

  // ---------- 三角膠枱、櫈 ----------
  const TY = .72, tri = roundPoly([[1.975, -3.475], [1.33, -3.475], [1.975, -2.83]], .05);
  { const toXZ = g => { g.rotateX(Math.PI / 2); return g; }; // shape(x,z) → 世界
    const t = new THREE.ShapeGeometry(tri, 8); add(toXZ(extr(tri, .035, .012, 1, 10)).translate(0, TY - .012, 0), M.table); t.dispose();
    const arch = roundPoly([[-.40, 0], [-.27, 0], [-.235, .52], [.235, .52], [.27, 0], [.40, 0], [.44, .68], [-.44, .68]], .045);
    add(at(extr(arch, .024, .007, 1, 14), 1.640, 0, -3.170, 0, -Math.PI / 4), M.table); add(rbox(.12, .68, .05, .012, .08), M.table, scene, 1.40, .34, -3.44); add(rbox(.05, .68, .12, .012, .08), M.table, scene, 1.95, .34, -2.91); }
  const stool = G(1.43, 0, -2.80, .5); { // 方形膠櫈：四隻角腳，底下冇圈
    const seat = rbox(.30, .034, .30, .013, .03, v => .0022 * Math.max(0, 1 - Math.max(Math.abs(v.x), Math.abs(v.z)) / .12) * -(v.y > .012)); add(seat, M.stool, stool, 0, .426, 0);
    const rim = []; for (const a of [0, 1, 2, 3]) { const g = rbox(.262, .052, .011, .004, .05); g.translate(0, .388, .1335); g.rotateY(a * Math.PI / 2); rim.push(g); } add(merge(rim), M.stool, stool);
    const leg = []; for (const a of [0, 1, 2, 3]) for (const f of [0, 1]) { const g = rbox(.062, .412, .011, .004, .05), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i) + .206, t = 1 - y / .412; q.setX(i, .1385 - (.031 - q.getX(i)) * (1 - .36 * t)); q.setZ(i, q.getZ(i) + .133); q.setY(i, y); const k = 1 + .115 * t; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } if (f) { const ix = g.index; g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); if (ix) for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } else for (const A of Object.values(g.attributes)) for (let i = 0; i < A.count; i += 3) for (let c = 0; c < A.itemSize; c++) { const b = A.array[(i + 1) * A.itemSize + c]; A.array[(i + 1) * A.itemSize + c] = A.array[(i + 2) * A.itemSize + c]; A.array[(i + 2) * A.itemSize + c] = b; } } g.rotateY(a * Math.PI / 2); g.computeVertexNormals(); weldNormals(g); leg.push(g); } add(merge(leg), M.stool, stool);
    add(rbox(.078, .0012, .020, .0005, .03), M.dark, stool, 0, .4423, 0); }

  // ---------- 物品 ----------
  const items = {}; const reg = (id, g, pad = .012) => { g.userData.item = id; items[id] = { obj: g, pad }; return g; };
  const wob = (a, f) => { const p = rr(0, 9); return v => a * (Math.sin(v.x * f + p) * Math.sin(v.z * f * 1.3 + p * 2) + .5 * Math.sin((v.x + v.z) * f * 2.1 + p)); };
  function folded(parent, w, h, d, n, mat, y = 0) { for (let i = 0; i < n; i++) { const t = h / n; add(rbox(w * rr(.95, 1), t * 1.08, d * rr(.95, 1), t * .5, .035, wob(t * .10, 17)), mat, parent, rr(-.006, .006), y + t * (i + .5), rr(-.006, .006), rr(-.03, .03)); } }
  { const g = reg('blanket', G(.40, .512, -1.90, .05)); folded(g, .46, .27, .32, 5, M.navy); folded(g, .42, .05, .27, 2, M.grey, .272); }
  { const g = reg('clothes', G(.39, .512, -1.46, -.12)); folded(g, .30, .055, .25, 3, M.brownD); folded(g, .29, .05, .24, 2, M.brown, .056);
    const c = []; for (const s of [-1, 1]) c.push(at(rbox(.075, .012, .035, .005, .02), s * .036, .113, .075, 0, s * .5, 0)); add(merge(c), M.brown, g); add(merge([0, 1, 2].map(i => at(cyl(.0055, .003, 12), 0, .114, .045 - i * .045))), M.brownD, g); add(rbox(.05, .002, .02, .0009), M.white, g, .085, .110, .0); }
  { const g = reg('bowl', G(.36, .512, -1.10)); add(lathe([[0, .0], [.045, 0], [.05, .006], [.072, .045], [.077, .052], [.074, .052], [.068, .044], [.045, .008], [0, .007]]), M.blue, g); const s = G(.012, .035, .0, .7, g); s.rotation.z = .30; add(merge([at(rbox(.13, .005, .012, .002, .03), .07, .012, 0), (() => { const b = new THREE.SphereGeometry(.02, 18, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2); b.scale(1.35, .35, .95); return at(b, -.012, .012, 0); })()]), M.white, s); s.children[0].material = std({ color: 0xe9e9e4, roughness: .4, side: THREE.DoubleSide }); }
  { const g = reg('files', G(.37, .512, -.66, -.18)); for (let i = 0; i < 5; i++) add(rbox(.235, .0035, .32, .0014, .06), M.kraft, g, rr(-.008, .008), .002 + i * .004, rr(-.008, .008), rr(-.05, .05)); const f = new THREE.PlaneGeometry(.235, .32, 8, 1); f.rotateX(-Math.PI / 2); const q = f.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) / .235 + .5; q.setY(i, .035 * (1 - u) * (1 - u) * 1.6); } f.computeVertexNormals(); const m = add(f, M.kraft.clone(), g, .24, .012, .01, -.05); patch(m.material, false); m.material.side = THREE.DoubleSide; }
  function slipper(p, x, s) { const g = G(x, 0, 0, s * -.07, p); const sh = new THREE.Shape(); sh.moveTo(-.036, -.12); sh.bezierCurveTo(-.045, -.03, -.052, .05, -.045, .10); sh.bezierCurveTo(-.035, .15, .035, .15, .048, .09); sh.bezierCurveTo(.05, .03, .038, -.04, .036, -.12); sh.bezierCurveTo(.03, -.155, -.03, -.155, -.036, -.12); add(at(extr(sh, .014, .004, 1, 20), 0, .022, 0, Math.PI / 2, 0, 0), M.slipS, g); add(at(extr(sh, .003, .003, 1, 20), 0, .026, 0, Math.PI / 2, 0, 0), M.slip, g);
    const b = new THREE.CylinderGeometry(.049, .053, .085, 26, 4, true, -Math.PI / 2, Math.PI); b.rotateX(-Math.PI / 2); b.scale(1, .95, 1); const m = add(b, std({ color: 0x1b1d1f, roughness: .7, side: THREE.DoubleSide }), g, 0, .018, .055); m.rotation.x = .16; }
  { const g = reg('slippers', G(.92, 0, -.52, Math.PI + .25)); slipper(g, -.06, -1); slipper(g, .06, 1); }
  { const g = reg('roll', G(.20, .98, -2.21)); add(lathe([[.021, 0], [.050, 0], [.053, .003], [.053, .097], [.050, .10], [.021, .10], [.021, 0]], 48), tmat(canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#f0eee8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(120,110,90,${.03 + Math.random() * .04})`; x.fillRect(Math.random() * 64, Math.random() * 64, 3, 3); } }), .95), g); }
  { // 毛巾搭喺矮牆
    const g = reg('towel', G(.60, .985, -2.21)), n = 40, p = new THREE.PlaneGeometry(.30, 1, 16, n), q = p.attributes.position, hw = .054, a = .22, b = .30, tot = a + b + 2 * hw; for (let i = 0; i < q.count; i++) { const x = q.getX(i), t = (q.getY(i) + .5) * tot, f = .004 * Math.sin(x * 60) + .003 * Math.sin(x * 23 + 1); let y, z; if (t < a) { y = -(a - t); z = -hw - Math.abs(f) - .002; } else if (t < a + 2 * hw) { y = .004 + Math.abs(f) * .3; z = t - a - hw; } else { y = -(t - a - 2 * hw); z = hw + Math.abs(f) + .002; } q.setXYZ(i, x * (1 - .05 * Math.abs(y)), y, z); } inside(p);
    add(p, std({ side: THREE.DoubleSide, roughness: 1, normalMap: rep(T.cloth_n, 5, 10), ns: 1, map: canvasTex(256, 512, (x, w, h) => { x.fillStyle = '#ebe8df'; x.fillRect(0, 0, w, h); x.fillStyle = '#b3262a'; x.fillRect(0, 38, w, 7); x.fillRect(0, 52, w, 3); x.fillRect(0, 468, w, 7); x.fillRect(0, 460, w, 3); x.save(); x.translate(w / 2, 395); x.scale(1, -1); x.scale(1, -1); x.font = '700 44px ' + SERIF; x.textAlign = 'center'; x.fillText('早　晨', 0, 0); x.restore(); }) }), g).rotation.y = 0; }
  { const g = reg('soap', G(.415, .832, -3.10, .2)); add(rbox(.10, .03, .07, .010, .03), M.clear, g, 0, .016, 0); add(rbox(.075, .018, .045, .009, .02), std({ color: 0xd9e4ee, roughness: .5 }), g, 0, .016, 0); }
  { const g = reg('wash', G(.0, 0, 0)); for (const [x, s, m] of [[.375, 1, M.green], [.450, .9, M.greenD]]) { const b = G(x, .992, -3.443, .3, g); b.scale.set(1.24, 1.06, .70); add(lathe([[0, 0], [.027, 0], [.030, .004], [.030, .105], [.026, .122], [.012, .132], [.012, .142], [0, .142]].map(p => [p[0] * s, p[1] * s]), 32), m, b); add(at(cyl(.013 * s, .022 * s, 20), 0, .152 * s, 0), M.white, b); add(at(new THREE.CylinderGeometry(.0305 * s, .0305 * s, .06 * s, 24, 1, true, -.9, 1.8), 0, .055 * s, 0), M.white, b); } }
  { const g = reg('cup', G(.19, .992, -3.443)); add(lathe([[0, 0], [.030, 0], [.036, .085], [.034, .085], [.0285, .003], [0, .003]], 32), M.frost, g); }
  function brush() { const g = new THREE.Group(); const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, .03, .001], [0, .07, .004], [0, .115, 0], [0, .15, -.001], [0, .182, 0]].map(p => new THREE.Vector3(...p))); const t = new THREE.TubeGeometry(c, 30, .0046, 10); const q = t.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = y < .1 ? 1.15 : .75; q.setX(i, q.getX(i) * k * (y < .1 ? 1.25 : 1.2)); } t.computeVertexNormals(); add(t, std({ color: 0x2f7fb8, roughness: .28 }), g); add(rbox(.0125, .031, .0055, .0025, .02), M.white, g, 0, .183, 0); const br = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) br.push(at(cyl(.0013, .011, 5), -.0043 + i * .0029, .1705 + j * .0031, .008, Math.PI / 2 + rr(-.09, .09), 0, rr(-.05, .05))); add(merge(br), std({ color: 0xdfeaf2, roughness: .8 }), g); return g; }
  { const g = reg('toothbrush', brush(), .015); scene.add(g); g.position.set(.182, .998, -3.44); g.rotation.set(-.08, .5, .12); }
  { const g = reg('paste', G(.395, .997, -2.20, .25)); const t = rbox(.034, .030, .13, .014, .012), q = t.attributes.position; for (let i = 0; i < q.count; i++) { const k = (q.getZ(i) + .065) / .13; q.setY(i, q.getY(i) * (.12 + .88 * k)); q.setX(i, q.getX(i) * (1.25 - .25 * k)); } weldNormals(t); add(t, std({ color: 0xe8ecee, roughness: .35 }), g, 0, .0, 0); add(rbox(.0405, .0215, .045, .010, .02), std({ color: 0xc43a32, roughness: .35 }), g, 0, 0, .0); add(at(cyl(.011, .02, 20), 0, 0, .075, Math.PI / 2), M.white, g); }

  // 書
  const spine = (t, a, bg, fg, st) => canvasTex(96, 640, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); if (st) { x.fillStyle = st; x.fillRect(0, 26, w, 8); x.fillRect(0, h - 90, w, 8); } x.fillStyle = fg; x.textAlign = 'center'; x.font = `700 62px ${SERIF}`;[...t].forEach((c, i) => x.fillText(c, w / 2, 112 + i * 76)); x.font = `500 32px ${SANS}`;[...a].forEach((c, i) => x.fillText(c, w / 2, h - 90 - (a.length - i) * 34 - 6)); x.globalAlpha = .18; for (let i = 0; i < 40; i++) { x.fillStyle = '#fff'; x.fillRect(Math.random() * w, Math.random() * h, 1, Math.random() * 60); } });
  const cover = (t, bg, fg) => canvasTex(360, 512, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(24, 24, w - 48, h - 48); x.fillStyle = fg; x.textAlign = 'center'; x.font = `700 74px ${SERIF}`;[...t].forEach((c, i) => x.fillText(c, w / 2, 140 + i * 88)); });
  const BK = [['sanguo', '三國演義', '羅貫中', '#7c1f1b', '#ecd9a6', '#c79a4a', .046, .205], ['shuihu', '水滸傳', '施耐庵', '#1e3a3a', '#e6dcc0', '#b08a4c', .052, .205], ['orwell84', '一九八四', '奧威爾', '#d8d4c8', '#1c1c1c', '#a3241c', .026, .19], ['animal', '動物農莊', '奧威爾', '#5a6b32', '#f1ead2', null, .016, .185], ['bible', '聖經', '和合本', '#15161a', '#c9a24e', '#8f7134', .042, .188], ['guanyin', '觀音經', '普門品', '#d49a24', '#7a1a12', '#7a1a12', .013, .178]];
  let bx = 1.475; for (const [id, t, a, bg, fg, st, th, h] of BK) { const g = reg(id, G(bx + th / 2, TY, -3.395), id === 'guanyin' ? .010 : .004); const d = .14; add(rbox(th - .006, h - .008, d - .006, .001, .04), id === 'bible' ? M.red : M.paper, g, 0, h / 2, -.002); const cm = std({ color: bg, roughness: .55 }); for (const s of [-1, 1]) add(rbox(.0028, h, d, .001, .05), cm, g, s * (th / 2 - .0014), h / 2, 0); add(rbox(th, h, .003, .001, .05), cm, g, 0, h / 2, d / 2);
    add(at(new THREE.PlaneGeometry(th * .98, h * .99, 1, 8), 0, h / 2, d / 2 + .0021), tmat(spine(t, a, bg, fg, st), .5), g); add(at(new THREE.PlaneGeometry(d * .98, h * .99, 4, 6), -th / 2 - .0006, h / 2, 0, 0, -Math.PI / 2), tmat(cover(t, bg, fg), .5), g); bx += th + .0015; }
  items.animal.obj.rotation.z = -.0;
  { // 收音機連耳筒
    const g = reg('radio', G(1.535, TY + .012, -3.17, .35)); g.rotation.x = 0; const b = G(0, 0, 0, 0, g);
    add(rbox(.094, .022, .058, .007, .02), M.black, b); add(at(new THREE.PlaneGeometry(.046, .046), -.019, .01125, 0, -Math.PI / 2), tmat(canvasTex(128, 128, (x) => { x.fillStyle = '#2a2c2e'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#0a0a0a'; for (let i = 0; i < 11; i++) for (let j = 0; j < 11; j++) { x.beginPath(); x.arc(9 + i * 11, 9 + j * 11, 3, 0, 7); x.fill(); } }), .5, { metalness: .2 }), b);
    add(at(new THREE.PlaneGeometry(.038, .016), .025, .01125, -.013, -Math.PI / 2), tmat(canvasTex(256, 108, (x, w, h) => { x.fillStyle = '#e4dfcf'; x.fillRect(0, 0, w, h); x.fillStyle = '#222'; x.font = '600 26px Arial'; ['88', '92', '96', '100', '104', '108'].forEach((s, i) => x.fillText(s, 6 + i * 42, 44)); for (let i = 0; i < 31; i++) x.fillRect(10 + i * 7.8, 60, 2, i % 5 ? 14 : 26); x.fillStyle = '#c22'; x.fillRect(128, 0, 4, h); }), .3), b);
    add(merge([at(cyl(.012, .006, 28), .047, .001, .012, 0, 0, Math.PI / 2), at(cyl(.0085, .005, 24), .032, .0125, .014), at(cyl(.0085, .005, 24), .012, .0125, .014)]), M.chrome, b);
    const pt = [[-.047, 0, .012], [-.075, -.009, .03], [-.06, -.010, .075], [-.005, -.010, .085], [.03, -.010, .06], [.06, -.010, .075], [.085, -.010, .055]].map(p => new THREE.Vector3(...p)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt), 60, .0013, 6), M.black, g); const p2 = [[.03, -.010, .06], [.04, -.010, .09], [.07, -.010, .10]].map(p => new THREE.Vector3(...p)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p2), 20, .0011, 6), M.black, g);
    for (const p of [[.088, -.005, .052], [.073, -.005, .102]]) { add(at(new THREE.SphereGeometry(.0075, 16, 12), ...p), M.black, g); add(at(cyl(.0055, .004, 14), p[0], p[1] + .006, p[2]), M.stool, g); } }
  { const g = reg('mug', G(1.86, TY, -3.02, 2.6)); add(lathe([[0, 0], [.036, 0], [.040, .004], [.042, .082], [.040, .084], [.037, .008], [0, .006]], 36), M.frost, g); add(lathe([[.0445, .076], [.0455, .080], [.0455, .100], [.042, .104], [0, .104]], 40), M.white, g); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.036, .070], [.058, .073], [.074, .060], [.076, .042], [.066, .024], [.036, .018]].map(p => new THREE.Vector3(p[0], p[1], 0))), 36, .0052, 10), M.frost, g); }
  { const g = reg('tissue', G(1.80, TY + .013, -3.25, .75)); add(rbox(.108, .026, .055, .007, .02), tmat(canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#33418f'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, 44, w, 40); x.fillStyle = '#33418f'; x.font = '700 32px ' + SANS; x.textAlign = 'center'; x.fillText('紙　巾', w / 2, 76); }), .35), g); const uv = g.children[0].geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / .108 + .5, uv.getY(i) / .055 + .5); }
  { const g = reg('snack', G(1.87, TY, -3.385, -.5)); g.rotation.x = -.16; const b = rbox(.12, .165, .034, .015, .012, v => .006 * Math.sin(v.y * 45) * Math.sin(v.x * 38)), q = b.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i) / .0825; q.setZ(i, q.getZ(i) * (1 - Math.abs(y) ** 5 * .93)); } weldNormals(b); const uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / .12 + .5, uv.getY(i) / .165 + .5); add(b, tmat(canvasTex(256, 352, (x, w, h) => { x.fillStyle = '#d6561c'; x.fillRect(0, 0, w, h); x.fillStyle = '#f3c230'; x.beginPath(); x.ellipse(w / 2, 150, 104, 66, -.15, 0, 7); x.fill(); x.fillStyle = '#7d1d12'; x.textAlign = 'center'; x.font = '900 62px ' + SANS; x.fillText('蝦片', w / 2, 172); x.fillStyle = '#fff'; x.font = '700 26px ' + SANS; x.fillText('香脆口味', w / 2, 270); }), .3), g, 0, .083, 0); }
  { const g = reg('news', G(1.70, TY + .006, -3.02, .80)); const nt = canvasTex(420, 300, (x, w, h) => { x.fillStyle = '#d9d5ca'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1d1d'; x.font = '900 40px ' + SERIF; x.fillText('港聞　要聞', 16, 46); for (let c = 0; c < 4; c++) for (let l = 0; l < 26; l++) { x.fillStyle = `rgba(30,30,30,${.35 + Math.random() * .3})`; x.fillRect(16 + c * 101, 66 + l * 9, 60 + Math.random() * 30, 3.5); } x.fillStyle = '#75797b'; x.fillRect(118, 66, 190, 110); }); for (let i = 0; i < 3; i++) { const b = rbox(.20, .0042, .14, .002, .03, wob(.0012, 26)), uv = b.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / .2 + .5, uv.getY(k) / .14 + .5); add(b, tmat(nt, .95), g, 0, i * .0046 - .003, 0, i * .02); } }

  // 牆上告示
  const notice = reg('notice', G(W - .004, 1.52, -1.02, -Math.PI / 2)); add(new THREE.PlaneGeometry(.21, .297, 6, 8), tmat(canvasTex(744, 1052, (x, w, h) => { x.fillStyle = '#ece9df'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b1b1b'; x.textAlign = 'center'; x.font = '900 62px ' + SANS; x.fillText('每日作息', w / 2, 118); x.fillRect(70, 150, w - 140, 5); x.textAlign = 'left'; x.font = '500 41px ' + SANS;[['06:45', '起床　整理床鋪'], ['07:00', '早餐'], ['09:00', '工作'], ['12:00', '午餐'], ['14:00', '工作'], ['16:30', '晚餐'], ['19:00', '自由時間'], ['22:00', '熄燈']].forEach(([a, b], i) => { x.font = '700 44px Arial'; x.fillText(a, 92, 236 + i * 84); x.font = '500 41px ' + SANS; x.fillText(b, 260, 236 + i * 84); }); x.font = '400 27px ' + SANS; x.fillStyle = '#555'; x.fillText('特別組：以上活動均於囚室內進行，', 92, 930); x.fillText('每日另有一小時戶外活動。', 92, 968); }), .75), notice);
  add(merge([[-.09, .135], [.09, .135], [-.09, -.135], [.09, -.135]].map(([x, y]) => at(rbox(.03, .014, .001, .0004), x, y, .0008, 0, 0, .5))), M.frost, notice);
  add(new THREE.PlaneGeometry(.08, .09), tmat(canvasTex(128, 144, (x, w, h) => { x.fillStyle = '#eee'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b3211c'; x.lineWidth = 9; x.beginPath(); x.arc(64, 60, 42, 0, 7); x.moveTo(35, 30); x.lineTo(93, 90); x.stroke(); x.fillStyle = '#111'; x.fillRect(38, 56, 46, 9); x.font = '700 19px ' + SANS; x.textAlign = 'center'; x.fillText('不准吸煙', 64, 130); }), .7), scene, 1.02, 1.64, -3.496);

  // 緊急召喚掣
  const call = reg('call', G(W - .004, 1.45, -.775, -Math.PI / 2), .02); add(rbox(.088, .138, .007, .003, .03), M.inox, call, 0, 0, .0035);
  add(merge([[-.035, .06], [.035, .06], [-.035, -.06], [.035, -.06]].map(([x, y]) => at(cyl(.0035, .002, 12), x, y, .0078, Math.PI / 2))), M.chrome, call);
  add(at(new THREE.TorusGeometry(.0235, .0032, 12, 40), 0, -.006, .0085), M.chrome, call); const callB = G(0, -.006, 0, 0, call); { const cap = lathe([[.0205, .004], [.0205, .010], [.0185, .0135], [.012, .0160], [0, .0165]], 40); cap.rotateX(Math.PI / 2); add(cap, M.chrome, callB); }
  add(new THREE.PlaneGeometry(.070, .020), std({ transparent: true, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, map: canvasTex(420, 120, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#a3201a'; x.textAlign = 'center'; x.font = '900 60px ' + SANS; x.fillText('緊急召喚', w / 2, 58); x.font = '700 32px Arial'; x.fillText('EMERGENCY', w / 2, 104); }) }), call, 0, .040, .0074);
  add(merge([-2, -1, 0, 1, 2].map(i => at(rbox(.0032, .015, .001, .0004), i * .0075, -.050, .0074))), M.dark, call); const led = new THREE.Mesh(new THREE.SphereGeometry(.0030, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3a0c0a })); led.position.set(.030, -.050, .0078); call.add(led);

  // 鋪開咗嘅床單同被（平時收埋；燈光當係喺床面上面少少計）
  const made = G(0, 0, 0); made.name = 'made'; const cloth = (nu, nv, mat) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv); const m = add(g, mat, made); m.userData.lift = .16; m.frustumCulled = false; m.userData.nu = nu; m.userData.nv = nv; return m; };
  const spread = { g: made, sheet: cloth(30, 56, M.grey.clone()), quilt: cloth(44, 64, std({ map: rep(T.cloth, 7), normalMap: rep(T.cloth_n, 7), roughness: .95, ns: .8, side: THREE.DoubleSide, vertexColors: true })) }; patch(spread.sheet.material, false); spread.sheet.material.side = THREE.DoubleSide; dress(spread, 1, 1, 0); made.visible = false;

  // 固定設施互動代理（隱形方塊）
  const proxies = []; const box = (id, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.item = id; scene.add(m); proxies.push(m); };
  box('basin', .40, .16, .42, .30, .80, -3.26); box('basin', .40, .16, .13, .30, .92, -3.43); box('toilet', .40, .62, .40, .30, .33, -3.26); box('toilet', .40, .46, .62, .30, .23, -2.76);
  box('bed', .74, .10, 1.92, .375, .465, -1.17); box('window', 1.24, .32, .12, .70, 2.35, -3.52); box('stool', .36, .46, .36, 0, .23, 0); stool.add(proxies[proxies.length - 1]); box('table', .62, .72, .62, 1.70, .36, -3.18); box('gate', 1.12, 2.1, .06, .58, 1.07, .06); box('lock', .75, 2.1, .06, 1.57, 1.07, .06); box('fan', .38, .22, .92, .37, H - .11, -1.15); box('lamp', .66, .05, .36, 1, H - .03, -.72); box('sprinkler', .12, .03, .12, 1.62, H - .012, -1.15); box('wallhalf', .88, .98, .10, .44, .49, -2.21);

  return { TY, call, callB, led, spread, scene, T, M, L, items, proxies, verts, planes, san, stool, portal, door, btn, drum, fanW, lamp, tubes, winGlass, brush, rep, lm: { lmT, lmC, lmD }, AT, SERIF, SANS };
}
// 床單同被：u1、u2 ＝ 攤開進度（好似卷軸咁由床頭碌去床尾），lie ＝ 有人瞓喺入面
const NV = new THREE.Color(0x20242e), GY = new THREE.Color(0x7c8399);
export function dress(sp, u1, u2, lie, t = 0) {
  const wr = (x, z, a) => a * (Math.sin(x * 11 + z * 5) * Math.sin(z * 8.5 - x * 4) + .55 * Math.sin(x * 23 - z * 13 + 1.7) + .30 * Math.sin(z * 37 + x * 9)), W0 = .020;
  const lay = (m, z0, z1, u, y0, amp, over, flap) => { const { nu, nv } = m.userData, p = m.geometry.attributes.position, L = z1 - z0 + flap, f = u * (L + .02), R = .018 + .050 * Math.sqrt(Math.max(0, 1 - u)), col = flap && !m.geometry.attributes.color ? new Float32Array(p.count * 3) : null;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, s = j / nv * L, a = W0 + i / nu * (.727 + over), fl = s < flap; let x = Math.min(a, .747), y = y0 + wr(a, z0 + s, amp) * (.35 + .65 * Math.min(1, (.75 - x) * 14 + .1)), z = fl ? z0 + (flap - s) : z0 + (s - flap); if (fl) y += .016 + .004 * Math.sin(a * 9); else if (flap && s < flap * 2) y += .004;
      const o = a - .747; if (o > 0 && over < .05) { x = .7455; y = y0 - o; } else if (o > 0) { x = .747 + .021 * Math.sin(Math.min(1, o / .02) * 1.57) + .010 * Math.sin((z0 + s) * 19) * Math.min(1, o / .1) + (fl ? .010 : 0); y = y0 - o + .006 + .010 * Math.sin((z0 + s) * 6.5) * Math.min(1, o / .1); }
      if (lie && flap && o <= 0) { const q = z - z0, lx = (x - .39) / .245, pr = Math.exp(-(((x - .295) / .070) ** 2)) + Math.exp(-(((x - .485) / .070) ** 2)), sm = Math.min(1, Math.max(0, (q - .35) / .4)), leg = 1 - sm * (.34 - .34 * Math.min(1, pr)), h = .17 - .055 * sm + .10 * Math.min(1, pr) * Math.exp(-(((q - 1.18) / .08) ** 2)); y += lie * h * leg * Math.max(0, 1 - lx * lx) ** .7 * Math.min(1, .35 + q * 4) * (q > 1.27 ? Math.max(0, 1 - (q - 1.27) / .1) : 1); }
      if (s > f) { const e = s - f, an = Math.min(e / R, 40), r = R * (1 - .012 * Math.min(an, 40)); const zf = fl ? z0 + (flap - f) : z0 + (f - flap), dr = fl ? -1 : 1; z = zf + dr * r * Math.sin(an); y = y0 + .006 + R - r * Math.cos(an) + (flap && f < flap ? .02 : 0); if (o > 0) { x = .747 + o * .35; y -= o * .5; } }
      p.setXYZ(k, x, y, z); if (col) { const c = fl ? GY : NV; col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; } }
    if (col) m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); p.needsUpdate = true; m.geometry.computeVertexNormals(); const n = m.geometry.attributes.normal; for (let i = 0; i < n.count; i++) { const out = p.getX(i) > .7475; if (out ? n.getX(i) < 0 : n.getY(i) < -.02) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } };
  lay(sp.sheet, -2.10, -.225, u1, .5155, .0011, .006, 0); lay(sp.quilt, -1.63, -.235, u2, .526, .0038, .15, .15); sp.quilt.visible = u2 > .001; sp.sheet.visible = u1 > .001;
}
export const LIGHTS = { // 中心, 半邊向量 u, v, 法線
  T: [[-1.5, H - .09, 1, .59, 0, 0, 0, 0, .05, 0, -1, 0], [1, H - .09, 1, .59, 0, 0, 0, 0, .05, 0, -1, 0], [3.5, H - .09, 1, .59, 0, 0, 0, 0, .05, 0, -1, 0]],
  C: [[1, H - .052, -.72, .28, 0, 0, 0, 0, .13, 0, -1, 0]],
  D: [[1, 2.08, 1.93, .93, 0, 0, 0, .34, 0, 0, 0, -1], [.70, 2.3525, -3.745, .605, 0, 0, 0, .15, 0, 0, 0, 3]] // 第二項：對海嗰隻窗，亮度三倍
};
export function applyBake(cell, bake) {
  const get = k => Uint8Array.from(atob(bake[k]), c => c.charCodeAt(0)); const V = ['bT', 'bC', 'bD'].map(get); let o = 0;
  for (const m of cell.verts) { const n = m.geometry.attributes.position.count; V.forEach((a, i) => m.geometry.setAttribute(['bT', 'bC', 'bD'][i], new THREE.BufferAttribute(a.slice(o * 3, (o + n) * 3), 3, true))); if (m.userData.even) { const N = m.geometry.attributes.normal; for (const b of ['bT', 'bC', 'bD']) { const A = m.geometry.attributes[b].array, S = {}; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { const k = [N.getX(i), N.getY(i), N.getZ(i)].map(v => Math.round(v * 1.4)).join(), q = S[k] ||= [0, 0, 0, 0]; if (!p) { q[0] += A[i * 3]; q[1] += A[i * 3 + 1]; q[2] += A[i * 3 + 2]; q[3]++; } else for (let c = 0; c < 3; c++) A[i * 3 + c] = q[c] / q[3]; } } } o += n; }
  if (o * 3 !== V[0].length) console.warn('烘焙頂點數不符', o * 3, V[0].length);
}
