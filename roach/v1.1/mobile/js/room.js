import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { bumpy, LITE, SLIM, canvasTex, mat, M, rbox, cyl, ball, lathe, at, merge, wood, cloth, collapse } from './kit.js';
import { ROOMS, DOORS, buildGrid } from './nav.js';
export const ROOM = { x: 23, y: 26, z: 18 }, XE = 33, OUT = { x0: -74, x1: 34, z0: -19, z1: 38 }; // 客廳半尺寸；全屋外框
const floors = [];
export const lights = {};      // 太陽、電視光、座地燈，main.js 每格更新
export const groups = [];     // 每間房一組，睇唔到就唔畫
export const kitchenFx = { flames: [], steam: [] };
export const boxes = [];      // 烏蠅、鏡頭同烏蠅拍用嘅實心方塊
export const bumps = [];      // 只擋烏蠅嘅大塊（鐵閘、窗花罅、神枱燈）
export const landables = [];  // 可以降落嘅 mesh
export const nav = [];        // 阿媽要行開嘅範圍
const FONT = '"Noto Serif HK","Noto Serif CJK HK","Songti TC","PMingLiU",serif';
export let fan, foam, clockHands = []; export const PIANO = { x0: -13.6, x1: -2.4, z0: 11.7, z1: 13.4, y: 7.7 };

export const setStage = (o) => { fan = o.fan; if (o.hands) clockHands = o.hands; };
export function buildRoom(scene, world, ground) {
  for (const _ of ROOMS) { const g = new T.Group(); scene.add(g); groups.push(g); } const shell = new T.Group(); scene.add(shell); let cur = groups[0], ox = 0, oz = 0; // ox、oz：成組傢俬一齊搬位
  const add = (m, x, y, z, shadow = true) => { m.position.set(x + ox, y, z + oz); m.castShadow = shadow; m.receiveShadow = true; cur.add(m); return m; };
  const solid = (w, h, d, c, x, y, z, soft = .16) => {
    const m = add(new T.Mesh(rbox(w, h, d, soft), c.isMaterial ? c : M(c)), x, y, z); x += ox; z += oz; landables.push(m);
    boxes.push({ min: [x - w / 2, y - h / 2, z - d / 2], max: [x + w / 2, y + h / 2, z + d / 2] });
    const b = new C.Body({ mass: 0, material: ground, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)), collisionFilterGroup: 1 });
    b.position.set(x, y, z); world.addBody(b); return m;
  };
  const fine = (geo, m, x = 0, y = 0, z = 0, sh = true) => add(new T.Mesh(geo, m.isMaterial ? m : M(m)), x, y, z, sh); // 純裝飾細件，唔計碰撞
  const deco = solid; // 枱腳、坐墊、窗花都係實心，唔會穿過
  const block = (x, z, w, d) => nav.push([x + ox - w / 2, z + oz - d / 2, x + ox + w / 2, z + oz + d / 2]);
  const off = (x, z, f) => { ox = x; oz = z; f(); ox = oz = 0; };
  const { x: X, y: Y, z: Z } = ROOM;

  // 物理用嘅地板同天花
  for (const y of [-2, Y + 2]) { const b = new C.Body({ mass: 0, material: ground, shape: new C.Box(new C.Vec3(95, 2, 60)), collisionFilterGroup: 1 }); b.position.set(0, y, 10); world.addBody(b); }
  // 地磚
  const floorT = canvasTex(1024, 1024, (g) => { // 花階磚：有磚縫、反光邊同雲石紋
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const x = a * 512, y = b * 512, red = (a + b) % 2 === 0; g.save(); g.beginPath(); g.rect(x, y, 512, 512); g.clip(); g.fillStyle = red ? '#b25a3c' : '#e6d6b0'; g.fillRect(x, y, 512, 512);
      for (let i = 0; i < 420; i++) { g.globalAlpha = .13; g.fillStyle = i % 2 ? (red ? '#e08a64' : '#fff8e2') : (red ? '#7c3520' : '#b79f70'); g.beginPath(); g.ellipse(x + Math.random() * 512, y + Math.random() * 512, 3 + Math.random() * 16, 2 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.strokeStyle = red ? '#e6cf9e' : '#b25a3c'; g.lineWidth = 9; for (const [cx, cy, s] of [[0, 0, 0], [512, 0, 1.571], [512, 512, 3.142], [0, 512, 4.712]]) { g.beginPath(); g.arc(x + cx, y + cy, 120, s, s + 1.571); g.stroke(); } g.save(); g.translate(x + 256, y + 256); g.rotate(.785); g.strokeRect(-52, -52, 104, 104); g.restore();
      g.strokeStyle = '#6f5745'; g.lineWidth = 10; g.strokeRect(x, y, 512, 512); g.strokeStyle = '#ffffff55'; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, 494, 494); g.restore();
    }
  });
  floorT.wrapS = floorT.wrapT = T.RepeatWrapping; floorT.repeat.set(56 / 6.13, 6);
  const plane = (w, h, m, x, y, z, rx, ry) => { const p = add(new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z, false); p.rotation.set(rx, ry, 0); landables.push(p); return p; };
  // 磚面光滑、磚縫粗糙，再加啲行過嘅花痕，反光先唔會似塊膠
  const roughT = canvasTex(1024, 1024, (g) => { g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 260; i++) { g.globalAlpha = .1; g.fillStyle = i % 3 ? '#9a9a9a' : '#222'; g.beginPath(); g.ellipse(Math.random() * 1024, Math.random() * 1024, 20 + Math.random() * 90, 8 + Math.random() * 40, Math.random() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#eee'; g.lineWidth = 14; for (const a of [0, 512, 1024]) { g.beginPath(); g.moveTo(a, 0); g.lineTo(a, 1024); g.moveTo(0, a); g.lineTo(1024, a); g.stroke(); } });
  roughT.colorSpace = T.NoColorSpace; roughT.wrapS = roughT.wrapT = T.RepeatWrapping; roughT.repeat.copy(floorT.repeat);
  const LW = XE + X, LX = (XE - X) / 2; floors.push([plane(LW, 2 * Z, bumpy(mat(0xffffff, { map: floorT, roughnessMap: roughT, roughness: 1 }), .8), LX, 0, 0, -Math.PI / 2, 0), ROOMS[0]]);
  plane(LW, 2 * Z, mat(0xf6f3ea), LX, Y, 0, Math.PI / 2, 0);
  const wallT = (len) => { // 下半截綠色油漆，舊公屋樣
    const t = canvasTex(512, 1024, (g) => { g.fillStyle = '#f3ecd9'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#7db8a2'; g.fillRect(0, 632, 512, 392); for (let i = 0; i < 1500; i++) { g.globalAlpha = .05; g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(Math.random() * 512, Math.random() * 1024, 2 + Math.random() * 14, 2); } g.globalAlpha = 1; g.fillStyle = '#35705f'; g.fillRect(0, 622, 512, 12); g.fillStyle = '#ffffff66'; g.fillRect(0, 634, 512, 3); });
    t.wrapS = T.RepeatWrapping; t.repeat.x = len / 10; return mat(0xffffff, { map: t });
  };
  // ---- 牆：每幅係實心，門位留空 ----
  const skirt = wood('#6b4630', '#3a2213', 6, 1), livingWall = wallT(10);
  const tileWall = (base, line, band) => { const t = canvasTex(512, 1331, (g) => { g.fillStyle = line; g.fillRect(0, 0, 512, 1331); for (let y = 0; y < 13; y++) for (let x = 0; x < 5; x++) { g.fillStyle = y === 5 ? band : base; g.globalAlpha = .9 + Math.random() * .1; g.beginPath(); g.roundRect(x * 102.4 + 3, y * 102.4 + 3, 96.4, 96.4, 5); g.fill(); g.globalAlpha = .35; g.fillStyle = '#fff'; g.fillRect(x * 102.4 + 8, y * 102.4 + 8, 86, 5); } }); t.wrapS = T.RepeatWrapping; return mat(0xffffff, { map: t, roughness: .22 }); };
  const bedT = canvasTex(512, 1331, (g) => { g.fillStyle = '#c9dbe8'; g.fillRect(0, 0, 512, 1331); for (let y = 0; y < 14; y++) for (let x = 0; x < 5; x++) { g.fillStyle = (x + y) % 2 ? '#aac5d9' : '#e9f1f5'; g.beginPath(); g.arc(x * 102 + 51, y * 98 + 40, 9, 0, 7); g.fill(); } }); bedT.wrapS = T.RepeatWrapping;
  const roseT = canvasTex(512, 1331, (g) => { g.fillStyle = '#ecdcc6'; g.fillRect(0, 0, 512, 1331); for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? '#e3cfb4' : '#f2e6d4'; g.fillRect(x * 64, 0, 64, 1331); } for (let y = 0; y < 13; y++) for (let x = 0; x < 4; x++) { const X = x * 128 + (y % 2 ? 96 : 32), Y0 = y * 104 + 46; g.fillStyle = '#8fa980'; g.beginPath(); g.ellipse(X - 15, Y0 + 12, 13, 5, .6, 0, 7); g.ellipse(X + 15, Y0 + 12, 13, 5, -.6, 0, 7); g.fill(); g.fillStyle = '#cf8a7c'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(X + Math.cos(k * 1.257) * 8, Y0 + Math.sin(k * 1.257) * 8, 7, 0, 7); g.fill(); } g.fillStyle = '#f0cf9a'; g.beginPath(); g.arc(X, Y0, 5, 0, 7); g.fill(); } }); roseT.wrapS = T.RepeatWrapping; // 主人房花牆紙
  const wallMat = [livingWall, mat(0xffffff, { map: bedT }), tileWall('#f4f1e4', '#b9b29b', '#e2a33c'), tileWall('#bfe0e2', '#7fa9ad', '#3d86a0'), mat(0xffffff, { map: roseT }), livingWall], edge = M(0xe9e2cf);
  const slab = (x0, x1, y0, y1, z0, z1, mats, solidNav) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, geo = new T.BoxGeometry(w, h, d), p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) + cz : p.getX(i) + cx) / 10, (p.getY(i) + cy) / Y);
    const m = add(new T.Mesh(geo, mats), cx, cy, cz, false); landables.push(m); boxes.push({ min: [x0, y0, z0], max: [x1, y1, z1], wall: true }); if (solidNav) nav.push([x0, z0, x1, z1]);
    const b = new C.Body({ mass: 0, material: ground, shape: new C.Box(new C.Vec3(w / 2, h / 2, d / 2)), collisionFilterGroup: 1 }); b.position.set(cx, cy, cz); world.addBody(b);
  };
  const DH = 19.5;
  // side: 牆兩面分別對住邊間房 [負方向, 正方向]（-1 = 屋外）
  const wall = (x0, x1, z0, z1, side, gaps = []) => {
    const alongX = x1 - x0 > z1 - z0, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1, f = side.map((k) => k < 0 ? edge : wallMat[k]), mats = alongX ? [edge, edge, edge, edge, f[1], f[0]] : [f[1], f[0], edge, edge, edge, edge];
    const seg = (a, b, y0, y1, full) => { alongX ? slab(a, b, y0, y1, z0, z1, mats, full) : slab(x0, x1, y0, y1, a, b, mats, full); if (full) side.forEach((k, q) => { if (![0, 1, 4, 5].includes(k)) return; const s = q ? 1 : -1; alongX ? fine(rbox(b - a, 1, .16, .05), skirt, (a + b) / 2, .5, (q ? z1 : z0) + s * .08) : fine(rbox(.16, 1, b - a, .05), skirt, (q ? x1 : x0) + s * .08, .5, (a + b) / 2); }); };
    let at0 = a0; for (const [p, q] of gaps) { seg(at0, p, 0, Y, true); seg(p, q, DH, Y, false); at0 = q;
      const len = alongX ? z1 - z0 : x1 - x0, m = (p + q) / 2, c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, fr = [[p + .15, DH / 2, .3, DH], [q - .15, DH / 2, .3, DH], [m, DH - .15, q - p, .3]]; for (const [u, y, w, h] of fr) alongX ? solid(w, h, len + .5, skirt, u, y, c, .06) : solid(len + .5, h, w, skirt, c, y, u, .06);
      alongX ? fine(rbox(q - p, .12, len, .04), skirt, m, .06, c) : fine(rbox(len, .12, q - p, .04), skirt, c, .06, m); }
    seg(at0, a1, 0, Y, true);
  };
  const inner = cur; cur = shell; // 牆身全屋共用，隔籬房收埋都仲見到
  // 靠窗嗰邊：主人房、仔女房、客廳一字排開；中間走廊；後面廁所、廚房
  wall(-74.4, -47.7, -19.4, -18, [-1, 4]); wall(-47.7, -23.7, -19.4, -18, [-1, 1]); wall(-23.7, 34.4, -19.4, -18, [-1, 0]);
  wall(XE, XE + 1.4, -18, 18.7, [0, -1]); wall(-24.4, -23, -18, 9.3, [1, 0]); wall(-24.4, -23, 9.3, 18.7, [5, 0], [[11.3, 16.8]]);
  wall(-47, -24.4, 8.6, 10, [1, 5], [[-33, -27.5]]); wall(-48.4, -47, -18, 9.3, [4, 1]); wall(-48.4, -47, 9.3, 18.7, [4, 5], [[11.3, 16.8]]); wall(-47.7, -24.4, 18, 19.4, [5, 3], [[-30.2, -24.7]]);
  wall(-74.4, -73, -18, 18, [-1, 4]); wall(-74.4, -47.7, 18, 19.4, [4, -1]);
  wall(-24.4, -.3, 18, 19.4, [0, -1]); wall(-.3, 23.7, 18, 19.4, [0, 2], [[1.5, 7]]); wall(23.7, 34.4, 18, 19.4, [0, -1]); cur = inner;
  for (const x of [-X + .12, XE - .12]) fine(rbox(.24, .5, 2 * Z, .1), 0xf8f5ec, x, Y - .25, 0); for (const z of [-Z + .12, Z - .12]) fine(rbox(LW, .5, .24, .1), 0xf8f5ec, LX, Y - .25, z);


  // 窗、窗花同對面屋邨
  const estate = canvasTex(2048, 1280, (g, w, h) => { g.scale(2, 2); w /= 2; h /= 2;
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0b1126'); s.addColorStop(1, '#3b2a35'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#10151d'; g.beginPath(); g.moveTo(0, 330); g.quadraticCurveTo(250, 130, 520, 300); g.quadraticCurveTo(800, 150, 1024, 320); g.lineTo(1024, 640); g.lineTo(0, 640); g.fill();
    [['#3a2a22', 30, 150, 240], ['#342c22', 300, 90, 210], ['#27302f', 540, 170, 230], ['#332627', 800, 60, 200]].forEach(([c, x, y, bw]) => {
      g.fillStyle = c; g.fillRect(x, y, bw, 600);
      for (let r = y + 16; r < 640; r += 30) for (let k = x + 12; k < x + bw - 16; k += 30) {
        g.fillStyle = Math.random() < .42 ? '#ffd287' : '#18202a'; g.fillRect(k, r, 17, 14); g.fillStyle = '#ffffff55'; g.fillRect(k, r, 17, 2); g.fillRect(k + 8, r, 1.5, 14); if (Math.random() < .35) { g.fillStyle = '#dfe4e2'; g.fillRect(k + 3, r + 9, 10, 6); g.fillStyle = '#8a9492'; g.fillRect(k + 4, r + 11, 8, 1); g.fillRect(k + 4, r + 13, 8, 1); }
        if (Math.random() < .3) { g.fillStyle = ['#d64b3c', '#fff', '#3c6fb0', '#efc23d'][Math.random() * 4 | 0]; g.fillRect(k + 2, r + 15, 5, 9); g.fillRect(k + 9, r + 15, 6, 8); }
      }
    });
  });
  const win = add(new T.Mesh(new T.PlaneGeometry(22, 13), new T.MeshBasicMaterial({ map: estate })), -5, 15, -Z + .05, false);
  for (let i = 0; i <= 8; i++) deco(.18, 13, .18, 0x4d8b78, -16 + i * 2.75, 15, -Z + .5);
  for (let i = 0; i <= 4; i++) deco(22, .18, .18, 0x4d8b78, -5, 8.5 + i * 3.25, -Z + .5);
  for (let i = 0; i < 8; i++) { const r = add(new T.Mesh(new T.TorusGeometry(.9, .08, 10, 32), M(0x4d8b78, { roughness: .35 })), -14.6 + i * 2.75, 13.4, -Z + .5); }
  deco(23, .6, 1.4, 0xe4ddc8, -5, 8.2, -Z + .6);

  fine(merge([at(rbox(23, .5, .5), 0, 6.75, 0), at(rbox(.5, 13.8, .5), -11.2, 0, 0), at(rbox(.5, 13.8, .5), 11.2, 0, 0)]), M(0xdfe5e3, { roughness: .3, metalness: .5 }), -5, 15, -Z + .3);
  for (const [cx, w] of [[-17.6, 2.6], [7.6, 2.6]]) { const p = new T.PlaneGeometry(w, 15.6, 40, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 9) * .26); p.computeVertexNormals(); const c = cloth('#e8a24c', '#fff0c8', 3); c.side = T.DoubleSide; fine(p, c, cx, 15, -Z + .95); }
  fine(at(cyl(.12, .12, 29, 14), 0, 0, 0, 0, 0, Math.PI / 2), M(0xc9a14e, { roughness: .3, metalness: .7 }), -5, 23, -Z + 1);
  // 窗口機冷氣
  solid(6, 3.8, 2.4, M(0xe9e6da, { roughness: .4 }), 13, 21, -Z + 1.2); for (let i = 0; i < 9; i++) fine(rbox(3.9, .12, .12, .03), 0xb9b8ac, 12.1, 19.8 + i * .3, -Z + 2.45); fine(rbox(1.2, 2.8, .1, .04), 0x8d9290, 15.1, 21, -Z + 2.42); for (const y of [20.3, 21.4]) fine(at(cyl(.3, .34, .25), 0, 0, 0, Math.PI / 2), 0x2f3437, 15.1, y, -Z + 2.55);

  // 大門鐵閘
  deco(.3, 21, 9.6, wood('#7a4c30', '#3f2413', 1, 2), XE - .15, 10.5, 9); for (const [y, h] of [[4.6, 6.4], [14.2, 10]]) for (const z of [6.8, 11.2]) fine(rbox(.14, h, 3.4, .05), wood('#8d5a39', '#4c2c18'), XE - .34, y, z); fine(ball(.42, 20, 14), M(0xd9b45a, { metalness: .8, roughness: .2 }), XE - .62, 9.4, 12.9); fine(merge([at(rbox(.5, 21.8, .7), 0, 0, -5.1), at(rbox(.5, 21.8, .7), 0, 0, 5.1), at(rbox(.5, .7, 10.9), 0, 10.7, 0)]), skirt, XE - .25, 10.7, 9);
  const steel = M(0xd3d8da, { metalness: .75, roughness: .28 }); fine(rbox(.5, 1.9, 1.3, .1), steel, XE - .72, 9.6, 5.3); fine(merge([0, 1, 2, 3, 4, 5].map((i) => at(new T.TorusGeometry(.42, .06, 8, 24), 0, 0, i * 1.55, 0, Math.PI / 2))), steel, XE - .6, 14.6, 5.2);
  for (let i = 0; i < 9; i++) deco(.2, 20, .22, steel, XE - .6, 10.2, 4.9 + i * 1.03);
  for (const y of [1, 7, 13, 19.8]) deco(.22, .3, 9, steel, XE - .6, y, 9);

  const bump = (w, h, d, x, y, z) => bumps.push({ min: [x + ox - w / 2, y - h / 2, z + oz - d / 2], max: [x + ox + w / 2, y + h / 2, z + oz + d / 2] });
  bump(.8, 21, 9.6, XE - .4, 10.5, 9); bump(22.4, 13.4, .7, -5, 15, -Z + .35);
  // 揮春、月曆
  const paper = (txt, x, y, z, ry, w, h, row) => { if (row) { const t = canvasTex(1024, 1024 * h / w | 0, (g, cw, ch) => { g.fillStyle = '#8d1710'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#f6d25a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${ch * .72}px ${FONT}`; [...txt].forEach((c, i) => g.fillText(c, cw * (i + .5) / txt.length, ch * .53)); }), p = add(new T.Mesh(new T.PlaneGeometry(w, h), mat(0xffffff, { map: t })), x, y, z, false); p.rotation.y = ry; return; }
    const t = canvasTex(1024 * w / h | 0, 1024, (g, cw, ch) => {
      g.fillStyle = '#c7281f'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#f0c64a'; g.lineWidth = cw * .025; g.strokeRect(cw * .05, cw * .05, cw * .9, ch - cw * .1); g.lineWidth = cw * .01; g.strokeRect(cw * .09, cw * .09, cw * .82, ch - cw * .18);
      g.fillStyle = '#f6d25a'; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(cw * .72, ch / txt.length * .84); g.font = `900 ${s}px ${FONT}`;
      [...txt].forEach((c, i) => g.fillText(c, cw / 2, ch * (i + .5) / txt.length));
    });
    const p = add(new T.Mesh(new T.PlaneGeometry(w, h), mat(0xffffff, { map: t })), x, y, z, false); p.rotation.y = ry;
  };
  paper('出入平安', XE - .1, 14, 2.4, -Math.PI / 2, 2.2, 8.4); paper('福', XE - .1, 15, -3, -Math.PI / 2, 4, 4);
  paper('龍馬精神', -21.6, 15.5, -Z + .1, 0, 2.2, 8.4); paper('家宅平安', 18.9, 17, Z - .1, Math.PI, 2, 7.4);
  const cal = canvasTex(768, 1080, (g) => { g.scale(3, 3);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 360); g.fillStyle = '#c7281f'; g.fillRect(0, 0, 256, 70); g.fillStyle = '#fff'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.fillText('十二月', 128, 47);
    g.fillStyle = '#1d6b4d'; g.font = `900 190px ${FONT}`; g.fillText('23', 128, 250); g.fillStyle = '#333'; g.font = `24px ${FONT}`; g.fillText('宜早瞓　忌見曱甴', 128, 325);
  });
  const cm = add(new T.Mesh(new T.PlaneGeometry(3.4, 4.8), mat(0xffffff, { map: cal })), -.5, 14.5, Z - .1, false); cm.rotation.y = Math.PI;

  off(7, 0, () => {
  // 摺枱
  solid(11, .5, 11, M(0xf0e2ba, { roughness: .3 }), 13, 7.5, -3); deco(11.2, .2, 11.2, wood('#8c5a2e', '#4e2e14'), 13, 7.2, -3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) deco(.4, 7.2, .4, M(0xb9c0c3, { metalness: .8, roughness: .25 }), 13 + a * 4.6, 3.6, -3 + b * 4.6);
  block(13, -3, 11, 11);
  });
  // 電視櫃
  solid(5, 5, 15, wood('#7a4b2a', '#3b1f0d', 2, 1), -20.3, 2.5, 2); for (const z of [-2.7, 2, 6.7]) { deco(.15, 3.6, 4.2, wood('#9b683e', '#5a3417'), -17.75, 2.5, z); deco(.2, .3, .9, M(0xe0bd62, { metalness: .8, roughness: .25 }), -17.6, 3.4, z); }
  block(-20.3, 2, 5, 15);
  // 茶几
  solid(5.5, .5, 9, wood('#a8733f', '#5f3a1a', 1, 1), -10.85, 3.5, 2); for (const a of [-1, 1]) for (const b of [-1, 1]) deco(.45, 3.3, .45, wood('#70472a', '#3b2212'), -10.85 + a * 2.3, 1.65, 2 + b * 4);
  solid(4.4, .25, 7.4, wood('#8a5a32', '#4c2c14'), -10.85, 1.2, 2); fine(rbox(3, .16, 2.2, .05), 0xf2efe4, -10.4, 1.42, .6); fine(rbox(2.8, .14, 2, .05), 0xd8412f, -10.6, 1.56, .8);
  block(-10.85, 2, 5.5, 9);
  // 梳化
  const sofa = cloth('#2f7480', '#5aa3ad', 9); solid(5.6, 3, 13, sofa, -1, 2.1, 2, .3); solid(1.6, 7.4, 13, sofa, 2.4, 4.3, 2, .6); solid(5.8, 4.8, 1.5, sofa, -1, 3, -4.6, .6); solid(5.8, 4.8, 1.5, sofa, -1, 3, 8.6, .6); for (const x of [-3.2, 2.6]) for (const z of [-4.6, 8.6]) fine(cyl(.28, .18, .7), wood('#5a3820', '#2c180a'), x, .35, z);
  for (const z of [-.9, 4.9]) { const c = cloth('#4a939e', '#86c3ca', 5); deco(5, .9, 5.9, c, -1.2, 4.05, z, .38); deco(.9, 3.6, 5.8, c, 1.25, 6.2, z, .4); } deco(1, 2.5, 2.5, cloth('#e8b23c', '#fff0b8', 4), .4, 5.7, -2.6, .42);
  block(-.3, 2, 7, 14.6);
  // 神枱
  const lacquer = wood('#a3261a', '#5e0f09', 2, 1), gilt = M(0xe6b445, { metalness: .75, roughness: .28 }); solid(9, 10, 4.2, lacquer, 13, 5, 15.8); deco(8.4, .3, 4.3, gilt, 13, 9.4, 15.7); for (const x of [10.9, 15.1]) { fine(rbox(3.7, 7.6, .14, .05), lacquer, x, 4.8, 13.66); fine(merge([at(rbox(3.2, .12, .1, .04), 0, 3.4, 0), at(rbox(3.2, .12, .1, .04), 0, -3.4, 0), at(rbox(.12, 6.9, .1, .04), -1.55, 0, 0), at(rbox(.12, 6.9, .1, .04), 1.55, 0, 0), at(new T.TorusGeometry(.8, .07, 8, 32), 0, .4, 0), at(new T.TorusGeometry(.5, .06, 8, 4), 0, .4, 0)]), gilt, x, 4.8, 13.56); } fine(merge([at(new T.TorusGeometry(.24, .06, 8, 20), -.35, 0, 0), at(new T.TorusGeometry(.24, .06, 8, 20), .35, 0, 0)]), gilt, 13, 5, 13.52);
  deco(9, 8, .3, lacquer, 13, 14, 17.7); for (const x of [8.7, 17.3]) { deco(.4, 8, 1, gilt, x, 14, 17.4); } fine(rbox(9.6, .7, 1.3, .2), gilt, 13, 18.2, 17.3); fine(merge([...Array(24)].map((_, i) => at(rbox(.1, i % 2 ? 1 : 1.6, .06, .02), Math.sin(i * .2618) * 2.5, Math.cos(i * .2618) * 2.5, 0, 0, 0, -i * .2618)).concat(at(new T.TorusGeometry(1.6, .07, 8, 40)))), gilt, 13, 13.6, 17.5); paper('神光普照', 13, 17, 17.5, Math.PI, 5, 1.2, true);
  for (const x of [9.6, 16.4]) { deco(.7, .8, .7, gilt, x, 10.4, 16.6); const l = add(new T.Mesh(lathe([[.001, -.55], [.3, -.5], [.52, -.1], [.42, .25], [.16, .55], [.001, .75]], 24), M(0xff5a3a, { emissive: 0xff2a14, emissiveIntensity: 1.3 })), x, 11.3, 16.6, false); l.scale.y = 1.4; landables.push(l); bump(1, 1.5, 1, x, 11.3, 16.6); }
  block(13, 15.8, 9, 4.2);
  // 玄關鞋櫃：離地，櫃底匿得埋；上面放魚缸
  off(39, 0, () => { const lt = wood('#c99c5c', '#8a5e2c', 2, 1); solid(10, 6, 3.6, lt, -14, 4, 16.1); for (const x of [-18.6, -9.4]) for (const z of [14.7, 17.5]) solid(.4, 1, .4, lt, x, .5, z, .05); for (const x of [-16.5, -11.5]) { deco(4.6, 5.2, .12, wood('#dcb77c', '#a1743c'), x, 4, 14.25); for (let i = 0; i < 6; i++) fine(rbox(3.6, .3, .12, .05), lt, x, 2.4 + i * .6, 14.14); fine(ball(.18, 14, 10), M(0xe0bd62, { metalness: .8, roughness: .25 }), x + (x < -14 ? 1.95 : -1.95), 4, 14.05); } block(-14, 16.1, 10, 3.6); });
  { // 飯廳展示櫃：開放式層架，擺公仔、獎盃、茶壺
    const w = wood('#8a5a33', '#4c2c14', 1, 2), x = 30, z = -15.8; solid(5.8, 15.2, .3, w, x, 8.5, -17.75); for (const a of [-1, 1]) solid(.3, 16.1, 4, w, x + a * 2.8, 8.05, z); for (const y of [1.1, 5, 8.8, 12.6, 16.1]) solid(5.6, .3, 4, w, x, y, z); block(x, z, 5.8, 4.2); }
  { // 直立式鋼琴：曱甴行過琴鍵會有聲
    const k = M(0x17110e, { roughness: .12 }), p = PIANO, cx = (p.x0 + p.x1) / 2; solid(12, 12.4, 3.6, k, cx, 6.7, 16.1, .12); solid(12.4, .4, 4.2, k, cx, 13, 15.9, .1); solid(12, .6, 3.2, k, cx, 7, 12.9, .1); for (const a of [-1, 1]) { solid(.6, 1.1, 2.6, k, cx + a * 5.7, 7.8, 13, .1); solid(.6, 6.6, .6, k, cx + a * 5.6, 3.4, 11.9, .1); } solid(11.6, .7, 1, k, cx, .75, 14, .05);
    fine(merge([...Array(28)].map((_, i) => at(rbox(.37, .3, 1.6, .03), p.x0 + .3 + (i + .5) * .378, 0, 0))), M(0xfbf8ee, { roughness: .2 }), 0, 7.42, 12.5); fine(merge([...Array(27)].map((_, i) => i % 7 === 2 || i % 7 === 6 ? null : at(rbox(.2, .22, 1, .02), p.x0 + .3 + (i + 1) * .378, 0, 0)).filter(Boolean)), k, 0, 7.62, 12.8);
    fine(rbox(3.4, 2.4, .1, .02), M(0xfdf8e8), cx, 9.6, 14.2).rotation.x = -.16; for (let i = 0; i < 5; i++) fine(rbox(2.8, .04, .02, .005), M(0x3a2a1c), cx, 8.8 + i * .4, 14.13 + (i - 2) * .064).rotation.x = -.16; fine(at(cyl(.12, .12, .7, 10), 0, 0, 0, Math.PI / 2), M(0xd9b45a, { metalness: .8, roughness: .2 }), cx, .5, 13.2); block(cx, 14.8, 12.2, 6); }

  // 掛牆鐘、燈管、燈掣、拖鞋、地氈
  const face = canvasTex(512, 512, (g) => { g.fillStyle = '#fffdf4'; g.fillRect(0, 0, 512, 512); g.translate(256, 256); g.fillStyle = '#222'; g.font = '700 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i < 13; i++) g.fillText(i, Math.sin(i * .5236) * 190, -Math.cos(i * .5236) * 190); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * .10472); g.fillRect(-2, -240, i % 5 ? 3 : 7, i % 5 ? 12 : 20); g.restore(); } });
  const wc = new T.Group(); wc.add(new T.Mesh(at(cyl(2, 2, .4, 48), 0, 0, 0, Math.PI / 2), M(0xc7382c, { roughness: .3 })), new T.Mesh(at(new T.CircleGeometry(1.78, 48), 0, 0, .21), mat(0xffffff, { map: face, roughness: .3 }))); clockHands = [[1, .16], [1.45, .1], [1.55, .04]].map(([l, w], i) => { const h = new T.Mesh(at(rbox(w, l, .05, .02), 0, l / 2 - .15, .25 + i * .03), M(i === 2 ? 0xd8412f : 0x222222)); wc.add(h); return h; }); wc.position.set(-X + .22, 18.4, -10); wc.rotation.y = Math.PI / 2; cur.add(wc);
  fine(rbox(12, .4, 1.3, .15), 0xe6e4da, -11, Y - .55, 4, false); fine(at(cyl(.28, .28, 11.4, 18), 0, 0, 0, 0, 0, Math.PI / 2), M(0xffffff, { emissive: 0xfff6e0, emissiveIntensity: 1.6 }), -11, Y - 1, 4, false);
  fine(rbox(.14, 1.3, 1.3, .06), 0xf8f6ee, XE - .08, 11, 15.4); fine(rbox(.12, .6, .3, .04), 0xffffff, XE - .16, 11, 15.2); fine(rbox(.14, 1.3, 1.3, .06), 0xf8f6ee, -X + .08, 2, -8);
  const slip = () => merge([at(rbox(1, .22, 2.4, .1), 0, .12, 0), at(new T.TorusGeometry(.45, .13, 8, 20, Math.PI), 0, .18, -.5, 0, 0, 0, [1, 1, 3])]); fine(slip(), 0x3c7fc0, 29.3, 0, 8).rotation.y = -1.3; fine(slip(), 0x3c7fc0, 29.6, 0, 9.6).rotation.y = -1.7;
  fine(rbox(4, .1, 6.6, .04), cloth('#8a3b2c', '#d99a62', 7), 30.3, .05, 9);

  // 吊扇
  fan = new T.Group(); fan.position.set(3, 23.4, -2); const brass = M(0xc9a14e, { metalness: .8, roughness: .25 }), blade = wood('#9b6a3f', '#53321a');
  const pole = new T.Mesh(cyl(.16, .16, 2.6, 16), brass); pole.position.y = 1.3; fan.add(pole, new T.Mesh(lathe([[.001, -.62], [.5, -.58], [.95, -.3], [1.15, .1], [1, .4], [.4, .55], [.001, .55]], 36), brass));
  for (let i = 0; i < 4; i++) { const b = new T.Mesh(at(rbox(5.4, .1, 1.5, .05), 4.5, 0, 0, .12), blade), a = new T.Mesh(at(rbox(1.6, .1, .4, .05), 1.5, 0, 0), brass); a.rotation.y = b.rotation.y = i * Math.PI / 2; fan.add(b, a); } fan.traverse((o) => { o.castShadow = o.isMesh; });
  cur.add(fan);


  // 房門口用嘅窗景
  const view = (w, h, x, y, z, ry) => { const p = fine(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: estate }), x, y, z, false); p.rotation.y = ry; const v = new T.Vector3(Math.sin(ry), 0, Math.cos(ry)), alu = M(0xdfe5e3, { roughness: .3, metalness: .5 }); const f = fine(merge([at(rbox(w + .8, .4, .4), 0, h / 2, 0), at(rbox(w + .8, .4, .4), 0, -h / 2, 0), at(rbox(.4, h, .4), -w / 2, 0, 0), at(rbox(.4, h, .4), w / 2, 0, 0), at(rbox(.25, h, .3), 0, 0, 0)]), alu, x + v.x * .15, y, z + v.z * .15); f.rotation.y = ry; };
  const floorOf = (r, m, rep) => { const w = r.x1 - r.x0, d = r.z1 - r.z0; if (m.map) { m.map.wrapS = m.map.wrapT = T.RepeatWrapping; m.map.repeat.set(w / rep, d / rep); } floors.push([plane(w, d, bumpy(m, .8), (r.x0 + r.x1) / 2, .005, (r.z0 + r.z1) / 2, -Math.PI / 2, 0), r]); plane(w, d, M(0xf6f3ea), (r.x0 + r.x1) / 2, Y, (r.z0 + r.z1) / 2, Math.PI / 2, 0); };
  const tube = (x, z, l = 8) => { fine(rbox(l + .6, .4, 1.2, .15), 0xe6e4da, x, Y - .3, z, false); fine(at(cyl(.26, .26, l, 16), 0, 0, 0, 0, 0, Math.PI / 2), M(0xffffff, { emissive: 0xfff6e0, emissiveIntensity: 1.6 }), x, Y - .75, z, false); };
  const chrome = M(0xdde3e6, { metalness: .9, roughness: .14 }), white = M(0xf7f8f6, { roughness: .15 });

  // ======== 客飯廳加建：飯廳窗同窗台、第二支光管 ========
  tube(20, -1, 10); view(9, 8, 22, 15.2, -Z + .08, 0); solid(11, .6, 2.2, 0xe4ddc8, 22, 10.4, -Z + 1.1); for (const x of [16.6, 27.4]) { const p = new T.PlaneGeometry(2, 11, 30, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 9) * .2); p.computeVertexNormals(); const c = cloth('#e8a24c', '#fff0c8', 3); c.side = T.DoubleSide; fine(p, c, x < 20 ? 17.2 : 26.4, 15.4, -Z + .7); }
  const drape = (x, y, z, w, h, c1, c2) => { const p = new T.PlaneGeometry(w, h, 30, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 9) * .2); p.computeVertexNormals(); const c = cloth(c1, c2, 3); c.side = T.DoubleSide; fine(p, c, x, y, z); };
  // 分體冷氣機
  const split = (x, z, ry) => { const m = fine(merge([at(rbox(7, 2.2, 1.6, .3), 0, 0, .8), at(rbox(6.4, .1, .5, .03), 0, -.95, 1.45, .5)]), M(0xf7f7f3, { roughness: .3 }), x, 22.6, z); m.rotation.y = ry; };
  const pic = (w, h, x, y, z, ry, draw, frame = '#8a5a33') => { const p = fine(new T.PlaneGeometry(w, h), mat(0xffffff, { roughness: .6, map: canvasTex(512, 512 * h / w | 0, draw) }), x, y, z, false); p.rotation.y = ry; const n = new T.Vector3(Math.sin(ry), 0, Math.cos(ry)), f = fine(merge([at(rbox(w + .5, .28, .16, .05), 0, h / 2, 0), at(rbox(w + .5, .28, .16, .05), 0, -h / 2, 0), at(rbox(.28, h, .16, .05), -w / 2, 0, 0), at(rbox(.28, h, .16, .05), w / 2, 0, 0)]), wood(frame, '#3b2212'), x + n.x * .05, y, z + n.z * .05); f.rotation.y = ry; };

  // ======== 走廊 ========
  cur = groups[5]; floorOf(ROOMS[5], mat(0xffffff, { map: Object.assign(floorT.clone(), { needsUpdate: true }), roughness: .5 }), 6.13); tube(-36, 14, 6);
  solid(16, .14, 3.4, cloth('#8a3b2c', '#d99a62', 7), -38, .07, 14, .05);
  { const w = wood('#a8733f', '#5f3a1a'); solid(6, .5, 1.9, w, -42.6, 7, 11); for (const a of [-1, 1]) solid(.4, 6.8, 1.6, w, -42.6 + a * 2.6, 3.4, 11, .05); solid(5, .3, 1.6, w, -42.6, 1.7, 11, .05); block(-42.6, 11, 6, 1.9); } // 窄身玄關枱
  pic(4.2, 3.2, -38.5, 15, 17.92, Math.PI, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f2b27a'); s.addColorStop(1, '#5f7f9c'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#2c3f52'; for (let i = 0; i < 12; i++) g.fillRect(i * 44, h * .62 - (i * 71) % 120, 38, 300); g.fillStyle = '#c7382c'; g.beginPath(); g.moveTo(190, h * .82); g.quadraticCurveTo(230, h * .4, 330, h * .8); g.fill(); g.fillStyle = '#7d97ac'; g.fillRect(0, h * .84, w, h); }); // 維港帆船
  pic(3, 3.8, -44.2, 15.4, 17.92, Math.PI, (g, w, h) => { g.fillStyle = '#f6ecd4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c7382c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 330px ${FONT}`; g.fillText('和', w / 2, h * .52); });

  // ======== 仔女房 ========
  cur = groups[1];
  floorOf(ROOMS[1], mat(0xffffff, { roughness: .4, map: canvasTex(1024, 1024, (g) => { for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { const o = y % 2 * 256; g.fillStyle = ['#c08a55', '#b57f4b', '#c99560', '#ad7743'][(x * 3 + y * 5 + 8) % 4]; g.fillRect(x * 512 + o, y * 128, 510, 126); g.strokeStyle = '#7d5029'; g.globalAlpha = .25; for (let i = 0; i < 6; i++) { g.beginPath(); for (let k = 0; k <= 510; k += 30) g.lineTo(x * 512 + o + k, y * 128 + 14 + i * 19 + Math.sin(k / 70 + i + x) * 4); g.stroke(); } g.globalAlpha = 1; } }) }), 12);
  tube(-34, -5, 7); split(-33, -17.98, 0); view(9, 8, -33, 14, -17.92, 0); solid(12, .6, 2.6, 0xf4efe2, -33, 9.4, -16.7); drape(-38, 14.2, -17.2, 1.8, 11, '#547a9c', '#a9c4da'); drape(-28, 14.2, -17.2, 1.8, 11, '#547a9c', '#a9c4da');
  { // 碌架床：床底、下格、上格都去得
    const fr = wood('#d8b27a', '#a67a42', 1, 2), sh = cloth('#e8edf4', '#ffffff', 6), q1 = cloth('#e98a6a', '#ffd9a8', 4), q2 = cloth('#5c8fa8', '#cfe6ee', 4);
    for (const [y, q] of [[1.95, q1], [11.6, q2]]) { solid(7.6, .8, 20, fr, -43, y, -7); solid(7, 1.2, 19, sh, -43, y + 1, -7, .4); solid(7.2, .6, 11.6, q, -43, y + 1.75, -3.4, .28); solid(4.6, 1, 2.6, cloth('#fff7ea', '#f0dcc0', 4), -43, y + 1.95, -14.6, .45); }
    for (const x of [-46.6, -39.4]) for (const z of [-16.8, 2.8]) solid(.6, 16.4, .6, fr, x, 8.2, z, .08); for (const z of [-16.9, 2.9]) for (const y of [5, 14.4]) solid(7, 1.6, .3, fr, -43, y, z, .08); solid(.3, .9, 13, fr, -39.4, 14.8, -10, .08);
    for (const z of [-1.2, 1.4]) solid(.3, 15, .35, fr, -38.9, 7.5, z, .05); for (let i = 0; i < 6; i++) solid(.35, .3, 2.4, fr, -38.9, 1.8 + i * 2.1, .1, .05); block(-42.7, -7, 8.2, 20.4); }
  { // 衣櫃、玩具箱、地氈
    const w = wood('#f0e2c6', '#cdb489', 1, 2); solid(9.4, 18, 3.8, w, -41.8, 9.9, 6.6); for (const a of [-1, 1]) solid(.6, .9, 3, w, -41.8 + a * 4.2, .45, 6.6, .05); for (const x of [-44.1, -39.5]) { solid(4.5, 17, .14, w, x, 9.9, 4.64); fine(ball(.22, 12, 8), 0xe98a6a, x + (x < -42 ? 1.7 : -1.7), 9.6, 4.46); } block(-41.8, 6.6, 9.4, 4); solid(4, 2.2, 3, cloth('#5b9aa0', '#a9d4d6', 4), -43.4, 20, 6.6, .3);
    solid(3, 2.8, 2.8, cloth('#e8b23c', '#fff0b8', 4), -35.2, 1.4, 7, .3); block(-35.2, 7, 3, 2.8); for (const [c, x, y, z] of [[0xd8412f, -35.8, 3.2, 6.6], [0x3c7fc0, -34.7, 3.2, 7.4], [0x3aa36a, -35.1, 3.9, 6.9]]) fine(rbox(.8, .8, .8, .08), c, x, y, z);
    solid(8, .12, 11, mat(0xffffff, { roughness: .95, map: canvasTex(512, 700, (g) => { g.fillStyle = '#7dae6b'; g.fillRect(0, 0, 512, 700); g.strokeStyle = '#5a5e63'; g.lineWidth = 64; g.strokeRect(70, 80, 372, 540); g.beginPath(); g.moveTo(70, 350); g.lineTo(442, 350); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.setLineDash([22, 18]); g.strokeRect(70, 80, 372, 540); g.beginPath(); g.moveTo(70, 350); g.lineTo(442, 350); g.stroke(); g.setLineDash([]); for (const [x, y, c] of [[190, 180, '#d8412f'], [300, 230, '#e8b23c'], [200, 460, '#3c7fc0'], [310, 500, '#e98a6a']]) { g.fillStyle = c; g.fillRect(x - 34, y - 26, 68, 52); g.fillStyle = '#fff8'; g.fillRect(x - 24, y - 16, 18, 14); g.fillRect(x + 6, y - 16, 18, 14); } }) }), -34.4, .06, -6, .05); }
  off(-23.4, -44, () => { // 書枱、電腦、電競凳：枱貼住客廳嗰面牆
    const bed = wood('#8a5a33', '#4c2c14', 2, 1); solid(5.4, .5, 12, bed, -3.7, 7.2, 36); for (const z of [30.4, 41.6]) deco(5, 7, .4, bed, -3.7, 3.5, z); solid(4.6, 5.4, 2.6, M(0x23262c, { roughness: .35 }), -3.6, 3.6, 40, .2); for (const z of [39.1, 40.9]) solid(4, .9, .4, M(0x101214), -3.6, .45, z, .05); fine(rbox(.08, 4.2, 1.8, .04), M(0x39d5c0, { emissive: 0x18b8a4, emissiveIntensity: 1 }), -5.94, 3.6, 40); block(-3.7, 36, 5.4, 12.2);
    fine(rbox(1.6, .24, 5, .1), M(0x202328, { roughness: .4 }), -5, 7.58, 36); fine(merge([...Array(48)].map((_, i) => at(rbox(.26, .12, .28, .04), -.55 + (i / 12 | 0) * .36, .15, -2 + (i % 12) * .37))), M(0x565d68), -5, 7.58, 36); fine(at(ball(.4, 16, 10), 0, 0, 0, 0, 0, 0, [1.2, .55, .8]), M(0x202328), -5, 7.62, 33);
    const blk = M(0x24272d, { roughness: .6 }), red = M(0xd43a2c, { roughness: .5 }); solid(3.2, .8, 3.2, blk, -8.6, 3.7, 36, .3); solid(.8, 7.2, 3, blk, -10.35, 7.6, 36, .3); solid(.3, 6.4, .5, red, -9.95, 7.8, 34.95, .1); solid(.3, 6.4, .5, red, -9.95, 7.8, 37.05, .1); deco(.5, 3, .5, chrome, -8.6, 1.9, 36); fine(merge([0, 1, 2, 3, 4].map((i) => at(rbox(2.2, .3, .4, .1), Math.cos(i * 1.257) * 1, .45, Math.sin(i * 1.257) * 1, 0, -i * 1.257))), chrome, -8.6, 0, 36); block(-9, 36, 4.2, 3.4);
    solid(2.2, .4, 11.6, bed, -2.2, 14.6, 36); for (const z of [31, 41]) fine(rbox(1.7, 1.3, .3, .1), bed, -2.1, 13.9, z); });
  { const post = fine(new T.PlaneGeometry(5, 7), mat(0xffffff, { map: canvasTex(500, 700, (g) => { const s = g.createLinearGradient(0, 0, 0, 700); s.addColorStop(0, '#1b1440'); s.addColorStop(1, '#e0533d'); g.fillStyle = s; g.fillRect(0, 0, 500, 700); g.fillStyle = '#ffd45e'; g.beginPath(); g.arc(250, 330, 130, 0, 7); g.fill(); g.fillStyle = '#17112e'; g.beginPath(); g.moveTo(0, 560); for (let i = 0; i <= 10; i++) g.lineTo(i * 50, 500 - (i * 73) % 130); g.lineTo(500, 700); g.lineTo(0, 700); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(250, 220); g.lineTo(290, 380); g.lineTo(250, 350); g.lineTo(210, 380); g.fill(); g.textAlign = 'center'; g.font = `900 84px ${FONT}`; g.fillText('星際茶記', 250, 120); g.font = `700 38px ${FONT}`; g.fillText('今晚，加底唔加錢', 250, 650); }) }), -24.48, 14, 4, false); post.rotation.y = -Math.PI / 2;
    // 三角彩旗、獎狀、度高尺
    const cols = [0xd8412f, 0xe8b23c, 0x3c7fc0, 0x3aa36a, 0xe98a6a]; for (let i = 0; i < 9; i++) { const s = new T.Shape(); s.moveTo(-.75, 0); s.lineTo(.75, 0); s.lineTo(0, -1.7); const f = fine(new T.ShapeGeometry(s), mat(cols[i % 5], { side: T.DoubleSide }), -46.92, 21.4 - Math.sin((i + .5) / 9 * Math.PI) * 1.4, -16 + i * 2.2, false); f.rotation.y = Math.PI / 2; }
    for (const [x, t] of [[-37, '勤學獎'], [-26, '跑步冠軍']]) pic(2.4, 1.8, x < -30 ? -35.2 : -25.9, 15.4, 8.52, Math.PI, (g, w, h) => { g.fillStyle = '#fff8e2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d2a23c'; g.lineWidth = 16; g.strokeRect(22, 22, w - 44, h - 44); g.fillStyle = '#b3241b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 104px ${FONT}`; g.fillText(t, w / 2, h / 2); });
    pic(1.3, 9, -24.5, 9.5, 7, -Math.PI / 2, (g, w, h) => { g.fillStyle = '#9ed0c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#24483e'; g.font = '700 110px sans-serif'; for (let i = 0; i < 24; i++) { g.fillRect(0, i * h / 24, i % 4 ? 90 : 210, 10); if (i % 4 === 0) g.fillText(170 - i * 4, 230, i * h / 24 + 80); } }); }

  // ======== 主人房 ========
  cur = groups[4];
  floorOf(ROOMS[4], mat(0xffffff, { roughness: .38, map: canvasTex(1024, 1024, (g) => { g.fillStyle = '#8a5a35'; g.fillRect(0, 0, 1024, 1024); for (let y = -2; y < 18; y++) for (let x = -1; x < 9; x++) { g.save(); g.translate(x * 128 + (y % 2 ? 64 : 0), y * 64); g.rotate(y % 2 ? .785 : -.785); g.fillStyle = ['#a8743f', '#9c6937', '#b27f4a', '#935f30'][(x * 3 + y * 5 + 40) % 4]; g.fillRect(-44, -21, 88, 42); g.strokeStyle = '#5d3a1c'; g.globalAlpha = .5; g.lineWidth = 2; g.strokeRect(-44, -21, 88, 42); g.restore(); } }) }), 11);
  tube(-60, 0, 8); split(-60, -17.98, 0); view(14, 9, -60, 14.6, -17.92, 0); drape(-68.4, 14.4, -17.1, 2.2, 14, '#b5564a', '#f0c0a0'); drape(-51.6, 14.4, -17.1, 2.2, 14, '#b5564a', '#f0c0a0');
  { // 大窗台連櫃桶
    const w = wood('#e4cda2', '#b08c56', 2, 1); solid(14, 4.2, 4.6, w, -60, 3, -15.6); solid(13.6, .9, 4.4, M(0x4a3524), -60, .45, -16, .05); solid(13.8, .7, 4.4, cloth('#b5564a', '#f0c0a0', 6), -60, 5.45, -15.6, .3); for (let i = 0; i < 3; i++) { fine(rbox(4.3, 3.2, .12, .05), w, -64.6 + i * 4.6, 3, -13.24); fine(rbox(1.4, .2, .2, .08), chrome, -64.6 + i * 4.6, 3.9, -13.1); } for (const x of [-65.6, -54.6]) solid(2.4, 2.4, .9, cloth('#e8b23c', '#fff0b8', 4), x, 7, -17, .4); block(-60, -15.6, 14, 4.8); }
  { // 雙人床：床頭貼西牆，床底 9 厘米
    const sheet = cloth('#e8edf4', '#ffffff', 6), quilt = mat(0xffffff, { roughness: .95, map: canvasTex(1024, 1024, (g) => { const c = ['#e2725b', '#f2d5a0', '#5c8fa8', '#f7efe0']; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = c[(x + y * 3) % 4]; g.fillRect(x * 128, y * 128, 128, 128); g.fillStyle = c[(x + y * 3 + 2) % 4]; g.beginPath(); g.arc(x * 128 + 64, y * 128 + 64, 30, 0, 7); g.fill(); g.strokeStyle = '#ffffffaa'; g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeRect(x * 128 + 7, y * 128 + 7, 114, 114); } }) }), bed = wood('#8a5a33', '#4c2c14', 2, 1);
    solid(17, 2.1, 11.4, bed, -64, 2, 8); for (const x of [-71.8, -56.4]) for (const z of [3, 13]) solid(.8, 1, .8, bed, x, .5, z, .1); solid(16.4, 1.7, 11, sheet, -64, 3.9, 8, .5); solid(11, .7, 11.5, quilt, -61, 5, 8, .34); solid(.8, 9, 11.8, bed, -72.5, 5.4, 8, .3); for (const z of [5.2, 10.8]) solid(2.8, 1.2, 4.6, cloth('#fff7ea', '#f0dcc0', 4), -70.2, 5.25, z, .5); block(-64.3, 8, 17.4, 11.8);
    const nt = wood('#a8733f', '#5f3a1a'); for (const z of [-.3, 16.1]) { solid(3.4, 4, 3, nt, -71, 3, z); for (const a of [-1, 1]) solid(.3, 1, 2.4, nt, -71 + a * 1.4, .5, z, .05); fine(rbox(.12, 1.5, 2.4, .04), nt, -69.24, 3.6, z); fine(ball(.16, 12, 8), chrome, -69.1, 3.6, z); block(-71, z, 3.4, 3); } }
  { // 趟門大衣櫃、行李喼
    const w = wood('#e4cda2', '#b08c56', 1, 2); solid(3.8, 18.6, 16, w, -50.4, 10.2, -9); for (const z of [-16.4, -1.6]) solid(3.4, .9, .5, w, -50.4, .45, z, .05); for (const [z, x] of [[-13, -52.42], [-5, -52.56]]) solid(.14, 18, 8, w, x, 10.2, z, .05); fine(rbox(.05, 14, 6.4, .02), M(0xf2f8fa, { metalness: 1, roughness: .05 }), -52.66, 10.4, -5); for (const z of [-9.6, -8.6]) fine(rbox(.16, 3, .24, .06), chrome, -52.7, 10, z); block(-50.5, -9, 4.4, 16); solid(3, 2.4, 5, cloth('#7f8a94', '#b6c0c9', 4), -50.2, 20.7, -12, .3); solid(3, 2, 4.2, cloth('#b5564a', '#e59a80', 4), -50.2, 20.5, -5.6, .3); }
  { // 梳妝枱
    const w = wood('#8a5a33', '#4c2c14', 1, 1); solid(4.2, .5, 9, w, -70.8, 7, -8); for (const z of [-12, -4]) solid(3.8, 6.8, .5, w, -70.8, 3.4, z, .06); solid(3.8, 1.8, 7.6, w, -70.8, 5.9, -8); for (const z of [-10, -6]) fine(ball(.16, 12, 8), chrome, -68.8, 5.9, z); solid(.5, 7.6, 6.4, w, -72.7, 11.2, -8, .2); fine(rbox(.05, 6.6, 5.4, .02), M(0xf2f8fa, { metalness: 1, roughness: .03 }), -72.42, 11.2, -8); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) fine(ball(.2, 12, 8), M(0xfff2cc, { emissive: 0xffdf9a, emissiveIntensity: 1.2 }), -72.3, 8.8 + i * 1.6, -8 + s * 2.95, false); block(-70.8, -8, 4.4, 9);
    solid(2.6, 3.4, 2.6, cloth('#cf8a7c', '#f3d0c4', 4), -66.6, 2.6, -8, .5); for (const a of [-1, 1]) for (const b of [-1, 1]) solid(.3, 1, .3, w, -66.6 + a, .5, -8 + b, .05); block(-66.6, -8, 2.6, 2.6); }
  solid(6, .14, 9, cloth('#b5564a', '#f3d9b8', 5), -60, .07, -4, .05);
  pic(6.4, 4.8, -72.9, 14.8, 8, Math.PI / 2, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9cc7d8'); s.addColorStop(1, '#e9dcc0'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#7fa06a'; g.fillRect(0, h * .74, w, h); for (const [x, body, hair] of [[190, '#26303c', '#1d1612'], [322, '#fffaf2', '#2b1c14']]) { g.fillStyle = body; g.beginPath(); g.moveTo(x - 48, h); g.quadraticCurveTo(x - 50, h * .56, x, h * .55); g.quadraticCurveTo(x + (x > 200 ? 96 : 50), h * .62, x + (x > 200 ? 104 : 48), h); g.fill(); g.fillStyle = hair; g.beginPath(); g.arc(x, h * .37, 46, 0, 7); g.fill(); g.fillStyle = '#f0c9a4'; g.beginPath(); g.arc(x, h * .41, 38, 0, 7); g.fill(); g.fillStyle = '#2a1a12'; g.beginPath(); g.arc(x - 13, h * .4, 4, 0, 7); g.arc(x + 13, h * .4, 4, 0, 7); g.fill(); g.strokeStyle = '#8c3a2a'; g.lineWidth = 5; g.beginPath(); g.arc(x, h * .43, 14, .3, 2.8); g.stroke(); } g.fillStyle = '#d8412f'; g.beginPath(); g.arc(256, h * .82, 26, 0, 7); g.fill(); g.textAlign = 'center'; g.font = `900 46px ${FONT}`; g.fillText('百年好合', 256, h * .16); }, '#c9a14e'); // 結婚相

  // ======== 廚房 ========
  cur = groups[2];
  floorOf(ROOMS[2], mat(0xffffff, { roughness: .3, map: canvasTex(512, 512, (g) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#8fa6a0' : '#e4e6da'; g.fillRect(x * 128, y * 128, 128, 128); g.strokeStyle = '#6c7a76'; g.lineWidth = 4; g.strokeRect(x * 128, y * 128, 128, 128); } }) }), 12);
  wall(23, 24.4, 18.7, 38.4, [2, -1]); wall(-.3, 24.4, 37, 38.4, [2, -1]); wall(-1, .4, 19.4, 38.4, [-1, 2]); tube(10, 27);
  { const cab = wood('#d9a55c', '#99682c', 1, 1), top = M(0xe9ecea, { roughness: .18 });
    solid(4.4, 7.1, 17.6, cab, 20.8, 4.45, 28.2); solid(4.7, .5, 17.6, top, 20.65, 8.25, 28.2); solid(12.3, 7.1, 4.4, cab, 12.35, 4.45, 34.8); solid(12.4, .5, 4.7, top, 12.3, 8.25, 34.65); solid(3.6, .9, 17.2, M(0x2a211a), 21.4, .45, 28.2, .05); solid(12, .9, 3.4, M(0x2a211a), 12.4, .45, 35.4, .05); block(20.8, 28.2, 4.7, 17.6); block(12.3, 34.8, 12.5, 4.7);
    for (let i = 0; i < 5; i++) { fine(rbox(.12, 6.5, 3.1, .05), cab, 18.52, 4.55, 21.4 + i * 3.3); fine(rbox(.2, .2, 1.4, .08), chrome, 18.36, 6.6, 21.4 + i * 3.3); } for (let i = 0; i < 4; i++) { fine(rbox(2.9, 6.5, .12, .05), cab, 7.8 + i * 3.05, 4.55, 32.52); fine(rbox(1.4, .2, .2, .08), chrome, 7.8 + i * 3.05, 6.6, 32.36); }
    solid(3, 6.4, 17.6, cab, 21.5, 18.2, 28.2); for (let i = 0; i < 5; i++) { fine(rbox(.12, 5.8, 3.1, .05), cab, 19.95, 18.2, 21.4 + i * 3.3); fine(ball(.16, 12, 8), chrome, 19.8, 16.1, 22.5 + i * 3.3); }
    // 星盆同水喉
    fine(rbox(3, .1, 4.6, .04), chrome, 20.6, 8.53, 26.5); fine(rbox(2.4, .08, 4, .03), M(0x7e888c, { metalness: .8, roughness: .3 }), 20.6, 8.58, 26.5); fine(merge([at(cyl(.14, .16, 2.4, 14), 0, 1.2, 0), at(new T.TorusGeometry(.65, .13, 10, 20, Math.PI), -.65, 2.4, 0), at(cyl(.13, .13, .6, 12), -1.3, 2.1, 0)]), chrome, 22.2, 8.5, 26.5);
    // 爐頭、抽油煙機
    solid(7, .5, 3.8, M(0x2a2d31, { metalness: .5, roughness: .25 }), 11, 8.7, 34.8, .1); for (const x of [9.3, 12.9]) { fine(at(new T.TorusGeometry(.9, .1, 8, 28), 0, 0, 0, Math.PI / 2), M(0x101214), x, 9.02, 34.8); fine(merge([0, 1, 2, 3].map((i) => at(rbox(1.1, .12, .14, .04), Math.cos(i * 1.571) * .8, 0, Math.sin(i * 1.571) * .8, 0, -i * 1.571))), M(0x101214), x, 9.08, 34.8); const f = fine(merge([...Array(10)].map((_, i) => at(cyl(0, .11, .5, 8), Math.cos(i * .628) * .72, .2, Math.sin(i * .628) * .72))), M(0x4aa8ff, { emissive: 0x2a7dff, emissiveIntensity: 2, transparent: true, opacity: .85 }), x, 9, 34.8, false); kitchenFx.flames.push(f); }
    for (const x of [8.6, 10.2, 11.8, 13.4]) fine(at(cyl(.24, .28, .24, 16), 0, 0, 0, Math.PI / 2), M(0xc9ced1, { metalness: .7, roughness: .3 }), x, 8.68, 32.8);
    solid(7.4, 1.4, 4, M(0xd3d8da, { metalness: .7, roughness: .3 }), 11, 17.3, 34.9); solid(3.4, 8, 3, M(0xd3d8da, { metalness: .7, roughness: .3 }), 11, 22, 35.4); for (let i = 0; i < 6; i++) fine(rbox(6, .06, .2, .02), 0x6c7477, 11, 16.56, 33.6 + i * .5);
    { // 雪櫃：向住門口；頂同底都行得
      const fr = M(0xeef2ef, { roughness: .22 }), st = M(0xd3d8da, { metalness: .75, roughness: .28 }); solid(5.2, 15.2, 5, fr, 3.2, 8.5, 34.3, .4); for (const q of [-1, 1]) for (const e of [-1, 1]) solid(.6, .9, .6, 0x3a3f42, 3.2 + q * 2.1, .45, 34.3 + e * 1.9, .1); fine(rbox(5.25, .15, .1, .03), 0x9aa6a4, 3.2, 10.9, 31.76); deco(.25, 2.6, .3, st, 5.2, 13, 31.6); deco(.25, 3, .3, st, 5.2, 8, 31.6);
      for (const [x, y, c, w, h] of [[2.2, 13.6, 0xd8412f, .7, .5], [3.4, 12.6, 0xf0c23c, .5, .5], [1.6, 12.4, 0x3c7fc0, .6, .7]]) fine(rbox(w, h, .12, .05), c, x, y, 31.76); fine(rbox(1.7, 2.1, .04, .01), 0xfffdf4, 2.6, 8.4, 31.78); block(3.2, 34.3, 5.2, 5.2); }
    solid(3, 3.6, 3, M(0xd8412f, { roughness: .35 }), 2.2, 1.8, 25.6, .4); fine(at(cyl(1.35, 1.35, .3, 24), 0, 0, 0), 0xf4f1ea, 2.2, 3.7, 25.6); block(2.2, 25.6, 3, 3); // 米桶
    view(4.6, 8, 17, 14.5, 36.92, Math.PI); { const c = canvasTex(256, 860, (g, cw, ch) => { g.fillStyle = '#c7281f'; g.fillRect(0, 0, cw, ch); g.strokeStyle = '#f6d25a'; g.lineWidth = 9; g.strokeRect(14, 14, cw - 28, ch - 28); g.fillStyle = '#f6d25a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 160px ${FONT}`; [...'定福灶君'].forEach((q, i) => g.fillText(q, cw / 2, ch * (i + .5) / 4)); }); fine(new T.PlaneGeometry(1.5, 5), mat(0xffffff, { map: c }), 7.4 - .9, 13, 36.93, false).rotation.y = Math.PI; }
    for (let i = 0; i < 6; i++) { const m = fine(ball(.5, 12, 8), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .2, depthWrite: false }), 12.9, 11, 34.8, false); m.receiveShadow = false; kitchenFx.steam.push(m); }
    solid(4, .16, 6, cloth('#4f8a72', '#cfe5d6', 5), 11, .08, 29.6, .05);
  }

  // ======== 廁所 ========
  cur = groups[3];
  floorOf(ROOMS[3], mat(0xffffff, { roughness: .25, map: canvasTex(512, 512, (g) => { g.fillStyle = '#9db6ba'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { g.fillStyle = ['#e8f1f1', '#dcebec', '#4f93a8', '#eef4f3', '#cfe3e5'][(x * 7 + y * 3 + (x * y) % 5) % 5]; g.fillRect(x * 32 + 2, y * 32 + 2, 28, 28); } }) }), 8);
  wall(-48.4, -47, 19.4, 37.8, [-1, 3]); wall(-48.4, -23, 36.4, 37.8, [3, -1]); wall(-24.4, -23, 19.4, 36.4, [3, -1]); tube(-36, 28, 7);
  off(-6, 37.4, () => {
  { // 浴缸：四邊加底，入面係空嘅
    solid(6, 1.2, 11, white, -38, .6, -12.5); for (const x of [-40.6, -35.4]) solid(.8, 5.4, 11, white, x, 2.7, -12.5, .3); for (const z of [-17.6, -7.4]) solid(6, 5.4, .8, white, -38, 2.7, z, .3); fine(rbox(4.6, .1, 9.4, .04), M(0x9bd3df, { roughness: .05, transparent: true, opacity: .7 }), -38, 3.2, -12.5); block(-38, -12.5, 6, 11);
    fine(at(cyl(.1, .1, 11, 12), 0, 0, 0, Math.PI / 2), chrome, -35.2, 20, -12.5); const p = new T.PlaneGeometry(4.6, 15, 60, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 8) * .24); p.computeVertexNormals(); const c = mat(0xffffff, { side: T.DoubleSide, roughness: .4, map: canvasTex(512, 1024, (g) => { g.fillStyle = '#fdf6e8'; g.fillRect(0, 0, 512, 1024); for (let i = 0; i < 60; i++) { g.fillStyle = ['#ff9f7a', '#6fc3cf', '#ffd76a'][i % 3]; g.beginPath(); g.ellipse((i * 137) % 512, (i * 211) % 1024, 26, 16, i, 0, 7); g.fill(); } }) }); fine(p, c, -35.2, 12.4, -15.6).rotation.y = Math.PI / 2;
    fine(merge([at(cyl(.12, .12, 9, 12), 0, 0, 0), at(cyl(.8, .5, .4, 20), .9, 4.4, 0, 0, 0, -.5), at(cyl(.1, .1, 1.2, 10), .5, 4.5, 0, 0, 0, 1.5)]), chrome, -40.7, 13, -12.5);
    // 坐廁
    solid(3.4, 4.6, 1.8, white, -28.5, 6.4, -2, .3); fine(ball(.22, 12, 8), chrome, -28.5, 8.75, -2); solid(2.2, 3.4, 3.4, white, -28.5, 1.7, -4.2, .5); fine(at(lathe([[.7, -1], [1.3, -.5], [1.7, .2], [1.75, .5], [1.4, .5], [1.1, 0], [.001, -.3]], 32), 0, 0, 0, 0, 0, 0, [1, 1, 1.25]), mat(0xf7f8f6, { roughness: .15, side: T.DoubleSide }), -28.5, 3.4, -4.9); fine(at(new T.TorusGeometry(1.45, .24, 10, 32), 0, 0, 0, Math.PI / 2, 0, 0, [1, 1, .6]), white, -28.5, 4.05, -4.9).scale.z = 1.25; boxes.push({ min: [-36.2, 2.6, 30.4], max: [-32.8, 4.1, 34.4] }); block(-28.5, -4, 3.8, 6);
    // 洗手盆、鏡櫃
    solid(5.4, 7.4, 3.6, wood('#dfe4e2', '#a9b5b3'), -29.5, 3.7, -16.2); solid(5.8, .5, 4.2, white, -29.5, 7.65, -15.9, .2); fine(at(ball(1.4, 28, 14), 0, 0, 0, 0, 0, 0, [1.2, .12, .9]), M(0xc4d2d4, { roughness: .1 }), -29.5, 7.9, -15.6); fine(merge([at(cyl(.15, .17, 1.2, 12), 0, .6, 0), at(cyl(.12, .12, 1.3, 10), 0, 1.15, .6, 1.4)]), chrome, -29.5, 7.9, -17.2); block(-29.5, -16, 5.8, 4);
    solid(5.4, 6.4, .8, white, -29.5, 14.4, -17.6); fine(rbox(5, 6, .05, .02), M(0xf2f8fa, { metalness: 1, roughness: .03 }), -29.5, 14.4, -17.17); solid(5.4, .3, 1.8, white, -29.5, 10.6, -17.1, .06);
    // 洗衣機
    solid(5.4, 8.2, 4.4, M(0xf2f4f3, { roughness: .25 }), -35, 4.1, -3.2, .25); fine(at(new T.TorusGeometry(1.6, .24, 12, 36), 0, 0, 0), chrome, -35, 3.8, -5.45); fine(at(ball(1.45, 24, 14), 0, 0, 0, 0, 0, 0, [1, 1, .22]), M(0x31434f, { roughness: .05 }), -35, 3.8, -5.45); fine(rbox(4.6, 1.1, .1, .04), 0xd2dadb, -35, 7.2, -5.42); fine(at(cyl(.34, .38, .3, 18), 0, 0, 0, Math.PI / 2), chrome, -33.6, 7.2, -5.55); block(-35, -3.2, 5.4, 4.6);
    fine(at(cyl(.08, .08, 5, 10), 0, 0, 0, 0, 0, Math.PI / 2), chrome, -33.5, 13, -1.4); fine(rbox(3.6, 5, .2, .08), cloth('#e8897a', '#ffd9cf', 5), -33.5, 10.6, -1.35); solid(4.4, .16, 3, cloth('#6fb6c2', '#ffffff', 5), -29.5, .08, -12.4, .05); view(5, 4, -40.92, 20, -12.5, Math.PI / 2);
  }
  { // 洗衫籃：四隻短腳，下面匿得埋
    const wick = cloth('#b98a4e', '#e6c48c', 4); solid(2.6, 3.4, 2.8, wick, -24.3, 2.75, -2.6, .3); fine(rbox(2.9, .3, 3.1, .1), 0x7a5230, -24.3, 4.4, -2.6); for (const a of [-1, 1]) for (const b of [-1, 1]) fine(cyl(.12, .1, 1.1, 10), 0x4a2f1e, -24.3 + a, .55, -2.6 + b * 1.1); block(-24.3, -2.6, 2.6, 2.8); }
  // 牆上嘅鏡：阿女刷牙嗰幕會噴滿牙膏泡
  { const L = []; let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 46; i++) L.push(at(ball(.09 + r() * .3, 10, 8), (r() - .5) * 4.4, (r() - .5) * 5, 0, 0, 0, 0, [1, 1, .3])); foam = fine(merge(L), M(0xffffff, { roughness: .35 }), -29.5, 14.4, -17.1, false); foam.visible = false; }
  });
  { // 門邊毛巾櫃：頂層放洗頭水，櫃底離地
    const w = wood('#dfe4e2', '#a9b5b3'); solid(3.4, 8.2, 5, w, -26.2, 5, 33.8); for (const a of [-1, 1]) for (const b of [-1, 1]) solid(.4, 1, .4, w, -26.2 + a * 1.4, .5, 33.8 + b * 2.1, .05); for (const z of [32.6, 35]) { fine(rbox(.12, 7.4, 2.2, .05), w, -27.96, 5, z); fine(ball(.16, 12, 8), chrome, -28.1, 5.4, z + (z < 34 ? .8 : -.8)); } block(-26.2, 33.8, 3.4, 5); }
  cur = groups[0];
  buildGrid(nav);
  // 靜態嘢按物料合併嚟畫（原本嘅 mesh 收埋，只留返做降落偵測）
  const moving = new Set([foam, ...kitchenFx.flames, ...kitchenFx.steam]);
  for (const g of [...groups, shell]) if (LITE) collapse(g, { keep: moving, hide: true }); else { const by = new Map(); g.updateMatrixWorld(true); for (const m of g.children) { if (!m.isMesh || moving.has(m) || Array.isArray(m.material)) continue; const k = m.material.uuid + m.castShadow; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
    for (const list of by.values()) { if (list.length < 2) continue; const m = new T.Mesh(merge(list.map((q) => q.geometry.clone().applyMatrix4(q.matrixWorld))), list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; for (const q of list) q.visible = false; g.add(m); } }

  for (const [m, r] of floors) bakeAO(m, r); corners();
  scene.add(lights.hemi = new T.HemisphereLight(0xfff4e2, 0xae9a86, LITE ? 1.15 : .8)); // 夜晚開燈：天花光管嘅暖白光
  lights.bath = new T.PointLight(0xfff0cf, 0, 26, 1.3); lights.bath.position.set(-37, 21, 27.4); scene.add(lights.bath);
  // 主光：天花燈嘅柔和影
  const sun = lights.key = new T.DirectionalLight(0xfff0d6, LITE ? 2.15 : 1.75); sun.position.set(-26, 46, 2); sun.target.position.set(-20, 0, 9); // 差唔多正上方，似天花燈 sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 34, bottom: -34, near: 1, far: 120 }); sun.shadow.mapSize.set(LITE ? 1536 : 4096, LITE ? 1536 : 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = LITE ? 1 : 3;
  scene.add(sun, sun.target); shafts(); lights.shaft.visible = lights.dust.visible = false;
  if (SLIM) return;
  // 夜晚冇太陽射入嚟，慳返嗰盞燈同佢嘅陰影
  lights.tv = new T.PointLight(0x9fc4ff, 0, 20, 1.6); lights.tv.position.set(-16.6, 8.6, 2); lights.lamp = new T.PointLight(0xffb765, 0, 24, 1.7); lights.pc = new T.PointLight(0xa890ff, 0, 16, 1.6); lights.pc.position.set(-28.4, 9.6, -8); if (LITE) scene.remove(lights.bath); else scene.add(lights.tv, lights.lamp, lights.pc); // 手機高畫質：呢幾盞燈直接喺光照格入面計
}
export const SUN = new T.Vector3(.3, -.52, .8).normalize();
// 地板嘅環境遮蔽：每個位向上射線，睇下俾幾多傢俬擋住。開場計一次，玩嗰陣零成本
export function bakeAO(m, r, fineAO) {
  const W = fineAO ? Math.min(240, Math.round((r.x1 - r.x0) * (LITE ? 1 : 1.5))) : LITE ? 56 : 96, H = Math.max(24, Math.round(W * (r.z1 - r.z0) / (r.x1 - r.x0))), D = 7, dirs = []; for (let i = 0; i < 26; i++) { const u = (i + .5) / 26, a = i * 2.39996, s = Math.sqrt(u); dirs.push([Math.cos(a) * s, Math.sqrt(1 - u), Math.sin(a) * s]); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), near = boxes.filter((b) => !b.glass && b.min[1] < D && b.max[0] > r.x0 - D && b.min[0] < r.x1 + D && b.max[2] > r.z0 - D && b.min[2] < r.z1 + D);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = r.x0 + (i + .5) / W * (r.x1 - r.x0), z = r.z0 + (j + .5) / H * (r.z1 - r.z0), o = [x, .06, z], set = near.filter((b) => b.max[0] > x - D && b.min[0] < x + D && b.max[2] > z - D && b.min[2] < z + D); let open = 0;
    for (const d of dirs) { let hit = D; for (const b of set) { let t0 = 0, t1 = hit; for (let k = 0; k < 3; k++) { const q = 1 / (d[k] || 1e-6); let a = (b.min[k] - o[k]) * q, e = (b.max[k] - o[k]) * q; if (a > e) [a, e] = [e, a]; if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1) break; } if (t0 <= t1) hit = Math.min(hit, t0); } open += Math.min(1, hit / D); }
    const v = Math.round(255 * Math.min(1, fineAO ? .5 + .56 * open / dirs.length : .16 + .9 * open / dirs.length)), k = (j * W + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; m.material.aoMap = t; m.material.aoMapIntensity = 1.15;
  const over = new T.Mesh(m.geometry, new T.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, alphaMap: inverse(c), opacity: fineAO ? .3 : .42, polygonOffset: true, polygonOffsetFactor: -1 })); over.position.copy(m.position).setY(m.position.y + .012); over.rotation.copy(m.rotation); m.parent.add(over);
}
function inverse(c) { const n = document.createElement('canvas'); n.width = c.width; n.height = c.height; const g = n.getContext('2d'); g.filter = 'invert(1)'; g.drawImage(c, 0, 0); if (!('filter' in g) || g.filter === 'none') { const d = g.getImageData(0, 0, n.width, n.height); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 - d.data[i]; g.putImageData(d, 0, 0); } const t = new T.CanvasTexture(n); t.colorSpace = T.NoColorSpace; return t; }
// 牆角、天花邊嘅暗位
export function corners(top = ROOM.y) {
  const c = document.createElement('canvas'); c.width = 1; c.height = 64; const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 64); s.addColorStop(0, 'rgba(48,28,14,0)'); s.addColorStop(.55, 'rgba(48,28,14,.1)'); s.addColorStop(1, 'rgba(48,28,14,.42)'); g.fillStyle = s; g.fillRect(0, 0, 1, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Y = top, e = .03;
  ROOMS.forEach((r, i) => { // 貼圖底邊貼住角落
    const L = [], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, w = r.x1 - r.x0, d = r.z1 - r.z0, q = (len, h, x, y, z, rx, ry, rz) => L.push(at(at(new T.PlaneGeometry(len, h), 0, h / 2, 0, 0, 0, rz), x, y, z, rx, ry));
    const no = r.open || ''; for (const [len, x, z, ry, q0] of [[w, cx, r.z0 + e, 0, 'n'], [w, cx, r.z1 - e, Math.PI, 's'], [d, r.x0 + e, cz, Math.PI / 2, 'w'], [d, r.x1 - e, cz, -Math.PI / 2, 'e']]) { if (no.includes(q0)) continue; L.push(at(new T.PlaneGeometry(len, 5).rotateZ(Math.PI).translate(0, -2.5, 0), x, Y, z, 0, ry)); const u = at(new T.PlaneGeometry(len, 4).rotateZ(Math.PI).translate(0, -2, 0).rotateX(-Math.PI / 2), 0, 0, 0); L.push(at(u.scale(1, -1, 1), x, Y - e, z, 0, ry)); }
    for (const [x, z, ry, q0] of [[r.x0 + e, r.z0 + e, 0, 'nw'], [r.x1 - e, r.z0 + e, -Math.PI / 2, 'ne'], [r.x1 - e, r.z1 - e, Math.PI, 'se'], [r.x0 + e, r.z1 - e, Math.PI / 2, 'sw']]) { if ([...q0].some((c) => no.includes(c))) continue; L.push(at(new T.PlaneGeometry(Y, 4).translate(0, 2, 0).rotateZ(Math.PI / 2).scale(-1, 1, 1), x, Y / 2, z, 0, ry)); L.push(at(new T.PlaneGeometry(Y, 4).translate(0, 2, 0).rotateZ(Math.PI / 2).scale(-1, 1, 1), x, Y / 2, z, 0, ry - Math.PI / 2)); }
    if (!L.length) return; const k = new T.Mesh(merge(L), m); m.side = T.DoubleSide; groups[i].add(k);
  });
}
// 窗邊嘅光柱同浮塵
function shafts() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), a = g.createLinearGradient(0, 128, 0, 0); a.addColorStop(0, 'rgba(150,180,255,.8)'); a.addColorStop(1, 'rgba(150,180,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 128); const L = [], Z = -ROOM.z + .7;
  for (let i = 0; i < 8; i++) { const p = new T.PlaneGeometry(1, 1), v = p.attributes.position, x = -14.6 + i * 2.75; for (let k = 0; k < 4; k++) { const far = v.getY(k) > 0 ? 1 : 0, top = v.getX(k) > 0 ? 20.8 : 9.2, len = 20; v.setXYZ(k, x + SUN.x * len * far, top + SUN.y * len * far, Z + SUN.z * len * far); } L.push(p); }
  const m = lights.shaft = new T.Mesh(merge(L), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, opacity: LITE ? .07 : .12, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); groups[0].add(m);
  const n = LITE ? 60 : 170, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const l = Math.random() * 19, y = 9 + Math.random() * 12; P[i * 3] = -15 + Math.random() * 20 + SUN.x * l; P[i * 3 + 1] = y + SUN.y * l; P[i * 3 + 2] = Z + SUN.z * l; }
  const d = new T.BufferGeometry(); d.setAttribute('position', new T.BufferAttribute(P, 3)); lights.dust = new T.Points(d, new T.PointsMaterial({ color: 0xc4d4ff, size: .07, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending })); groups[0].add(lights.dust);
}
// 將點 p 推出 mesh k 外面（保持距離 R）；有撞到就回傳推出方向
const _m = new T.Matrix4(), _p = new T.Vector3(), _s = new T.Vector3();
export function pushOut(p, k, R) {
  const g = k.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox;
  _p.copy(p).applyMatrix4(_m.copy(k.matrixWorld).invert()); _s.setFromMatrixScale(k.matrixWorld);
  let m = 1e9, ax = null, to = 0;
  for (const c of ['x', 'y', 'z']) {
    const r = R / _s[c], lo = _p[c] - b.min[c] + r, hi = b.max[c] + r - _p[c]; if (!(lo > 0 && hi > 0)) return null;
    if (lo * _s[c] < m) { m = lo * _s[c]; ax = c; to = b.min[c] - r; } if (hi * _s[c] < m) { m = hi * _s[c]; ax = c; to = b.max[c] + r; }
  }
  if (!ax) return null;
  _p[ax] = to; const n = _p.applyMatrix4(k.matrixWorld).clone().sub(p); p.add(n); return n.normalize();
}
// 線段（a→b，粗度 r）最早撞到實心方塊嘅位置；冇撞到就係 1
export function sweep(a, b, r = 0) {
  let best = 1;
  const A = [a.x, a.y, a.z], D = [b.x - a.x, b.y - a.y, b.z - a.z];
  for (const q of boxes) {
    let t0 = 0, t1 = 1, ok = true;
    for (let i = 0; i < 3 && ok; i++) {
      const lo = q.min[i] - r, hi = q.max[i] + r;
      if (Math.abs(D[i]) < 1e-7) { if (A[i] < lo || A[i] > hi) ok = false; }
      else { let u = (lo - A[i]) / D[i], v = (hi - A[i]) / D[i]; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) ok = false; }
    }
    if (ok && t0 < best) best = t0;
  }
  const lo = [OUT.x0 + r, r, OUT.z0 + r], hi = [OUT.x1 - r, ROOM.y - r, OUT.z1 - r];
  for (let i = 0; i < 3; i++) { if (D[i] > 0) best = Math.min(best, Math.max(0, (hi[i] - A[i]) / D[i])); if (D[i] < 0) best = Math.min(best, Math.max(0, (lo[i] - A[i]) / D[i])); }
  return best;
}
