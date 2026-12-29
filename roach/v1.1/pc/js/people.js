import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG } from './config.js';
import { sweep, ROOM, kitchenFx, boxes } from './room.js';
import { roomOf, findPath, nearest, blocked } from './nav.js';
import { mat, M as shared, canvasTex, rbox, cyl, ball, lathe, at, merge, collapse, LITE, SLIM, cloth as weave } from './kit.js';
import { items, shoeMesh } from './items.js';
import { pcSet } from './tv.js';
import { sfx } from './audio.js';
import { DEF } from './scene.js';
import { FOLKS } from './folks.js';
import { ACTS } from './acts.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), lerp = (a, b, t) => a + (b - a) * t;
const COMMON = { hit: ['哈！打中你！', '睇你仲死唔死！'], miss: ['走得咁快嘅？！', '佢識閃㗎！'] };
const LINES = {
  mum: { ...COMMON, poke: ['等我睇下底下……', '匿喺度係咪！'], chase: ['死曱甴，睇我一拍收你皮！', '你都幾大隻喎！', '企喺度！'], panic: ['呀——！！大曱甴呀！', '唔好埋嚟呀！！', '行開呀你！'], crazy: ['呀呀呀呀呀呀！！', '救命呀！！佢掂到我呀！！', '搬屋！！即刻搬屋！！'], cower: ['我對腳軟咗……', '頭先嗰隻有手掌咁大……'], fly: ['佢識飛㗎？！！', '點解佢識飛㗎！！！'], come: ['邊度呀？你唔好郁呀！', '乜事呀？見鬼呀？'], wake: ['我……我喺邊度？', '頭先係咪發夢……'],
    broke: ['弊！我啲嘢呀！', '呢隻好貴㗎！', '今次大鑊！'], statue: ['觀音娘娘，有怪莫怪！'], cat: ['我隻招財貓呀！'], tv: ['我套劇未睇完㗎！'], lost: ['匿咗去邊呀？', '你估你走得甩？'], hunt: ['一定仲喺度。', '見到一隻，即係有一竇！'], back: ['算啦，眼不見為淨。', '聽日買曱甴屋。'] },
  girl: { ...COMMON, poke: ['……'], panic: ['媽咪呀！！曱甴呀！！', '佢望住我呀！佢真係望住我呀！'], crazy: ['呀呀呀呀呀！！！', '我唔住喺度喇！！'], cower: ['我今晚唔瞓喇……'], fly: ['有翼㗎！！有翼㗎！！'], wake: ['我死咗未？'], broke: ['唔關我事㗎！'], statue: ['大吉利是！'], tv: ['冇得睇劇喇！'], lost: ['佢去咗邊？'], hunt: ['……'], back: ['我唔刷牙喇！'], scream: ['呀————！！！'], stare: ['……'], bye: ['瞓覺喇。'] },
  dad: { ...COMMON, poke: ['我……我篤下先。', '出嚟呀你！'], chase: ['食我拖鞋啦！', '唔好阻住我呀！', '我唔驚你㗎！'], panic: ['嘩嘩嘩嘩！！', '唔好過嚟！老婆——！！', '……我唔係驚，我係俾佢嚇親！'], crazy: ['救命呀！！', '呀呀呀呀呀！！佢喺我褲腳！！'], cower: ['我抖抖先……', '叫阿嫲啦，阿嫲唔驚。'], fly: ['佢有翼㗎！！！', '走呀！！！'], come: ['咩事咩事？'], wake: ['我……我冇暈，我瞌眼瞓咋。'], broke: ['唔關我事㗎……', '死喇，老婆會鬧。'], statue: ['大吉利是！'], cat: ['隻貓！'], tv: ['冇波睇喇！'], lost: ['匿咗去邊？', '走得咁快嘅？'], hunt: ['我執隻拖鞋先。', '佢一定仲喺屋企。'], back: ['當睇唔到算啦。', '聽日先搵人滅蟲。'] },
  gran: { ...COMMON, poke: ['匿埋都冇用！', '阿嫲知你喺度。'], chase: ['一隻曱甴啫，睇我嘅！', '污糟嘢，過嚟！', '我打過嘅曱甴多過你食米！'], panic: ['咦？佢識飛㗎！', '哎吔，飛埋嚟！'], crazy: ['哎吔哎吔哎吔！！'], cower: ['等阿嫲唞啖氣。'], fly: ['陰功囉，有翼嘅！'], come: ['乜嘢事呀？'], wake: ['邊個推我呀？'], broke: ['陰功囉！', '我買咗三十年㗎！', '唉，碎碎平安。'], statue: ['觀音菩薩，罪過罪過！'], cat: ['隻貓仔呀！'], tv: ['冇得睇粵劇喇！'], lost: ['我對眼唔好呀……', '走咗去邊？'], hunt: ['等阿嫲嚟！', '我聞到佢喺度。'], back: ['返去睇住個鑊先。', '費事同你嘈。'] }
};
export const NAMES = { mum: '阿媽', dad: '阿爸', gran: '阿嫲', girl: '阿女' };
// 每人有兩樣嘢做，每局抽一樣；做做下會轉場。exit = 起身之後企嘅位
const SPOTS = {
  mum: [{ x: -1.3, z: 4.9, yaw: Math.PI / 2, hip: 5.5, exit: [-6, 4.9], act: 'lap', label: '睇緊電視', where: '客廳', look: .02 }, { x: 16.4, z: 26.5, yaw: -Math.PI / 2, exit: [15.6, 26.5], act: 'lap', label: '洗緊碗', where: '廚房', look: -.35 }],
  girl: [{ x: -35.5, z: 25.3, yaw: 0, exit: [-35.5, 26], act: 'brush', label: '刷緊牙', where: '廁所', look: 0 }, { x: -32.1, z: -8, yaw: -Math.PI / 2, hip: 5.1, exit: [-32, -12.5], act: 'pad', label: '打緊機', where: '仔女房', look: -.08 }],
  dad: [{ x: -62, z: 4.8, yaw: 0, hip: 5.7, exit: [-62, -1.6], act: 'pad', label: '碌緊手機', where: '主人房', look: -.32 }, { x: 3, z: -14, yaw: 0, exit: [3, -13.2], act: 'paper', label: '睇緊報紙', where: '客廳', look: -.3 }],
  gran: [{ x: 11.8, z: 30.4, yaw: Math.PI, exit: [11.8, 29.8], act: 'stir', label: '煮緊宵夜', where: '廚房', look: -.45 }, { x: 13, z: 11.8, yaw: Math.PI, exit: [13, 11], act: 'pray', label: '拜緊神', where: '客廳', look: -.2 }]
};

// 身體比例固定（1 = 10 厘米）：上臂、前臂永遠唔會變長，打唔到就要行近、彎腰或者跳
const BASIS = new T.Matrix4(), ARM = 3.25, STICK = 5, WAIST = 7.8, UPPER = 4.3, FULL = ARM * 2 - .1 + STICK;

// 紅白藍膠袋：姑婆武器
const redbag = () => { const t = canvasTex(256, 256, (c) => { c.fillStyle = '#f4f4f1'; c.fillRect(0, 0, 256, 256); for (const v of [0, 1]) for (const [x, w, k] of [[8, 34, '#c2202ecc'], [52, 10, '#1f4fa0cc'], [70, 34, '#1f4fa0cc'], [136, 34, '#c2202ecc'], [180, 10, '#1f4fa0cc'], [198, 34, '#1f4fa0cc']]) { c.fillStyle = k; v ? c.fillRect(0, x, 256, w) : c.fillRect(x, 0, w, 256); } }); return new T.Mesh(merge([at(rbox(2.7, 1.2, 2.7, .2), 0, 0, -1.2), at(new T.TorusGeometry(.62, .07, 6, 18, Math.PI), 0, .3, .1, Math.PI / 2), at(new T.TorusGeometry(.62, .07, 6, 18, Math.PI), 0, -.3, .1, Math.PI / 2), at(cyl(.09, .09, 1.9, 8), 0, 0, 1.6, Math.PI / 2)]), mat(0xffffff, { map: t, roughness: .55 })); };
// 受驚：各有各嚇法（右手、左手、個身向前彎幾多）
const FRIGHT = {
  up: (c) => ({ r: [2.7 + Math.sin(c) * .8, 16.3 + Math.cos(c * 1.2) * 1, -1.2], l: [-2.7 + Math.cos(c) * .8, 16.3 + Math.sin(c * 1.1) * 1, -1.2], lean: -.14 }), cover: (c) => ({ r: [.5, 13.25 + Math.sin(c * 2) * .08, -1.75], l: [-.5, 13.1 + Math.cos(c * 2) * .08, -1.8], lean: -.2 }),
  shrink: (c) => ({ r: [-.55, 11.7 + Math.sin(c * 2) * .1, -1.9], l: [.55, 11.1 + Math.cos(c * 2) * .1, -2.1], lean: .3 }), push: (c) => ({ r: [1.3 + Math.sin(c * .8) * .4, 12.6, -4.9 - Math.sin(c) * .5], l: [-1.3 + Math.sin(c * .8) * .4, 12.9, -4.9 + Math.sin(c) * .5], lean: -.22 }),
  lean: (c) => ({ r: [3.2 + Math.sin(c) * .5, 15.2 + Math.cos(c) * .6, -2], l: [-1, 13.4, -3.2], lean: -.34 })
};
// v1.1：執曱甴、俾佢呃咗、見到一竇
const EXTRA = { fetch: ['咦，死咗喎。', '終於死咗喇。', '邊個打死㗎？', '等我掃走佢先。'], sham: ['佢詐死㗎！！', '佢郁返喇！！！', '詐屍呀！！！'], baby: ['一竇呀！！！', '點解咁多隻㗎！！', '佢生咗仔呀！！！', '地下識郁㗎！！'], reach: ['執唔到，費事理佢。', '咁入，由佢啦。'] };
const FIGHT = ['chase', 'windup', 'swing', 'recover', 'poke'];
export class Person {
  constructor(kind, scene, world, m, itemsys, hooks) {
    this.id = kind; const F = this.F = DEF ? FOLKS[kind] : null, L = F?.toon; if (F) kind = F.kind; this.kind = kind; this.voice = F?.voice || kind; this.lines = F?.lines || LINES[kind]; this.K = F ? { ...CFG.people[kind], ...F.stats } : CFG.people[kind]; this.name = F?.name || NAMES[kind]; const mum = !F && kind === 'mum', dad = !F && kind === 'dad', gran = !F && kind === 'gran', girl = !F && kind === 'girl'; // F：新場景嘅人，用返四種行為底，造型另計
    this.items = itemsys; this.hooks = hooks; this.scene = scene;
    const rig = this.rig = new T.Group(); scene.add(rig); const g = this.g = new T.Group(); rig.add(g);
    const shirt = canvasTex(1024, 1024, (c) => { c.fillStyle = '#74489c'; c.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 60; i++) { const x = (i * 389) % 1024, y = (i * 241) % 1024, r = 22 + i % 3 * 7; for (const ox of [0, 1024, -1024]) { c.save(); c.translate(x + ox, y); c.rotate(i); c.fillStyle = '#4f9b6a'; for (const a of [.6, 3.4]) { c.beginPath(); c.ellipse(Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7, r * .8, r * .32, a, 0, 7); c.fill(); } c.fillStyle = i % 2 ? '#f7bcd3' : '#f6d765'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(Math.cos(k * 1.256) * r * .8, Math.sin(k * 1.256) * r * .8, r * .68, r * .46, k * 1.256, 0, 7); c.fill(); } c.fillStyle = '#c0552e'; c.beginPath(); c.arc(0, 0, r * .3, 0, 7); c.fill(); c.restore(); } } });
    shirt.wrapS = shirt.wrapT = T.RepeatWrapping;
    const knit = () => { const t = canvasTex(512, 512, (c) => { c.fillStyle = '#7d2f3a'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.strokeStyle = (x + y) % 2 ? '#c98a5c' : '#a8505c'; c.lineWidth = 5; c.beginPath(); c.moveTo(x * 64 + 32, y * 64 + 8); c.lineTo(x * 64 + 54, y * 64 + 32); c.lineTo(x * 64 + 32, y * 64 + 56); c.lineTo(x * 64 + 10, y * 64 + 32); c.closePath(); c.stroke(); } }); return mat(0xffffff, { map: t, roughness: .95 }); };
    const pj = () => { const t = canvasTex(512, 512, (c) => { c.fillStyle = '#f3dfae'; c.fillRect(0, 0, 512, 512); for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { const X = x * 85 + (y % 2 ? 60 : 18), Y = y * 85 + 38; c.fillStyle = '#fffaf0'; for (const [a, b, r] of [[0, 0, 15], [17, -7, 18], [35, 0, 14]]) { c.beginPath(); c.arc(X + a, Y + b, r, 0, 7); c.fill(); } c.fillRect(X, Y, 36, 14); } }); t.wrapS = t.wrapT = T.RepeatWrapping; return mat(0xffffff, { map: t, roughness: .95 }); }; // 雲仔睡衣
    const tone = this.tone = new T.Color(dad ? 0xdca878 : gran ? 0xe9c3a0 : 0xf0c39a), skin = this.skin = mat(tone, { roughness: .55 }), cloth = this.cloth = F ? mat(L.shirt, { roughness: .85 }) : mum ? mat(0xffffff, { map: shirt, roughness: .85 }) : dad ? weave('#f4f4ee', '#d5d8d6', 14) : girl ? pj() : knit(), sleeve = dad ? skin : cloth, hair = mat(F ? L.hair : gran ? 0xc9c6c2 : 0x2a201d, { roughness: .5 }), pants = F ? mat(L.pants, { roughness: .9 }) : dad ? weave('#5a6152', '#8b937e', 8) : gran ? weave('#3a3542', '#6a6378', 8) : girl ? cloth : weave('#2f4a68', '#5a7898', 8), plastic = shared(F ? 0x26262a : dad ? 0x2f6fb5 : gran ? 0x7a4b8c : girl ? 0x5b9aa0 : 0xe05a86, { roughness: .35 }), dark = shared(0x1c1512, { roughness: .15 });
    const P = (geo, m, x = 0, y = 0, z = 0, par = g) => { const k = new T.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; par.add(k); return k; };
    // 腳：大髀、小腿分開，識屈膝；著膠拖鞋
    this.legs = [-1, 1].map((s) => { const l = new T.Group(), k = new T.Group(); l.position.set(s * .8, 6.4, 0); k.position.y = -3; l.add(k); g.add(l);
      l.thigh = P(lathe([[.001, -3.2], [.6, -3.1], [.68, -2.2], [.86, -.4], [.8, .3], [.001, .5]], 24), pants, 0, 0, 0, l); l.shin = P(lathe([[.52, -2.5], [.56, -2.3], [.62, -.8], [.6, .1], [.001, .3]], 24), pants, 0, 0, 0, k); P(ball(.63, 20, 14), pants, 0, 0, 0, k); P(cyl(.34, .3, .7, 18), skin, 0, -2.7, 0, k); P(at(ball(.5, 18, 12), 0, 0, 0, 0, 0, 0, [.82, .5, 1.75]), skin, 0, -3.08, -.45, k);
      l.sole = P(rbox(1.05, .22, 2.35, .1), plastic, 0, -3.28, -.42, k); P(at(new T.TorusGeometry(.46, .11, 10, 24, Math.PI), 0, 0, 0, .25, 0, 0, [1, .95, 3]), plastic, 0, -3.2, -.75, k); l.knee = k; return l; });
    const hips = P(at(ball(1.62, 28, 18), 0, 0, 0, 0, 0, 0, [1, .85, .82]), pants, 0, 6.8, 0);
    // 上身由腰開始郁，彎腰打嘢用
    const b = this.torso = new T.Group(); b.position.y = WAIST; g.add(b); const flat = [1, 1, .8];
    this.trunk = P(at(lathe([[1.66, -1.5], [1.74, -1.2], [1.62, 0], [1.6, .9], [1.68, 2.2], [1.62, 3.4], [1.3, 4.3], [.78, 4.85], [.56, 5.05]], 40), 0, 0, 0, 0, 0, 0, flat), cloth, 0, 0, 0, b); P(at(new T.TorusGeometry(.6, .12, 10, 28), 0, 0, 0, Math.PI / 2, 0, 0, [1, 1, .85].reverse()), shared(dad ? 0xe2e2da : gran ? 0x5c1f28 : girl ? 0xe9d096 : 0x5b357d), 0, 5, 0, b);
    if (dad) { P(at(ball(1.5, 28, 20), 0, 0, 0, 0, 0, 0, [1.08, .95, .82]), cloth, 0, .5, -.42, b); P(merge([-1, 1].map((s) => at(ball(.76, 20, 14), s * 1.05, 4.05, -.05, 0, 0, 0, [.8, .9, 1]))), skin, 0, 0, 0, b); }
    if (gran) P(merge([0, 1, 2, 3].map((i) => at(ball(.12, 12, 8), 0, 3.6 - i * 1, -1.36 + (i > 2 ? .02 : 0)))), shared(0xe6bb4a, { metalness: .6, roughness: .3 }), 0, 0, 0, b);
    if (mum || gran) { const apron = gran ? weave('#5c8f86', '#a9d0c6', 6) : weave('#f6efdc', '#ffffff', 6); apron.side = T.DoubleSide; P(at(lathe([[1.74, -.1], [1.72, .2], [1.72, 1.2], [1.78, 2.4]], 30, Math.PI - .85, 1.7), 0, 0, 0, 0, 0, 0, [1, 1, .84]), apron, 0, 0, 0, b); P(at(lathe([[1.98, -4], [1.9, -2.4], [1.8, -1], [1.74, .1]], 30, Math.PI - .85, 1.7), 0, 0, 0, 0, 0, 0, [1, 1, .84]), apron, 0, WAIST, 0, g); /* 圍裙下截跟住個身，彎腰唔會翹起 */ P(at(lathe([[1.76, 0], [1.76, .34]], 40), 0, 0, 0, 0, 0, 0, [1, 1, .84]), shared(0xd8412f), 0, .1, 0, b); P(rbox(1.5, 1.1, .12, .05), shared(gran ? 0xf0d9a4 : 0xf0b0c4), 0, WAIST - 1.3, -1.56, g).rotation.x = .06; }
    if (L?.apron) { const a = mat(L.apron, { side: T.DoubleSide, roughness: .9 }); P(at(lathe([[1.98, -4], [1.9, -2.4], [1.8, -1], [1.74, .1]], 30, Math.PI - .95, 1.9), 0, 0, 0, 0, 0, 0, [1, 1, .84]), a, 0, WAIST, 0, g); }
    if (mum) P(merge([-1, 1].map((s) => at(rbox(.2, 2.6, .08, .03), s * .75, 3.5, -1.24, .22, 0, s * .1))), shared(0xd8412f), 0, 0, 0, b);
    P(merge([-1, 1].map((s) => at(ball(.78, 20, 14), s * 1.38, UPPER - .1, 0, 0, 0, 0, [.95, .9, .95]))), sleeve, 0, 0, 0, b);
    // 頭
    const h = this.head = new T.Group(); h.position.y = 6.9; b.add(h); P(cyl(.5, .6, 1.9, 22), skin, 0, 5.4, .05, b); P(ball(.52, 20, 14), skin, 0, 6.1, .05, b); const H = (geo, m) => P(geo, m, 0, 0, 0, h);
    const skull = H(at(ball(1.55, 36, 28), 0, 0, 0, 0, 0, 0, [.98, 1.1, .96]), skin); H(merge([at(ball(.36, 16, 12), -.72, -.42, -1.08, 0, 0, 0, [1, .8, .6]), at(ball(.36, 16, 12), .72, -.42, -1.08, 0, 0, 0, [1, .8, .6])]), shared(dad ? 0xcf9068 : 0xe9967e)); H(merge([at(ball(.25, 16, 12), 0, -.2, -1.6, 0, 0, 0, [1, .9, 1]), at(ball(.15, 12, 8), -.2, -.26, -1.5), at(ball(.15, 12, 8), .2, -.26, -1.5), at(ball(.34, 14, 10), -1.52, -.1, .05, 0, 0, 0, [.4, 1, .7]), at(ball(.34, 14, 10), 1.52, -.1, .05, 0, 0, 0, [.4, 1, .7])]), skin);
    H(merge([-1, 1].map((s) => at(ball(.31, 20, 16), s * .54, .14, -1.3, 0, 0, 0, [1, 1.05, .7]))), shared(0xffffff, { roughness: .15 })); this.eyes = H(merge([-1, 1].map((s) => at(ball(.16, 16, 12), s * .52, .12, -1.49, 0, 0, 0, [1, 1, .45]))), dark); H(merge([-1, 1].map((s) => at(ball(.05, 8, 6), s * .52 + .05, .2, -1.565))), shared(0xffffff)); H(merge([-1, 1].map((s) => at(new T.TorusGeometry(.32, .045, 8, 20, Math.PI), s * .54, .16, -1.37))), hair);
    if (!dad && !F) H(merge([-1, 1].map((s) => at(ball(.11, 12, 8), s * 1.6, -.5, .05))), shared(0x3aa36a, { roughness: .1 })); // 玉耳環
    const cap = H(at(new T.SphereGeometry(dad ? 1.64 : 1.7, 36, 22, 0, Math.PI * 2, 0, dad ? 1.5 : 1.75), 0, dad ? .16 : .2, dad ? .16 : .22, .55), hair); if (mum || gran) H(at(ball(gran ? .62 : .75, 22, 16), 0, gran ? 1.2 : .6, gran ? 1.6 : 1.75), hair);
    if (dad) { H(merge([...Array(9)].map((_, i) => at(cyl(0, .3, .7, 8), -1 + i * .25, 1.62 - Math.abs(i - 4) * .1, -.5, -.9, 0, (4 - i) * .12))), hair); H(at(new T.SphereGeometry(1.575, 30, 10, 0, Math.PI, 2, .8), 0, 0, 0, 0, Math.PI, 0, [.985, 1.1, .97]), mat(0x8a6a52, { transparent: true, opacity: .45, roughness: .9 })); }
    if (girl) { const tw = weave('#8fb9b2', '#c9e2dc', 6); H(at(new T.SphereGeometry(1.8, 34, 20, 0, Math.PI * 2, 0, 1.25), 0, .3, .2, .5, 0, 0, [1, 1.05, 1]), tw); H(merge([at(new T.TorusGeometry(1.55, .3, 12, 36), 0, .86, .16, Math.PI / 2 + .42, 0, 0, [1.02, 1.02, 1]), at(ball(.62, 18, 12), .2, 1.95, .2, 0, 0, .3, [1.5, .75, 1]), at(ball(.4, 14, 10), .9, 2.1, .2)]), tw); } // 毛巾包頭
    if (L?.hat === 'chef') { const w = shared(0xfaf9f4, { roughness: .95 }); H(merge([at(cyl(1.5, 1.45, 1.1, 24), 0, 1.5, .1), at(ball(1.75, 22, 14), 0, 2.4, .1, 0, 0, 0, [1, .6, 1])]), w); } if (L?.hat === 'helmet') H(at(new T.SphereGeometry(1.95, 34, 20, 0, Math.PI * 2, 0, 1.7), 0, .16, .2, .42), shared(0xf1f2ec, { roughness: .25 }));
    if (dad || gran || L?.glasses) { const f = shared(L?.glasses || (dad ? 0x22252a : 0x8a5a33), { roughness: .3 }); H(merge([...[-1, 1].flatMap((s) => [at(new T.TorusGeometry(.42, .05, 10, 28), s * .54, .12, -1.6, 0, s * -.12), at(rbox(.05, .07, 1.7, .02), s * 1.02, .18, -.85, 0, s * .32)]), at(rbox(.26, .07, .06, .02), 0, .16, -1.66)]), f); }
    if (mum) for (const [n, r, z, y0] of [[7, 1.55, -.62, .42], [6, 1.72, .15, .62], [5, 1.6, .95, .5]]) for (let i = 0; i < n; i++) { const a = .35 + i / (n - 1) * (Math.PI - .7), x = Math.cos(a) * r * .95, y = y0 + Math.sin(a) * r * .86; const c = P(cyl(.33, .33, .78, 18), shared((i + n) % 2 ? 0xf06a9b : 0x59bcc6, { roughness: .4 }), x, y, z, h); c.rotation.set(Math.PI / 2, 0, 0); const e = P(merge([at(new T.TorusGeometry(.33, .05, 6, 18), 0, .39, 0, Math.PI / 2), at(new T.TorusGeometry(.33, .05, 6, 18), 0, -.39, 0, Math.PI / 2)]), shared(0xffffff), 0, 0, 0, c); e.castShadow = false; }
    this.brows = [-1, 1].map((s) => P(rbox(.72, dad ? .22 : .15, .16, .07), hair, s * .55, .7, -1.42, h)); this.mouth = P(at(ball(.34, 20, 14), 0, 0, 0, 0, 0, 0, [1.1, 1, .4]), shared(0x6b1512), 0, -.8, -1.26, h); this.lips = P(at(new T.TorusGeometry(.34, .075, 10, 28), 0, 0, 0, 0, 0, 0, [1.1, 1, 1]), shared(mum ? 0xc4303a : 0xb06a58, { roughness: .3 }), 0, -.8, -1.36, h);
    // 手臂：長度係死嘅，只會轉關節
    const limb = (geo, m) => { const k = new T.Mesh(geo, m); k.castShadow = k.receiveShadow = true; rig.add(k); return k; }, up = () => limb(lathe([[.44, -ARM / 2], [.62, -ARM / 2 + .5], [.66, 0], [.7, ARM / 2]], 24), sleeve), fore = () => limb(lathe([[.44, -ARM / 2], [.47, -ARM / 2 + .9], [.3, ARM / 2]], 22), skin);
    this.arm = [up(), fore()]; this.larm = [up(), fore()]; this.elbows = [0, 1].map(() => limb(ball(.47, 18, 12), skin)); this.stick = limb(cyl(.085, .11, STICK, 14), shared(0xf4f4ee, { roughness: .3 }));
    this.hands = [0, 1].map(() => limb(merge([at(ball(.46, 18, 14), 0, 0, .22, 0, 0, 0, [.8, 1.1, .7]), ...[-.36, -.12, .12, .36].map((y) => at(new T.TorusGeometry(.25, .115, 10, 18, 4.4), 0, y, 0, Math.PI / 2, 0, .4)), at(rbox(.2, .62, .2, .09), .28, .32, .12, .3, 0, -.4)]), skin)); this.ringBand = limb(dad ? at(cyl(.36, .36, .22, 20), 0, 0, 0, Math.PI / 2) : new T.TorusGeometry(.33, .07, 10, 28), dad ? shared(0x22252a) : shared(0x3aa36a, { roughness: .1 }));
    const grid = canvasTex(512, 512, (c) => { c.clearRect(0, 0, 512, 512); if (gran) { c.strokeStyle = '#c9ced1'; c.lineWidth = 5; c.save(); c.beginPath(); c.ellipse(256, 256, 205, 240, 0, 0, 7); c.clip(); for (let i = 0; i < 512; i += 26) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); } c.restore(); c.strokeStyle = '#f07a24'; c.lineWidth = 44; c.beginPath(); c.ellipse(256, 256, 212, 232, 0, 0, 7); c.stroke(); return; }
      c.fillStyle = '#ec3f7c'; c.beginPath(); c.roundRect(0, 0, 512, 512, 70); c.fill(); c.globalCompositeOperation = 'destination-out'; for (let x = 44; x < 450; x += 43) for (let y = 44; y < 450; y += 43) { c.beginPath(); c.roundRect(x, y, 31, 31, 6); c.fill(); } });
    this.swat = F?.weapon === 'bag' ? redbag() : F?.weapon === 'ladle' ? new T.Mesh(merge([at(cyl(.11, .11, 4.2, 12), 0, 0, 1, Math.PI / 2), at(ball(1.25, 24, 14), 0, 0, -1.7, 0, 0, 0, [1, .34, 1])]), shared(0xb9bcc0, { metalness: .85, roughness: .3 })) : F?.weapon ? new T.Mesh(at(cyl(.42, .42, 5.4, 18), 0, 0, 0, Math.PI / 2), shared(F.weapon === 'paper' ? 0xd9d3c2 : 0xf6f5f0, { roughness: .95 })) : new T.Mesh(merge([at(rbox(2.3, .5, 5.2, .24), 0, 0, 0), at(new T.TorusGeometry(1.05, .3, 10, 26, Math.PI), 0, .22, -1, 0, 0, 0, [1, .95, 3])]), shared(F ? [0x3f79a8, 0xe05a86, 0x4e8f78, 0xd8892f][this.name.charCodeAt(0) % 4] : gran ? 0x7a4b8c : 0xe05a86, { roughness: .35 })); this.swat.castShadow = true; rig.add(this.swat); 
    if (dad || F && this.K.range) { this.shoe = shoeMesh(); rig.add(this.shoe); }
    // 手上道具：手掣、鑊鏟、報紙、牙刷
    const Q = (geo, m) => { const k = new T.Mesh(geo, m); k.castShadow = true; k.visible = false; g.add(k); return k; };
    this.props = { pad: (dad || girl) && Q(merge([at(rbox(1.5, .3, .8, .14), 0, 0, 0), at(ball(.32, 14, 10), -.72, -.1, .3), at(ball(.32, 14, 10), .72, -.1, .3), at(cyl(.12, .12, .22, 12), -.35, .22, .1), at(cyl(.12, .12, .22, 12), .35, .22, .1)]), shared(0xf4f4f0, { roughness: .3 })),
      paper: dad && Q(merge([at(new T.PlaneGeometry(2.1, 3), -1, 0, 0, -.25, .18), at(new T.PlaneGeometry(2.1, 3), 1, 0, 0, -.25, -.18)]), mat(0xffffff, { side: T.DoubleSide, roughness: .95, map: canvasTex(512, 720, (c) => { c.fillStyle = '#efe9da'; c.fillRect(0, 0, 512, 720); c.fillStyle = '#222'; c.font = '900 74px "Noto Serif HK","Noto Serif CJK HK","PMingLiU",serif'; c.textAlign = 'center'; c.fillText('屋邨日報', 256, 90); c.fillStyle = '#b3241b'; c.font = '900 52px "Noto Serif HK","Noto Serif CJK HK","PMingLiU",serif'; c.fillText('惡烏蠅再現', 256, 170); c.fillStyle = '#999'; c.fillRect(40, 200, 432, 190); c.fillStyle = '#666'; for (let y = 0; y < 16; y++) for (let x = 0; x < 3; x++) c.fillRect(40 + x * 148, 415 + y * 18, 132, 7); }) })),
      stir: gran && Q(merge([at(cyl(.07, .07, 3, 10), 0, .9, 0), at(rbox(.8, .9, .07, .03), 0, -.9, 0)]), shared(0xc9ced1, { metalness: .7, roughness: .3 })),
      brush: (mum || girl) && Q(merge([at(rbox(1.5, .12, .14, .05), .5, 0, 0), at(rbox(.4, .24, .16, .04), -.2, .12, 0)]), shared(0x3c8fd0, { roughness: .3 })) };
    // 暈低：交叉眼同頭頂轉圈嘅星
    this.ko = H(merge([-1, 1].flatMap((s) => [-.785, .785].map((a) => at(rbox(.62, .13, .1, .04), s * .54, .14, -1.58, 0, 0, a)))), dark); this.ko.visible = false; this.ko.castShadow = false;
    this.stars = new T.Group(); const st = new T.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .2 : .48, a = i * .6283 + Math.PI / 2; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    for (let i = 0; i < 5; i++) { const q = new T.Mesh(new T.ShapeGeometry(st), new T.MeshBasicMaterial({ color: 0xffd257, side: T.DoubleSide })); this.stars.add(q); } this.stars.visible = false; scene.add(this.stars);
    this.ring = new T.Mesh(new T.RingGeometry(1, 1.22, 40), new T.MeshBasicMaterial({ color: 0xffb02e, transparent: true, opacity: .85, side: T.DoubleSide, depthTest: false })); this.ring.renderOrder = 9; scene.add(this.ring);
    this.body = new C.Body({ mass: 0, type: C.Body.KINEMATIC, material: m, collisionFilterGroup: 4, collisionFilterMask: 2, shape: new C.Box(new C.Vec3(1.6, 3.5, 1.3)) }); world.addBody(this.body);
    this.core = [this.trunk, hips, skull, cap, ...this.legs.flatMap((l) => [l.thigh, l.shin, l.sole])]; this.limbs = [...this.arm, ...this.larm, ...this.hands, this.stick]; this.bend = V(0, -1, 0);
    this.pos = V(); this.tip = V(); this.want = V(); this.from = V(); this.to = V(); this.prev = V(); this.trail = []; this.active = false; this.rig.visible = this.ring.visible = false; this.spots = F ? DEF.spots[this.id] : SPOTS[kind]; if (SLIM) this.slim();
    if (F) { this.props = {}; for (const s of this.spots) { const A = ACTS[s.act]; if (A?.build && !this.props[s.act]) { const o = this.props[s.act] = A.build(); o.visible = false; g.add(o); } } }
  }
  // 手機：會自己郁嘅零件（都記喺 this 入面）保留，其他按關節合併；細件唔落影
  slim() {
    const flat = [], keep = new Set(), seen = new Set(), scan = (o, d) => { if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); if (o.isMesh) return keep.add(o); if (o.isObject3D) { for (const k of ['thigh', 'shin', 'sole']) if (o[k]) keep.add(o[k]); return; } if (d < 3 && (Array.isArray(o) || Object.getPrototypeOf(o) === Object.prototype)) for (const v of Object.values(o)) scan(v, d + 1); };
    for (const k of ['core', 'limbs', 'legs', 'arm', 'larm', 'elbows', 'hands', 'brows', 'props', ...Object.keys(this)]) if (!['items', 'hooks', 'scene', 'K'].includes(k)) scan(this[k], 0);
    this.rig.traverse((o) => { if (o.isMesh && o.children.length && !keep.has(o)) { o.updateMatrix(); flat.push(o); } }); for (const o of flat) for (const c of [...o.children]) { c.applyMatrix4(o.matrix); o.parent.add(c); } // 髮卷
    const joints = []; this.rig.traverse((o) => { if (o.isGroup) joints.push(o); }); for (const j of joints) collapse(j, { keep, own: new Set([this.skin]) });
    this.rig.traverse((o) => { if (o.isMesh && o.castShadow) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < .7) o.castShadow = false; } });
  }
  // 開局：放喺自己嗰個位度做緊嘢；唔喺屋企就收埋
  enter(active, spot) {
    this.active = active; this.rig.visible = active; this.ring.visible = this.ko.visible = this.stars.visible = false; this.eyes.visible = true; this.rig.position.set(0, 0, 0); this.rig.quaternion.identity(); Object.assign(this, { scare: 0, band: 0, bandT: 0, ended: -99, immune: 0, after: null, tilt: 0, sleepy: false, sees: false, poked: false, pokeCool: 2, lob: 1.5, bent: 0, flail: 0, drop: 0, nod: 0, tapped: new Map() }); if (!active) { this.pos.set(0, -60, 0); this.body.position.set(0, -60, 0); return; }
    this.cine = null; this.woken = false; this.spot = this.spots[spot ?? (Math.random() * this.spots.length | 0)]; this.pos.set(this.spot.x, 0, this.spot.z); this.yaw = this.spot.yaw; this.state = 'busy'; this.sit = 1; this.t = 0; this.rage = this.alert = this.walk = this.vel = this.jump = this.lean = this.sayT = this.swings = 0; this.cool = 2; this.setRest(); this.next = null; this.stay = this.roam(); this.path = []; this.repath = 0; this.lostT = 0; this.clock = Math.random() * 9; this.post = { lean: 0, jump: 0, d: 99 }; this.trail.length = 0; this.seen = V(); this.eye = null; this.hold = null; this.stopped = false;
    this.tip.copy(this.shoulder(1)).add(V(1, 2, 1)); this.body.position.set(this.pos.x, 3.5, this.pos.z); this.head.rotation.set(0, 0, 0); this.pose(0);
  }
  roam() { return !this.F ? 35 + Math.random() * 30 : this.spots.length < 2 ? 1e9 : 9 + Math.random() * 9; }
  get D() { return this.hooks.diff(); }
  setRest() { const r = this.kind === 'girl' || this.F?.focus ? null : this.D.rest; this.rest0 = r ? (r[0] + Math.random() * (r[1] - r[0])) * (this.F ? 2.2 : 1) : 1e9; }
  get armed() { return !this.cine && this.state !== 'stare' && this.state !== 'busy' && this.state !== 'rise' && this.state !== 'sit'; }
  get status() { const s = { fetch: '嚟緊執你', poke: '篤緊底下', faint: '暈咗', panic: '慌失失', crazy: '崩潰緊', cower: '腳軟', stare: '……', come: '趕緊過嚟', leave: '走緊' }[this.state]; return s ? s : this.state === 'busy' ? this.spot.label : this.state === 'search' ? (this.hooks.heat() >= 5 ? '殺緊過嚟！' : this.D.hunt > 1 ? '周圍搵緊你' : '巡緊屋') : this.state === 'home' || this.state === 'sit' ? '返去' + this.spot.where : this.state === 'look' ? '搵緊你' : '追緊你！'; }
  say(k, force) { if (!force && this.sayT > 0) return; const l = this.lines[k] || EXTRA[k]; if (!l) return; const line = l[Math.random() * l.length | 0]; this.hooks.say(line, this); sfx.say(this.voice, this.pos.clone().setY(14.5 + this.base), line.length, line); this.sayT = 2.6; }
  // 隻拍移去目標；中間有傢俬就先舉高繞過去
  reachTo(goal, k) { const next = this.tip.clone().lerp(goal, k); if (sweep(this.tip, next, .05) < 1) next.copy(this.tip).lerp(this.shoulder(1).add(V(0, 4, 0)), k); this.tip.copy(next); }
  get base() { return (this.spot?.hip && this.sit ? (this.spot.hip - 6.4) * this.sit : 0) - (this.drop || 0) + (this.cine?.lift || 0) + this.rise; }
  get rise() { return DEF?.rise ? DEF.rise(this.pos.x, this.pos.z) : 0; } // 企喺台上面
  shoulder(s, lean = this.lean + this.hunch, jump = this.jump) { return V(s * 1.5, WAIST + this.base + jump + UPPER * Math.cos(lean), -UPPER * Math.sin(lean)).applyAxisAngle(UP, this.yaw).add(this.pos); }
  get hunch() { return this.F ? { unc: .14, clean: .1 }[this.id] || 0 : this.kind === 'gran' ? .16 : 0; }
  // 揀最慳力又夠得到嘅姿勢：彎幾多腰、跳幾高
  posture(p) {
    if (this.rise) p = V(p.x, p.y - this.rise, p.z);
    let best = null; const flat = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), f = Math.sqrt(Math.max(0, flat * flat - 2.25));
    for (let lean = 0; lean <= 1.001; lean += .125) for (let jump = 0; jump <= (p.y > 18 ? 3.6 : 0); jump += .6) { const d = Math.hypot(f - UPPER * Math.sin(lean), p.y - WAIST - jump - UPPER * Math.cos(lean)), c = Math.max(0, d - FULL + 1.1) * 100 + Math.max(0, 4 - d) * 6 + lean + jump * .5; if (!best || c < best.c) best = { c, lean, jump, d }; }
    return best;
  }
  inReach(p) { const a = this.shoulder(1), v = p.clone().sub(a), l = v.length(); return p.copy(a).addScaledVector(v.divideScalar(l || 1), Math.max(1.4, Math.min(FULL, l))); }
  // ---------- 驚嚇 ----------
  headAt() { return V(this.pos.x, 14.7 + this.base, this.pos.z); }
  go(s) { if (this.state === 'busy' || this.state === 'sit' || this.state === 'rise') { this.after = s; this.leaving = false; this.state = 'rise'; } else this.begin(s); }
  begin(s) {
    this.state = s; this.after = null; this.ring.visible = false; this.path = []; this.repath = 0; this.arrive = false; this.hold = null; this.stopped = false; this.goal = null;
    if (s === 'chase') { this.t = .25; this.patience = this.K.patience * this.D.patience; this.lostT = 0; this.alert = 100; this.say('chase', true); sfx.warn(this.pos); }
    else if (s === 'panic') { this.t = 2.1; this.threw = 0; } else if (s === 'crazy') { this.t = 6; this.yell = 1.2; this.threw = 0; } else if (s === 'search') this.startSearch(); else if (s === 'come') this.say('come', true);
    else if (s === 'poke') { this.t = this.dur = 1.35; this.ring.visible = true; this.say('poke', true); sfx.warn(this.pos); } else if (s === 'cower') { this.t = 2.6; this.say('cower', true); } else if (s === 'fetch') { this.t = 13; this.sweepT = 0; this.sweepD = 1.9; this.say('fetch', true); }
  }
  // 見唔見到隻曱甴：遠 1、腳邊 2、貼面 3。每次遇到，每一級只計一次；20 秒內再嚇同一個人計一半
  perceive(dt, fly) {
    this.immune = Math.max(0, this.immune - dt); this.scare = Math.max(0, this.scare - (this.state === 'crazy' ? 0 : 1.1) * dt); this.sees = false; if (this.sleepy || this.cine || this.F?.focus && !this.woken && (this.state === 'busy' && !this.after || this.state === 'sit') || fly.dead || fly.safe > 0 || this.state === 'faint') return;
    const H = this.hooks, h = this.headAt(), dx = fly.pos.x - this.pos.x, dz = fly.pos.z - this.pos.z, flat = Math.hypot(dx, dz), front = (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / (flat || 1) > -.15, d = h.distanceTo(fly.pos), N = 12 * (.75 + this.D.notice * .25);
    let b = 0; if (!H.hidden() && flat < 24 && (front || flat < 4.5 || this.armed && this.state !== 'home') && sweep(h, fly.pos, 0) > .97) b = d < (H.flying() ? 8 : 5.6) ? 3 : flat < 4.8 ? 2 : flat < N || H.flying() && flat < 20 ? 1 : 0;
    if (this.F && this.state === 'busy' && this.spot.act === 'sleep' && b < 3) b = 0; if (this.F?.slow && !this.woken && this.state === 'busy' && !this.after) { this.stareT = b ? (this.stareT || 0) + dt : Math.max(0, (this.stareT || 0) - dt * .5); if (this.stareT < this.F.slow) b = 0; } this.sees = b > 0; if (b > this.band) { H.spotted(this, b);
      if (!this.band) this.half = this.clock - this.ended < 20; this.band = b; this.bandT = 4;
      const amb = H.ambush(), tough = this.kind === 'gran' ? (H.flying() ? this.F ? 1.5 : 3 : this.F ? this.F.brave ? 0 : .6 : 0) : 1, v = Math.round(CFG.roach.scare[b] * (this.half ? .5 : 1) * (amb ? 2 : 1) * tough); this.shock(v, amb ? 'pop' : ['', 'far', 'feet', 'face'][b]);
    } else if (b === this.band) this.bandT = 4; else if ((this.bandT -= dt) <= 0) { this.band = b; if (!b) this.ended = this.clock; }
  }
  shock(v, why) {
    if (this.cine) return;
    this.scare = Math.min(100, this.scare + v); if (!v && why === 'near') return; this.eye = this.eye || this.pos; this.hooks.scared(this, v, why); const s = this.scare; this.flail = 1;
    if (this.state === 'faint' || this.state === 'stare' || this.state === 'crazy') return; const f = this.hooks.flying(), L = this.hooks.heat(); if (!f && this.kind !== 'girl' && (L >= 5 || L === 4 && s < 80)) { if (!FIGHT.includes(this.state)) this.go('chase'); return; }
    if (s >= 80) { this.go('crazy'); this.say(f ? 'fly' : 'crazy', true); sfx.scream(this.voice, this.headAt(), 1.15); }
    else if (s >= 40 || this.kind === 'girl' || f) { this.go('panic'); this.say(f ? 'fly' : 'panic', true); sfx.scream(this.voice, this.headAt(), .8); }
    else if (!FIGHT.includes(this.state) && !['panic', 'cower'].includes(this.state)) this.go('chase');
  }
  provoke() { this.go('chase'); }
  hurl(fly) { const a = this.shoulder(1), from = a.clone().add(V(0, 1.5, -1.5).applyAxisAngle(UP, this.yaw)), v = fly.pos.clone().add(V((Math.random() - .5) * 2, 0, (Math.random() - .5) * 2)).sub(from), k = v.length() / 34; this.hooks.actor(this); this.flail = Math.max(this.flail, .3); sfx.swish(a, this.voice); this.items.throwShoe(from.lerp(a, 1 - sweep(a, from, .5)), v.normalize().multiplyScalar(34).add(V(0, CFG.gravity * k / 2, 0))); }
  // 慌亂中執到乜掟乜
  fling(fly) {
    const a = this.shoulder(1); let best = null; for (const it of items) { if (it.dead || it.hung || it.k.mass > 2.6) continue; const d = it.mesh.position.distanceTo(a); if (d < 8 && (!best || d < best.d) && Math.random() < .8) best = { d, it }; }
    this.hooks.actor(this); sfx.swish(a, this.voice); const e = 2.4, t = fly.pos.clone().add(V((Math.random() - .5) * e, 0, (Math.random() - .5) * e));
    if (best) { const it = best.it, p = it.mesh.position, k = Math.max(.25, Math.min(.7, t.distanceTo(p) / 26)); it.body.wakeUp(); it.body.position.y += .15; it.body.velocity.set((t.x - p.x) / k, (t.y - p.y) / k + CFG.gravity * k / 2, (t.z - p.z) / k); it.body.angularVelocity.set(6, 3, 5); it.hot = .8; }
    else this.hurl(fly);
  }
  // 手舞足蹈，掃跌身邊嘅嘢
  thrash(fly) {
    for (const it of items) {
      if (it.dead) continue; const p = it.mesh.position, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz); if (d > 5 + it.r || p.y > 17 || p.y < 3 && d > 3 || this.clock - (this.tapped.get(it) ?? -9) < 1.4) continue;
      this.tapped.set(it, this.clock); this.hooks.actor(this); const k = 19 / (1 + it.k.mass * .35), s = Math.random() < .5 ? 1 : -1; this.items.strike(it, V((-dz * s * .8 + dx * .5) / (d || 1) * k, 6 + Math.random() * 6, (dx * s * .8 + dz * .5) / (d || 1) * k), 0); sfx.smack(p); break;
    }
  }
  // ---------- 暈低 ----------
  // 身體沿住 dir 冧落去：冇嘢頂住就成個人瞓低，前面有傢俬就挨埋去
  solidAt(p0, r) { const p = DEF?.rise ? { x: p0.x, y: p0.y + this.rise + .05, z: p0.z } : p0; return (this.around || boxes).some((b) => p.x > b.min[0] - r && p.x < b.max[0] + r && p.y > b.min[1] - r && p.y < b.max[1] + r && p.z > b.min[2] - r && p.z < b.max[2] + r); }
  topple(dir) { let a = 0; for (let q = .06; q <= 1.5; q += .06) { for (let h = 3; h <= 16.8; h += .8) if (this.solidAt(this.pos.clone().addScaledVector(dir, Math.sin(q) * h).setY(Math.cos(q) * h + 1.3 * Math.sin(q)), 1.05)) return a; a = q; } return a; }
  stoop(dir) { let a = 0; for (let q = .06; q <= 1.45; q += .06) { for (let h = 1.4; h <= 9; h += .7) if (this.solidAt(this.pos.clone().addScaledVector(dir, Math.sin(q) * h).setY(WAIST + Math.cos(q) * h), .95)) return a; a = q; } return a; }
  faint(dir) {
    if (this.state === 'faint' || this.immune > 0 || this.cine) return false; const d = dir.clone().setY(0); if (d.lengthSq() < .01) d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); d.normalize(); this.push = d.clone(); const X = this.pos.x, Z = this.pos.z; this.around = boxes.filter((b) => b.min[0] < X + 19 && b.max[0] > X - 19 && b.min[2] < Z + 19 && b.max[2] > Z - 19);
    this.ring.visible = false; this.hold = null; this.after = null; this.nap = this.kind === 'gran' && (!this.F || this.F.brave) ? 3 : 6 + 6 * this.scare / 100; this.state = 'faint'; this.t = 0; this.ko.visible = true; this.eyes.visible = false; this.stars.visible = true; this.done = new Set(); this.jump = this.drop = 0; this.lean = this.kind === 'gran' ? .1 : 0;
    this.seated = this.sit > .4 && !!this.spot.hip; if (!this.seated && this.sit > 0) this.sit = 0;
    // 十六個方向都量一次：瞓得低就向後冧；埋身有矮傢俬就趴上去。愈近撞擊方向愈優先，斜企得少過 40 度嘅唔要
    const low = (e) => [2.1, 2.8, 3.5, 4.2].some((r) => { const p = this.pos.clone().addScaledVector(e, r); return boxes.some((b) => !b.wall && b.max[1] > 3 && b.max[1] < 9.2 && b.max[1] - b.min[1] > .3 && p.x > b.min[0] && p.x < b.max[0] && p.z > b.min[2] && p.z < b.max[2]); });
    let best = null; for (let n = 0; n < 16 && !this.seated; n++) { const a = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .3927, e = d.clone().applyAxisAngle(UP, a), off = Math.abs(a) / Math.PI, f = this.topple(e); let s = (f > 1.15 ? 1.5 : f > .75 ? .7 : f * .3) - off * .8, m = 'flat', q = f; if (f < 1.2 && low(e)) { const l = this.stoop(e), k = (l > .85 ? 1.6 : l > .6 ? .9 : 0) - off * .8; if (k > s) { s = k; m = 'stoop'; q = l; } } if (!best || s > best.s) best = { s, m, q, e }; if (!n && s > 1.4) break; }
    this.fall = best?.e || d; this.mode = best?.m || 'flat'; this.max = best?.q || 0;
    if (!this.seated && !(this.mode === 'flat' && this.max > 1.15 || this.mode === 'stoop' && this.max > .6)) { // 位太窄瞓唔落：一屁股坐低，兩隻腳伸直。揀個伸得直腳嘅方向
      const reach = (e) => { for (let r = 1.5; r <= 7.5; r += .75) if (this.solidAt(this.pos.clone().addScaledVector(e, r).setY(1.2), .8)) return r; return 9; }; let g = null; for (let n = 0; n < 16; n++) { const e = d.clone().negate().applyAxisAngle(UP, (n % 2 ? 1 : -1) * Math.ceil(n / 2) * .3927), r = reach(e); if (!g || r > g.r + .4) g = { r, e }; if (r > 8) break; }
      this.mode = 'slump'; this.max = .16; this.fall = g.e; this.legs2 = Math.min(1, g.r / 7.5); }
    this.landedT = 0; sfx.scream(this.voice, this.headAt(), .45, true); return true;
  }
  faintStep(dt) {
    this.t += dt; const T0 = .62, up = this.t > this.nap; let k = up ? 1 - Math.min(1, (this.t - this.nap) / 1.1) : Math.min(1, this.t / T0) ** 2.1; if (up) k = k * k * (3 - 2 * k);
    if (this.seated) { this.lean = -.28 * k; this.nod = .5 * k; }
    else if (this.mode === 'slump') { if (!up) this.turn(Math.atan2(-this.fall.x, -this.fall.z), dt * 12); this.drop = 5.1 * k; this.lean = .16 * k; this.nod = .42 * k; }
    else if (this.mode === 'stoop') { if (!up) this.turn(Math.atan2(-this.fall.x, -this.fall.z), dt * 14); this.lean = this.max * k; } else this.tilt = this.max * k;
    if (!up && !this.landedT) { // 冧落去沿途壓爛嘅嘢
      const flat = this.mode === 'flat', a0 = this.max * k, base = flat ? 0 : WAIST, len = flat ? 17 : 10.5, sg = new T.Line3(this.pos.clone().setY(base + (flat ? 3 : 1)).addScaledVector(this.fall, Math.sin(a0) * (flat ? 3 : 1)), this.pos.clone().addScaledVector(this.fall, Math.sin(a0) * len).setY(base + Math.cos(a0) * len)), q = V();
      if (!this.seated) for (const it of items) if (!it.dead && !this.done.has(it) && sg.closestPointToPoint(it.mesh.position, true, q).distanceTo(it.mesh.position) < 2.1 + it.r) { this.done.add(it); this.hooks.actor(this); if (it.hp > 1) it.hp = 1; const m = 22 / (1 + it.k.mass * .22), s = V((Math.random() - .5) * 6, 5, (Math.random() - .5) * 6); this.items.strike(it, this.fall.clone().multiplyScalar(m).add(s), 26); }
      if (k >= 1) { this.landedT = this.t; sfx.thump(this.pos); this.hooks.shake(.9); const c = this.pos.clone().addScaledVector(this.fall, Math.sin(this.max) * len * .7).setY(flat ? 1 : base); this.hooks.puff(c); this.hooks.felled(this, sg);
        for (const it of items) { if (it.dead || this.done.has(it)) continue; const d = it.mesh.position.distanceTo(c), w = 1 - d / 9; if (w > 0) this.items.strike(it, V((it.mesh.position.x - c.x) / (d + .1) * w * 9, w * 15 / (1 + it.k.mass * .4), (it.mesh.position.z - c.z) / (d + .1) * w * 9), 0); } }
    }
    if (up && k <= 0) { this.tilt = this.lean = this.nod = this.drop = 0; this.ko.visible = this.stars.visible = false; this.eyes.visible = true; this.immune = 20; this.band = 0; this.ended = this.clock; this.scare = Math.min(this.scare, 55); this.say('wake', true); if (this.seated) { this.after = 'cower'; this.state = 'rise'; } else this.begin('cower'); }
    this.body.position.set(0, -20, 0); this.tip.copy(this.shoulder(1)).add(V(3.4, 2.5, 0).applyAxisAngle(UP, this.yaw)); this.vel = 0; this.pose(dt); const ax = V(this.fall.z, 0, -this.fall.x); this.rig.quaternion.setFromAxisAngle(ax, this.tilt); this.rig.position.copy(this.pos).sub(this.pos.clone().applyQuaternion(this.rig.quaternion)); this.rig.position.y += 1.3 * Math.sin(this.tilt);
    this.rig.updateMatrixWorld(true); const h = this.head.getWorldPosition(V()), o = V(0, 2.4, 0).applyQuaternion(this.rig.quaternion).lerp(V(0, 2.6, 0), .6); this.stars.position.copy(h).add(o); this.stars.children.forEach((q, i) => { const a = this.clock * 3.4 + i * 1.257; q.position.set(Math.cos(a) * 1.9, Math.sin(a * 2) * .2, Math.sin(a) * 1.9); q.rotation.y = a * 1.6; });
  }
  // 主動搵：中級逐個食物位巡；高級會估你喺邊，搵得愈耐範圍愈窄
  startSearch() { this.state = 'search'; this.ring.visible = false; this.searchT = 0; this.checks = 0; this.scan = 0; this.spotNext(); this.say('hunt'); }
  spotNext() {
    this.repath = 0; this.path = []; this.goalT = 9; this.checks++; this.arrive = false; let food = items.filter((i) => i.k.food); if (!food.length) food = items; const f = food.length ? food[Math.random() * food.length | 0].mesh.position : this.pos;
    const tr = this.hooks.trace(); if (tr) { const r = tr.r; this.goalT = r < 4 ? 2.2 : 8; this.goal = V(tr.p.x + (Math.random() - .5) * 2 * r, 0, tr.p.z + (Math.random() - .5) * 2 * r); }
    else if (this.D.hunt < 2 || !this.flyAt || Math.random() < .2 && this.searchT < 6) this.goal = V(f.x, 0, f.z);
    else { const r = Math.max(1.5, 16 - this.searchT * 1.3); this.goal = V(this.flyAt.x + (Math.random() - .5) * 2 * r, 0, this.flyAt.z + (Math.random() - .5) * 2 * r); }
  }
  goHome(line, swap) {
    if (this.D.hunt > 1 && !swap && (this.kind !== 'girl' || this.hooks.heat() >= 5)) { this.cool = this.K.cool * this.D.cool; this.alert = 0; this.startSearch(); this.scan = .8; return; }
    this.setRest(); this.state = 'home'; this.ring.visible = false; this.cool = this.K.cool * this.D.cool; this.alert = 0; this.path = []; this.repath = 0; if (line) this.say(line); }
  step(dt, fly) {
    if (this.state === 'faint') { this.sayT -= dt; this.clock += dt; this.perceive(dt, { dead: true }); return this.faintStep(dt); }
    if (this.state === 'stare') { this.sayT -= dt; this.clock += dt; this.eye = fly.pos; return this.pose(dt); }
    if (this.cine) return this.act3(dt);
    this.perceive(dt, fly); this.flail = Math.max(0, this.flail - dt * .8);
    const M = this.K; this.rage = Math.max(0, this.rage - 1.2 * dt); const R = this.rage / 100; this.sayT -= dt; this.t -= dt; this.clock += dt; this.cool -= dt;
    this.trail.push([fly.time, fly.pos.clone()]); while (this.trail.length > 2 && fly.time - this.trail[0][0] > M.aimLag) this.trail.shift();
    const to = fly.pos.clone().sub(this.pos), flat = Math.hypot(to.x, to.z), chest = V(this.pos.x, 11 + this.base, this.pos.z), dist = Math.hypot(flat, Math.max(0, Math.abs(to.y - 9 - this.base) - 5)), clear = sweep(chest, fly.pos, 0) > .96 || sweep(chest.clone().setY(15 + this.base), fly.pos, 0) > .96 ; // 高級：同一間房搵得耐，匿埋都會聽到
    this.eye = fly.dead ? null : fly.pos; let speed = 0, lean = 0, jump = 0, goal = null;
    // 未惹到佢：要飛近先會留意，停定慢好多先發現
    const D = this.D, calm = this.state === 'busy' || this.state === 'home' || this.state === 'sit' || this.state === 'search'; this.flyAt = fly.dead ? null : fly.pos;
    if (calm) {
      this.alert = Math.max(0, this.alert - 30 * dt);
    }
    if (this.state === 'busy' && this.F && this.sit > .9) lean = ACTS[this.spot.act]?.lean || 0;
    if (this.state === 'busy' && (this.rest0 -= dt) < 0 && this.alert < 1) { this.leaving = true; this.next = 'search'; this.state = 'rise'; }
    else if (this.state === 'busy') { this.yaw = this.spot.yaw; this.stay -= dt; if (this.stay < 0 && this.alert < 1) { this.stay = this.roam(); this.leaving = true; this.state = 'rise'; this.t = .8; } }
    else if (this.state === 'rise') { // 起身，行出嚟
      this.sit = Math.max(0, this.sit - dt / .55); const [ex, ez] = this.spot.exit; this.pos.x = lerp(ex, this.spot.x, this.sit); this.pos.z = lerp(ez, this.spot.z, this.sit);
      if (this.sit <= 0) { this.tip.copy(this.shoulder(1)).add(V(0, 2, 0)); if (this.leaving) { this.leaving = false; if (this.next === 'search') { this.next = null; this.startSearch(); } else { this.spot = this.spots[(this.spots.indexOf(this.spot) + 1) % this.spots.length]; this.goHome(null, true); this.cool = 1; } } else this.begin(this.after || 'chase'); }
    } else if (this.state === 'fetch') { // 以為隻曱甴死咗：攞把掃把埋嚟，彎低身掃走佢
      const q = this.posture(fly.pos);
      if (!this.hooks.sham()) { this.state = 'look'; this.t = .8; this.ring.visible = false; }
      else if (this.sweepT > 0) { this.sweepT += dt; this.face(to, dt * 9); const k = this.sweepT / this.sweepD; lean = Math.min(1, Math.max(.35, q.lean)) * Math.min(1, k * 2.4); this.ring.visible = true; this.ring.position.copy(fly.pos).y += .06; this.ring.rotation.set(-Math.PI / 2, 0, 0); this.ring.scale.setScalar(.7 + 1.5 * (1 - k)); this.want.copy(fly.pos).addScaledVector(to.clone().setY(0).normalize(), -1.5 + k * 1.1 + Math.sin(k * 26) * .35).y += .35; this.reachTo(this.want, 1 - Math.exp(-11 * dt)); if (k > .3 && !this.swept1) { this.swept1 = true; sfx.sweep(fly.pos); } if (k >= 1) { this.hooks.swept(this); this.goHome(); this.cool = 3; } }
      else { this.swept1 = false; goal = V(fly.pos.x, 0, fly.pos.z); speed = this.K.speed * .85; if (flat < 9) this.face(to, dt * 6); if (flat < 5.4 || this.arrive) { if (q.d < FULL + .6 && clear) { this.sweepT = .01; this.hooks.stoop?.(this); } else if (this.arrive) { this.fooled = this.clock; this.goHome(); this.say('reach', true); } } if (this.t <= 0) { this.fooled = this.clock; this.goHome(); } }
    } else if (this.hooks.sham() && ['chase', 'look', 'recover', 'search', 'come', 'poke'].includes(this.state)) { // 其他人企定望住
      this.ring.visible = false; this.face(to, dt * 4); this.t = Math.max(this.t, .4); this.hold = null;
    } else if (this.state === 'panic') { // 向後彈，執到乜掟乜
      const back = V(this.pos.x - fly.pos.x, 0, this.pos.z - fly.pos.z).normalize(); goal = this.goal ||= this.pos.clone().addScaledVector(back, 9); speed = 10; this.face(to, dt * 9); lean = -.16; this.flail = 1;
      if (this.t < 1.35 && this.threw < 1 || this.t < .55 && this.threw < 2) { this.threw++; if (!fly.dead) this.fling(fly); } this.thrash(fly);
      if (this.t <= 0) this.begin(this.scare >= 80 ? 'crazy' : this.scare < 40 && this.kind !== 'girl' ? 'chase' : 'cower');
    } else if (this.state === 'crazy') { // 崩潰：周圍跑，見乜撞乜
      if (!this.goal || this.arrive) { this.arrive = false; this.path = []; this.repath = 0; const r = this.hooks.area(this); this.goal = V(r.x0 + 3 + Math.random() * (r.x1 - r.x0 - 6), 0, r.z0 + 3 + Math.random() * (r.z1 - r.z0 - 6)); }
      goal = this.goal; speed = 15; this.flail = 1; this.thrash(fly); if ((this.yell -= dt) <= 0) { this.yell = 1.5 + Math.random(); sfx.scream(this.voice, this.headAt(), .7); if (Math.random() < .6) this.fling(fly); if (Math.random() < .5) this.say('crazy', true); }
      if (this.t <= 0) { this.scare = Math.min(this.scare, 55); this.begin('cower'); }
    } else if (this.state === 'poke') { // 彎低身用拖鞋篤匿埋位：圈住嗰點之後有一秒幾走
      this.face(this.pokeAt.clone().sub(this.pos), dt * 9); lean = 1.05 * Math.min(1, (this.dur - this.t) * 2.2); this.ring.position.copy(this.pokeAt).setY(.12); this.ring.rotation.set(-Math.PI / 2, 0, 0); this.ring.scale.setScalar(1.2 + 1.6 * Math.max(0, this.t - .25) / this.dur); this.reachTo(this.pokeAt, 1 - Math.exp(-(this.t < .35 ? 26 : 4) * dt));
      if (this.t <= .1 && !this.poked) { this.poked = true; sfx.swish(this.pokeAt, this.voice); sfx.smack(this.pokeAt); this.hooks.shake(.4); this.hooks.puff(this.pokeAt); this.hooks.actor(this); if (!fly.dead && Math.hypot(fly.pos.x - this.pokeAt.x, fly.pos.z - this.pokeAt.z) < 1.5 && fly.pos.y < 2) { this.hooks.killed('poke'); this.say('hit', true); } }
      if (this.t <= -.25) { this.poked = false; this.begin('search'); this.pokeCool = 4.5; }
    } else if (this.state === 'cower') { lean = .3; this.flail = Math.max(this.flail, .45); if (this.t <= 0) this.goHome('back'); }
    else if (this.state === 'come') { goal = this.dest; speed = M.speed * 1.35; if (this.arrive || Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z) < 1.2) { this.arrive = false; this.goal = this.dest; this.state = 'look'; this.patience = 6; this.t = 2.5; } }
    else if (this.state === 'leave') { goal = this.dest; speed = M.speed * 1.1; if (Math.hypot(goal.x - this.pos.x, goal.z - this.pos.z) < 1.4) this.hooks.gone(this); }
    else if (this.state === 'sit') { this.sit = Math.min(1, this.sit + dt / .6); const [ex, ez] = this.spot.exit; this.pos.x = lerp(ex, this.spot.x, this.sit); this.pos.z = lerp(ez, this.spot.z, this.sit); this.turn(this.spot.yaw, dt * 8); if (this.sit >= 1) this.state = 'busy'; }
    else if (this.state === 'home') { const [ex, ez] = this.spot.exit; goal = V(ex, 0, ez); speed = M.speed * .7; if (Math.hypot(ex - this.pos.x, ez - this.pos.z) < 1) { this.state = 'sit'; speed = 0; } }
    else if (this.state === 'search') {
      this.searchT += dt; this.goalT -= dt; const L = this.hooks.heat(); this.pokeCool = (this.pokeCool || 0) - dt;
      if (this.sees && this.searchT > .3) this.begin(this.kind === 'girl' ? 'panic' : 'chase');
      else if (L >= 3 && this.hooks.hidden() && !fly.dead && !fly.safe && this.pokeCool <= 0 && flat < 10.5 && roomOf(fly.pos.x, fly.pos.z) === roomOf(this.pos.x, this.pos.z) && Math.random() < dt * (L >= 5 ? 2.4 : 1.4)) { this.pokeCool = 4; const v = V(to.x, 0, to.z); this.pokeAt = this.pos.clone().addScaledVector(v.normalize(), Math.min(flat, 7.5)).setY(.3); this.begin('poke'); }
      if (this.state !== 'search') { /* 轉咗狀態 */ }
      else if (this.scan > 0) { this.scan -= dt; this.yaw += Math.cos(this.scan * 5) * dt * 3; if (this.scan <= 0) { if (D.hunt < 2 && this.checks > 2) this.goHome('back'); else this.spotNext(); } }
      else if (this.goalT <= 0 || this.arrive) { this.scan = L >= 5 ? .05 : D.hunt > 1 ? .6 : 1.1; if (Math.random() < .4) this.say('lost'); }
      else { goal = this.goal; speed = M.speed * (L >= 5 ? 1.2 : D.hunt > 1 ? 1 : .65); }
    }
    else if (this.state === 'look') { this.yaw += Math.cos(this.t * 5) * dt * 3; if (clear && dist < 14 && !fly.dead && this.patience > 0) { this.state = 'chase'; this.t = .2; } else if (this.t <= 0) this.goHome('back'); }
    else if (this.state === 'chase') {
      this.patience -= dt; const sees = clear && dist < 24 && !fly.dead; if (sees) { this.seen.copy(fly.pos); this.lostT = 0; } else this.lostT += dt; this.alert = Math.max(5, 100 * Math.min(1, this.patience / M.patience));
      if (fly.dead) this.goHome('hit'); else if (this.patience <= 0) this.goHome('back'); else if (this.lostT > 2.2) { this.state = 'look'; this.t = 1.3; this.say('lost'); }
      else {
        this.post = this.posture(fly.pos); lean = this.post.lean * .3; const thrower = M.range, ok = thrower ? sees && dist < thrower && sweep(this.shoulder(1), fly.pos, .3) > .93 : this.post.d < FULL - .3 && sees;
        if (thrower ? !ok || dist > 11 : flat > 5.5 || this.post.d > FULL - .6) { goal = this.seen; speed = (M.speed + M.rageSpeed * R) * (this.hooks.heat() >= 5 ? 1.15 : 1); }
        this.face(sees ? to : this.seen.clone().sub(this.pos), dt * 6); this.lob = (this.lob ?? 1.5) - dt; if (!thrower && this.hooks.heat() >= 4 && sees && !ok && !fly.safe && dist > 7 && dist < 20 && this.lob <= 0 && this.hooks.slot(this)) { this.lob = 2.6 + Math.random() * 1.6; this.hurl(fly); }
        if (this.t <= 0 && ok && !fly.safe && this.hooks.slot(this)) { this.state = 'windup'; this.dur = this.t = M.windup - M.rageWindup * R; sfx.warn(this.pos); }
      }
    } else if (this.state === 'windup') {
      this.face(to, dt * 8); this.ring.visible = true; this.ring.scale.setScalar(1 + 1.6 * Math.max(0, this.t) / this.dur);
      if (M.range) { this.target = fly.pos.clone(); this.ring.position.copy(fly.pos); this.ring.lookAt(chest); lean = -.12; }
      else { this.post = this.posture(fly.pos); this.aim(fly, R); this.reachTo(this.from, 1 - Math.exp(-13 * dt)); lean = this.post.lean; jump = this.post.jump; this.ring.position.copy(this.target); this.ring.lookAt(this.from); }
      if (fly.dead) { this.state = 'recover'; this.rest = this.t = .3; this.hold = null; this.ring.visible = false; }
      else if (this.t <= 0) { this.hooks.actor(this); this.swings++; sfx.swish(this.tip, this.voice); this.state = 'swing'; if (M.range) { this.t = M.swing; this.toss(fly, R); } else { this.lean = lean; this.jump = jump; this.hold = [lean, jump]; this.aim(fly, R, true); this.s = 0; this.done = new Set(); this.hitFly = false; this.stopped = false; this.tip.copy(this.from); } }
    } else if (this.state === 'swing') { if (M.range) { lean = .3; if (this.t <= 0) { this.state = 'recover'; this.rest = this.t = M.recover - M.rageRecover * R; this.ring.visible = false; } } else { [lean, jump] = this.hold; this.swing(dt, fly, R); } }
    else { // recover
      this.ring.visible = false; this.patience -= dt * .5; if (this.t > this.rest * .5 && this.hold) lean = this.hold[0];
      if (this.t <= 0) { this.state = 'chase'; this.t = .3; this.stopped = false; }
    }
    if (this.armed && this.state !== 'windup' && this.state !== 'swing' && this.state !== 'poke' && !(this.state === 'recover' && this.t > this.rest * .5) && !(this.state === 'fetch' && this.sweepT > 0)) { const a = this.shoulder(1); this.want.copy(V(2.2, 13.5, -1.7).applyAxisAngle(UP, this.yaw).add(this.pos)); this.want.copy(a.clone().lerp(this.want, sweep(a, this.want, .3))); this.reachTo(this.want, 1 - Math.exp(-8 * dt)); }
    const e = 1 - Math.exp(-(this.state === 'windup' ? 14 : 8) * dt); this.lean = lerp(this.lean, lean, e); this.jump = lerp(this.jump, jump, e);
    if (this.flail > 0 && this.armed && !['windup', 'swing', 'poke'].includes(this.state)) { const c = this.clock * 13, a = this.shoulder(1); this.want.copy(a).add(V(1.5 + Math.sin(c) * 2, 5.5 + Math.cos(c * 1.3), -1.2 + Math.cos(c) * 1.6).multiplyScalar(this.flail).applyAxisAngle(UP, this.yaw)); this.reachTo(this.want, 1 - Math.exp(-16 * dt)); }
    this.move(goal, speed, dt); if (this.armed) this.inReach(this.tip); this.pose(dt);
  }
  // 做緊 gimmick：成個人由 gims.js 擺佈，手、頭、口跟 cine 入面寫嘅位
  act3(dt) { const c = this.cine; this.sayT -= dt; this.clock += dt; this.flail = c.flail ?? Math.max(0, this.flail - dt * 2); this.vel = c.vel || 0; this.walk += this.vel * dt * (this.F?.skirt ? 1.25 : .75); if (c.yaw !== undefined) this.turn(c.yaw, dt * (c.turn || 8)); const l = c.lean ?? (this.sit > .9 ? ACTS[this.spot.act]?.lean || 0 : 0); this.lean = lerp(this.lean, l, 1 - Math.exp(-14 * dt)); this.jump = 0; this.gape = c.gape || 0; this.body.position.set(this.pos.x, -20, this.pos.z); this.body.velocity.set(0, 0, 0); this.pose(dt); }
  toss(fly, R) { // 用真速度掟，預咗跌落嘅弧度
    const M = this.K, e = M.error + M.rageError * R * R, from = this.shoulder(1).add(V(.4, 1.6, -2.4).applyAxisAngle(UP, this.yaw)), t = this.trail[0][1].clone().add(V((Math.random() - .5) * 2 * e, (Math.random() - .5) * e, (Math.random() - .5) * 2 * e)), v = t.clone().sub(from), time = v.length() / M.power; this.stopped = false;
    this.items.throwShoe(from.lerp(this.shoulder(1), 1 - sweep(this.shoulder(1), from, .5)), v.normalize().multiplyScalar(M.power).add(V(0, CFG.gravity * time / 2, 0)));
  }
  aim(fly, R, lock) {
    const M = this.K, e = lock ? M.error + M.rageError * R * R : 0; this.target = (lock ? this.trail[0][1] : fly.pos).clone().add(V((Math.random() - .5) * 2 * e, (Math.random() - .5) * e, (Math.random() - .5) * 2 * e));
    if (lock) this.inReach(this.target); const back = V(this.pos.x - this.target.x, 0, this.pos.z - this.target.z).normalize();
    const n = fly.landed ? fly.normal.clone().multiplyScalar(6.5) : V(0, 5, 0);
    this.from.copy(this.target).add(n).addScaledVector(back, Math.max(-2, Math.min(3.5, Math.hypot(this.pos.x - this.target.x, this.pos.z - this.target.z) - 4))); // 唔好舉到插入自己個肚 this.from.y = Math.max(1, Math.min(ROOM.y - .6, this.from.y));
    const a = this.shoulder(1); this.inReach(this.from); this.from.copy(a.clone().lerp(this.from, sweep(a, this.from, .3)));
    this.dir = this.target.clone().sub(this.from).normalize(); this.to.copy(this.target).addScaledVector(this.dir, 3);
  }
  swing(dt, fly, R) {
    const M = this.K, len = this.from.distanceTo(this.to), sp = len / M.swing * (1 + .5 * R); this.prev.copy(this.tip);
    const next = this.tip.clone().addScaledVector(this.dir, Math.min(sp * dt, len - this.s)); this.s += sp * dt;
    const f = sweep(this.prev, next, .12); if (f < 1) { next.copy(this.prev).lerp(next, f); this.stopped = true; }
    if (next.distanceTo(this.shoulder(1)) > FULL) { this.inReach(next); if (this.prev.distanceTo(this.target) + this.target.distanceTo(next) < this.prev.distanceTo(next) + .3 || this.s > this.from.distanceTo(this.target)) this.s = len; } // 手盡，去唔到更遠
    this.tip.copy(next); const seg = new T.Line3(this.prev.clone(), next.clone()), q = V();
    const gap = (p) => seg.closestPointToPoint(p, true, q).distanceTo(p);
    if (!this.hitFly && !fly.dead && !fly.safe && gap(fly.pos) < M.head + .1) { this.hitFly = true; this.hooks.killed('swat'); this.say('hit', true); }
    const away = V(this.dir.x, 0, this.dir.z); if (away.lengthSq() < .01) away.set(1, 0, 0); away.normalize();
    for (const it of items) if (!it.dead && !this.done.has(it) && gap(it.half[1] > 2 ? it.mesh.position.clone().setY(Math.max(it.mesh.position.y - it.half[1], Math.min(it.mesh.position.y + it.half[1], next.y))) : it.mesh.position) < M.head + it.r) {
      this.done.add(it); const k = sp / (1 + it.k.mass * .45); this.items.strike(it, this.dir.clone().multiplyScalar(k * .16).addScaledVector(away, k * .3).add(V((Math.random() - .5) * k * .15, k * .2, (Math.random() - .5) * k * .15)), sp * .5); this.hooks.shake(.35); sfx.smack(this.tip);
    }
    if (this.stopped || this.s >= len) {
      if (this.stopped) { // 拍落枱面：附近嘢會彈起
        sfx.smack(this.tip); this.hooks.shake(.5); this.hooks.puff(this.tip);
        for (const it of items) { if (it.dead || this.done.has(it)) continue; const d = it.mesh.position.distanceTo(this.tip), w = 1 - d / 5; if (w > 0) { const j = w * 17 * (1 + R * .7) / (1 + it.k.mass * .4); this.items.strike(it, V((it.mesh.position.x - this.tip.x) / (d + .1) * j * .7, j, (it.mesh.position.z - this.tip.z) / (d + .1) * j * .7), 0); } }
      }
      if (!this.hitFly && Math.random() < .5) this.say('miss'); this.state = 'recover'; this.rest = this.t = M.recover - M.rageRecover * R; this.ring.visible = false;
    }
  }
  turn(a, k) { let e = a - this.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); this.yaw += e * Math.min(1, k); }
  face(d, k) { this.turn(Math.atan2(-d.x, -d.z), k); }
  move(goal, speed, dt) {
    const p = this.pos, old = p.clone();
    if (goal && speed) {
      if ((this.repath -= dt) <= 0) { this.repath = this.state === 'chase' ? .4 : this.state === 'panic' ? 3 : 1.2; this.path = findPath(p.x, p.z, goal.x, goal.z); const e = this.path[this.path.length - 1]; if (!e || Math.hypot(e[0] - p.x, e[1] - p.z) < .6) this.arrive = true; }
      while (this.path.length && Math.hypot(this.path[0][0] - p.x, this.path[0][1] - p.z) < .45) this.path.shift(); if (!this.path.length) this.arrive = true;
      const n = this.path[0]; if (n) { const dx = n[0] - p.x, dz = n[1] - p.z, l = Math.hypot(dx, dz), s = Math.min(l, speed * dt), nx = p.x + dx / l * s, nz = p.z + dz / l * s; p.x = nx; p.z = nz; if (['home', 'search', 'crazy', 'come', 'leave'].includes(this.state)) this.face(V(dx, 0, dz), dt * 8); }
      for (const o of this.hooks.people()) if (o !== this && o.active) { const dx = p.x - o.pos.x, dz = p.z - o.pos.z, l = Math.hypot(dx, dz); if (l < 3.6 && l > .01) { const k = (3.6 - l) * .5, nx = p.x + dx / l * k, nz = p.z + dz / l * k; if (!blocked(nx, nz)) { p.x = nx; p.z = nz; } } }
    }
    const v = p.distanceTo(old) / Math.max(dt, 1e-4); this.vel = lerp(this.vel || 0, v, .2); this.walk += this.vel * dt * (this.F?.skirt ? 1.25 : .75); const beat = Math.floor(this.walk / Math.PI); if (beat !== this.beat) { this.beat = beat; if (this.vel > 1.5) sfx.step(this.voice, p, Math.min(1.3, .5 + this.vel / 14)); }
    this.body.velocity.set((p.x - old.x) / dt, 0, (p.z - old.z) / dt); this.body.position.set(old.x, this.sit > .5 && this.spot.hip ? -20 : 3.5 + this.rise, old.z); this.body.quaternion.setFromEuler(0, this.yaw, 0);
  }
  pose() {
    const FR = this.F?.fright && this.flail > .2 && !this.cine && ['panic', 'crazy', 'cower'].includes(this.state) ? FRIGHT[this.F.fright](this.clock * 13) : null; if (FR) this.lean = lerp(this.lean, FR.lean, .2);
    const g = this.g, R = this.rage / 100, sw = Math.sin(this.walk) * Math.min(1, (this.vel || 0) / 5); g.position.set(this.pos.x, this.base + this.jump + Math.abs(sw) * .25, this.pos.z); g.rotation.y = this.yaw;
    const foot = this.pos.clone().setY(.8), fw = V(0, 0, -4.5).applyAxisAngle(UP, this.yaw), room = 4.5 * Math.min(sweep(foot, foot.clone().add(fw), .1), sweep(foot, foot.clone().sub(fw), .1)); // 貼住傢俬就細步行
    const stride = Math.asin(Math.max(.05, Math.min(.6, (room - 1.4) / 6))) * (this.F?.skirt || 1), air = Math.min(1, this.jump); this.legs.forEach((l, i) => { const w = i ? -sw : sw; const st = this.spot.hip ? this.sit : 0; l.rotation.x = lerp(w * stride + air * .25, 1.22, st); l.knee.rotation.x = lerp(-Math.max(0, -w) * stride * 1.1 - air * .7, -1.2, st); if (this.drop) { const k = this.drop / 5.1, b = 1 - this.legs2; l.rotation.x = k * (1.5 + b * .9); l.rotation.y = (i ? -1 : 1) * k * .16; l.knee.rotation.x = -k * (.06 + b * 2); } else l.rotation.y = 0; });
    this.torso.rotation.x = -this.lean - this.hunch; this.skin.color.copy(this.tone).lerp(new T.Color(0xe8513a), R * .6);
    this.brows[0].rotation.z = -.12 - R * .5; this.brows[1].rotation.z = .12 + R * .5; const open = this.state === 'faint' ? .5 : this.gape ? this.gape : this.flail > .6 ? 1.2 + Math.sin(this.clock * 30) * .15 : this.sayT > .8 ? .5 + Math.abs(Math.sin(this.sayT * 14)) * .8 : .22; this.mouth.scale.y = this.lips.scale.y = open;
    let hx = this.hunch + this.lean * .7, hy = 0; const busy = !this.armed; if (busy && this.alert < 12) hx = this.hunch + this.spot.look + Math.sin(this.clock * .9) * .03; else if (this.eye) { const d = this.eye.clone().sub(V(this.pos.x, 14.7 + this.base, this.pos.z)), a = Math.atan2(-d.x, -d.z) - this.yaw; hy = Math.max(-.8, Math.min(.8, Math.atan2(Math.sin(a), Math.cos(a)))); hx = this.hunch + this.lean + Math.max(-.6, Math.min(.6, Math.atan2(d.y, Math.hypot(d.x, d.z)))); }
    if (this.cine) { const k = this.cine; if (k.look) [hx, hy] = k.look; else if (k.face) { const d = k.face.clone().sub(this.headAt()), a = Math.atan2(-d.x, -d.z) - this.yaw; hy = Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)))); hx = Math.max(-.6, Math.min(.6, Math.atan2(d.y, Math.hypot(d.x, d.z)))); } } else if (this.gape && this.F) this.gape = 0;
    if (this.nod) hx = -this.nod; if (this.flail > .5) hy += Math.sin(this.clock * 24) * .12; this.brows.forEach((b, i) => { b.position.y = .7 + this.flail * .28; if (this.flail > .3) b.rotation.z = (i ? -1 : 1) * .3; });
    this.head.rotation.set(lerp(this.head.rotation.x, hx, .15), lerp(this.head.rotation.y, hy, .15), this.state === 'windup' ? Math.sin(this.t * 50) * .04 : 0);
    const seg = (k, a, b) => { k.position.copy(a).add(b).multiplyScalar(.5); k.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); }, right = V(1, 0, 0).applyAxisAngle(UP, this.yaw);
    const perp = (v, u) => v.clone().addScaledVector(u, -v.dot(u)).normalize();
    // 兩節手臂 IK：由膊頭同手腕計手踭位，兩節長度永遠係 ARM
    const arm = (s, hand, L, h, j) => { const a = this.shoulder(s), v = hand.clone().sub(a), d = Math.min(ARM * 2 - .02, v.length()), u = v.normalize(); hand.copy(a).addScaledVector(u, d); const mid = a.clone().addScaledVector(u, d / 2), k = Math.sqrt(ARM * ARM - d * d / 4), out = right.clone().multiplyScalar(s); let e = null; for (const w of [out.clone().multiplyScalar(.7).add(V(0, -1, 0)), out, out.clone().multiplyScalar(.6).add(UP)]) { const c = mid.clone().addScaledVector(perp(w, u), k); e ??= c; if (sweep(mid, c, .4) === 1) { e = c; break; } } seg(L[0], e, a); seg(L[1], e, hand); j.position.copy(e); h.position.copy(hand); };
    const w = (x, y, z) => V(x, y + this.base + this.jump, z).applyAxisAngle(UP, this.yaw).add(this.pos), wrist = (h, L) => h.quaternion.copy(L[1].quaternion), M = this.K, c = this.clock, act = this.spot.act;
    this.stick.visible = false; this.swat.visible = this.state !== 'fetch' && !busy && !this.cine && !M.range && this.kind !== 'girl' && this.state !== 'faint' && !FR; for (const k in this.props) if (this.props[k]) this.props[k].visible = busy && k === act && this.sit > .5 && this.cine?.prop !== false; if (this.shoe) this.shoe.visible = this.state !== 'fetch' && !busy && !FR && this.state !== 'swing' && this.state !== 'home' && !(this.state === 'recover' && this.t > .4);
    if (this.F) { /* 新場景冇呢兩樣 */ } else if (this.kind === 'girl') pcSet(busy && act === 'pad' && this.sit > .9); if (this.kind === 'gran' && !this.F) { const on = busy && act === 'stir' && this.sit > .9; for (const f of kitchenFx.flames) { f.visible = on || f === kitchenFx.flames[0]; f.scale.y = .8 + Math.random() * .5; } for (const [i, q] of kitchenFx.steam.entries()) { const k = (c * .45 + i / 6) % 1; q.visible = on; q.position.set(12.9 + Math.sin(c + i * 2) * .5, 10 + k * 6, 34.8 + Math.cos(c * .8 + i) * .4); q.scale.setScalar(.6 + k * 1.7); q.material.opacity = .24 * (1 - k); } }
    let lh = V(-2.35, 7.2, -sw * 1.6 - .6 - this.lean * 3); const P = this.props;
    if (busy) { // 做緊自己嘢：兩隻手跟活動擺
      let r = [2.35, 7.2, sw * 1.6 - .6], l = [-2.35, 7.2, -sw * 1.6 - .6]; const j = Math.sin(c * 17) * .05;
      const A = this.F && ACTS[act]; if (A && this.sit > .4) { const h = A.hands(c, this); r = h.r; l = h.l; } if (this.cine) { r = this.cine.r || r; l = this.cine.l || l; } if (A?.place && P[act]?.visible) A.place(P[act], r, l, c, this);
      if (this.sit > .4 && !A) {
        if (act === 'lap') { r = [.75, 7.4, -2.9]; l = [-.75, 7.4, -2.9]; } else if (act === 'pad') { r = [.8, 9.2 + j, -3.3]; l = [-.8, 9.2 - j, -3.3]; P.pad.position.set(0, 9.35, -3.5); P.pad.rotation.set(.35, Math.sin(c * 2.3) * .12, Math.sin(c * 1.7) * .16); }
        else if (act === 'paper') { r = [2, 9.8, -3.2]; l = [-2, 9.8, -3.2]; P.paper.position.set(0, 10.6, -3.4); P.paper.rotation.set(.25, Math.PI, 0); } else if (act === 'pray') { const n = Math.sin(c * 1.4) * .25; r = [.22, 11.3 + n, -2.9]; l = [-.22, 11.3 + n, -2.9]; }
        else if (act === 'stir') { const a = c * 4; r = [.9 + Math.cos(a) * .6, 11.6, -3.3 + Math.sin(a) * .5]; l = [-1.6, 9.6, -2.6]; P.stir.position.set(r[0] - .15, r[1] - .9, r[2] - .45); P.stir.rotation.set(-.35, 0, Math.cos(a) * .15); } else if (act === 'brush') { const b = Math.sin(c * 15) * .22; r = [.85 + b, 13.3, -2.6]; P.brush.position.set(.2 + b, 13.75, -1.95); }
      }
      arm(1, w(...r), this.arm, this.hands[0], this.elbows[0]); arm(-1, w(...l), this.larm, this.hands[1], this.elbows[1]); wrist(this.hands[0], this.arm); wrist(this.hands[1], this.larm);
    } else if (FR) {
      this.fr ??= [V(...FR.r), V(...FR.l)]; this.fr[0].lerp(V(...FR.r), .3); this.fr[1].lerp(V(...FR.l), .3); arm(1, w(...this.fr[0].toArray()), this.arm, this.hands[0], this.elbows[0]); arm(-1, w(...this.fr[1].toArray()), this.larm, this.hands[1], this.elbows[1]); wrist(this.hands[0], this.arm); wrist(this.hands[1], this.larm);
    } else {
      if (M.range && this.state !== 'fetch') { // 掟嘢：手向後拉，再向前揮
        const k = this.state === 'windup' ? 1 - Math.max(0, this.t) / this.dur : 0, h = this.state === 'windup' ? [2.3, 12.5 + k * 3.5, -1 + k * 3.6] : this.state === 'swing' ? [1.2, 12.6, -5.4] : this.state === 'recover' && this.t > this.rest * .6 ? [.8, 9.6, -4] : this.state === 'home' ? [2.35, 7.2, sw * 1.6 - .6] : [2.4, 11.2, -2.6];
        this.handR ??= V(...h); this.handR.lerp(V(...h), this.state === 'swing' ? .6 : .25); arm(1, w(...this.handR.toArray()), this.arm, this.hands[0], this.elbows[0]); wrist(this.hands[0], this.arm); this.shoe.position.copy(this.hands[0].position); this.shoe.quaternion.copy(this.hands[0].quaternion);
      } else {
        // 手腕位：手臂、拍柄、膊頭到拍面組成三角形
        const a = this.shoulder(1), v = this.tip.clone().sub(a), D = Math.max(.8, v.length()), u = v.clone().normalize(), e = Math.max(Math.abs(D - STICK) + .02, Math.min(ARM * 2 - .02, Math.max(D * .58, 2.2))), ca = Math.max(-1, Math.min(1, (D * D + e * e - STICK * STICK) / (2 * D * e))), sa = Math.sqrt(1 - ca * ca);
        const calm = this.state === 'home' || this.state === 'search' || this.state === 'look' || this.state === 'chase', dirs = calm ? [V(0, -1, 0), right, UP] : [this.bend, UP.clone().addScaledVector(right, .5), right, V(0, -1, 0)]; let hand = null, pick = null;
        for (const w0 of dirs) { const p = perp(w0, u), q = a.clone().addScaledVector(u, e * ca).addScaledVector(p, e * sa); if (!hand) { hand = q; pick = p; } if (sweep(a, q, .3) === 1 && sweep(q, this.tip, .03) > .95) { hand = q; pick = p; break; } }
        this.bend.lerp(pick, .4); if (this.bend.lengthSq() < .05) this.bend.copy(pick); hand = a.clone().addScaledVector(u, e * ca).addScaledVector(perp(this.bend, u), e * sa);
        arm(1, hand, this.arm, this.hands[0], this.elbows[0]); seg(this.stick, hand, this.tip); this.hands[0].quaternion.copy(this.stick.quaternion);
        this.swat.position.copy(this.tip); const n = this.dir && !calm ? this.dir : V(0, 0, -1).applyAxisAngle(UP, this.yaw); const face = this.stopped && this.state === 'recover' ? [V(0, -1, 0), V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, 1, 0)].find((q) => sweep(this.tip, this.tip.clone().addScaledVector(q, .4), .02) < 1) : null; // 拍中平面就貼平
        const ax = this.tip.clone().sub(hand).normalize(), nn = perp((face || n).clone().negate(), ax); this.swat.position.copy(hand).addScaledVector(ax, STICK - 2.1); this.swat.quaternion.setFromRotationMatrix(BASIS.makeBasis(V().crossVectors(nn, ax.clone().negate()), nn, ax.clone().negate())); // 手執住鞋踭，鞋底向住目標
      }
      if (this.flail > .2 && this.state !== 'windup' && this.state !== 'swing') { const c = this.clock * 13; lh.lerp(V(-3 + Math.sin(c + 1) * 1.2, 15.5 + Math.cos(c * 1.2) * 1.4, -1.4 + Math.cos(c) * 1.4), Math.min(1, this.flail)); } if (this.state === 'faint') lh.set(-4.6, 13, 0).applyAxisAngle(V(1, 0, 0), -this.lean);
      const hip = w(0, 7.4, 0); lh = w(lh.x, lh.y, lh.z); lh.copy(hip.clone().lerp(lh, sweep(hip, lh, .6))); arm(-1, lh, this.larm, this.hands[1], this.elbows[1]); wrist(this.hands[1], this.larm);
    }
    const wr = this.hands[1].position; this.ringBand.position.copy(this.larm[1].position).lerp(wr, .72); this.ringBand.quaternion.copy(this.larm[1].quaternion).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2));
  }
}
