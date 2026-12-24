// 電視節目：全部用 canvas 即場畫，會因應間屋發生嘅事轉台、插播新聞
import * as T from '../vendor/three.module.js';
import { canvasTex } from './kit.js';
const W = 576, H = 320, UI = '"PingFang HK","Microsoft JhengHei","Noto Sans HK","Noto Sans CJK HK",sans-serif';
let g; const tex = canvasTex(W, H, (c) => { g = c; });
export const tvMat = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
let ch = 0, t = 0, clock = 0, noise = .6, hurt = 0, flash = '', flashT = 0, cracks = [];
const box = (c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const dot = (c, x, y, a, b = a, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, rot, 0, 7); g.fill(); };
const text = (s, x, y, size, c = '#fff', align = 'left', edge) => { g.font = `700 ${size}px ${UI}`; g.textAlign = align; if (edge) { g.strokeStyle = edge; g.lineWidth = size / 5; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); };
const fly = (x, y, s, k) => { g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = .75; for (const d of [-1, 1]) dot('#fff', d * 13, -8 + Math.sin(k * 40) * 4, 13, 6, d * -.5); g.globalAlpha = 1; dot('#27423d', 0, 4, 9, 14); dot('#d8321f', -6, -10, 6); dot('#d8321f', 6, -10, 6); g.restore(); };
const face = (x, y, r, hair, talk, long) => { if (long) box(hair, x - r * 1.12, y - r * .5, r * 2.24, r * 2.1, r * .6); dot(hair, x, y - r * .22, r * 1.12, r * 1.08); dot('#f3c9a2', x, y + r * .1, r * .88, r * .98); box(hair, x - r * .8, y - r * .85, r * 1.6, r * .42, r * .2); const blink = t % 3.1 < .12; for (const d of [-1, 1]) dot('#221a16', x + d * r * .34, y, r * .1, blink ? 1 : r * .14); dot('#a5342b', x, y + r * .55, r * .22, talk ? r * (.06 + Math.abs(Math.sin(t * 11)) * .15) : r * .04); };
const SHOWS = [
  function news() {
    const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, '#12386f'); s.addColorStop(1, '#2f7ac0'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#ffffff22'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(150, 130, 30 + i * 26 + t * 20 % 26, 0, 7); g.stroke(); }
    box('#fff', 36, 34, 218, 150, 6); box('#a7d0dc', 42, 40, 206, 138); g.save(); g.beginPath(); g.rect(42, 40, 206, 138); g.clip(); for (let i = 0; i < 4; i++) { box(['#e9a07c', '#f0d9a4', '#9cc4c0', '#e6b8b0'][i], 48 + i * 50, 80 + i % 2 * 18, 42, 98); for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) box('#4d6c78', 53 + i * 50 + x * 12, 104 + y * 14, 8, 8); }
    g.restore(); fly(145 + Math.sin(t * 1.7) * 70, 86 + Math.sin(t * 3.1) * 30, 1.5, t); box('#1f2430', 340, 196, 150, 90, 30); box('#fff', 398, 196, 34, 40); box('#b3241b', 409, 200, 12, 46); face(415, 142, 50, '#1d1714', true);
    box('#c7281f', 0, 246, W, 74); box('#ffd84a', 0, 246, 92, 74); text('突發', 46, 294, 32, '#8d1710', 'center'); g.save(); g.beginPath(); g.rect(96, 246, W, 74); g.clip(); const m = flash || '屋邨出現惡烏蠅，專家籲市民收好花樽　　居民：佢識得衝刺！　　'; g.font = `700 32px ${UI}`; const w = g.measureText(m).width; text(m + m, 110 - (t * 110) % w, 294, 32); g.restore();
  },
  function cook() {
    box('#f3e3b8', 0, 0, W, H); for (let x = 0; x < W; x += 48) for (let y = 0; y < 190; y += 48) box((x + y) / 48 % 2 ? '#fff7de' : '#e8d29a', x + 2, y + 2, 44, 44, 4);
    box('#8b98a0', 0, 226, W, 94); for (let i = 0; i < 9; i++) { const h = 34 + Math.sin(t * 13 + i * 2) * 16; g.fillStyle = i % 2 ? '#ff8a1f' : '#ffd23f'; g.beginPath(); g.moveTo(150 + i * 20, 246); g.quadraticCurveTo(156 + i * 20, 246 - h * 1.5, 162 + i * 20, 246 - h); g.quadraticCurveTo(172 + i * 20, 232, 174 + i * 20, 246); g.fill(); }
    const s = Math.sin(t * 5), wy = 190 + s * 9; for (let i = 0; i < 9; i++) { const k = (t * 1.5 + i * .11) % 1; dot(['#d8412f', '#4f9b3f', '#ffcf3a', '#b9682f'][i % 4], 180 + i * 16 + Math.sin(i) * 12, wy - Math.sin(k * Math.PI) * (70 + i % 3 * 26), 9, 6, k * 9); }
    g.fillStyle = '#25282c'; g.beginPath(); g.ellipse(242, wy, 96, 46, 0, 0, Math.PI); g.fill(); dot('#3b4046', 242, wy, 96, 14); g.save(); g.translate(334, wy); g.rotate(-.2); box('#7a4b2a', 0, -8, 90, 16, 8); g.restore();
    box('#fff', 394, 176, 120, 90, 28); face(454, 122, 44, '#2a211c', true); box('#fff', 414, 44, 80, 42, 16); dot('#fff', 430, 46, 22); dot('#fff', 456, 38, 25); dot('#fff', 480, 46, 22);
    text('阿嬸教你炒牛河', 26, 50, 34, '#b3241b', 'left', '#fff'); text(['大火！', '兜勻佢！', '落豉油！'][t / 1.6 % 3 | 0], 242, 300, 34, '#fff', 'center', '#b3241b');
  },
  function drama() {
    const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#3a2036'); s.addColorStop(1, '#8a4a3a'); g.fillStyle = s; g.fillRect(0, 0, W, H); box('#1a1f38', 208, 26, 160, 120, 4); for (let i = 0; i < 24; i++) box(i % 5 ? '#ffd98a' : '#5a6a90', 218 + i % 8 * 18, 66 + (i / 8 | 0) * 24, 9, 12);
    if (t % 4.8 > 4.4) { g.fillStyle = '#ffffffaa'; g.fillRect(208, 26, 160, 120); } const n = t / 2.4 % 4 | 0, z = 1 + (t / 2.4 % 1) * .16; g.save(); g.translate(W / 2, 170); g.scale(z, z); g.translate(-W / 2, -170);
    box('#23283a', 82, 206, 150, 130, 34); face(157, 150, 54, '#1b1614', !(n % 2)); box('#a3305a', 344, 206, 150, 130, 34); face(419, 152, 52, '#3b2118', !!(n % 2), true); if (n === 3) dot('#9fdcff', 440, 176 + t * 40 % 40, 5, 8); g.restore();
    box('#000000aa', 0, 262, W, 58); text(['你講大話！', '我冇呀！隻花樽唔係我打爛㗎！', '咁邊個打爛？', '係……係隻烏蠅！'][n], W / 2, 301, 29, '#ffe47a', 'center');
  },
  function cartoon() {
    box('#8fd6ef', 0, 0, W, H); box('#7cc26a', 0, 236, W, 84); for (let i = 0; i < 3; i++) { const x = (i * 230 - t * 26) % 700 + (i ? 0 : 60); dot('#fff', x, 60 + i * 18, 40, 20); dot('#fff', x + 30, 52 + i * 18, 30, 20); }
    const c = t % 2.4, x = 300 + Math.sin(t * 1.3) * 130, y = 160 + Math.sin(t * 2.6) * 44, hit = c > 1.8; fly(x + (hit ? 90 : 0), y - (hit ? 20 : 0), 2.6, t); g.save(); g.translate(x - 100, 300); g.rotate(hit ? .62 : -.35 + Math.sin(t * 9) * .05); box('#fff', -7, -140, 14, 160, 6); box('#ec3f7c', -46, -224, 92, 92, 12); g.fillStyle = '#8fd6ef'; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) g.fillRect(-36 + a * 20, -214 + b * 20, 12, 12); g.restore();
    if (hit) { g.save(); g.translate(x - 4, y + 14); g.fillStyle = '#ffd23f'; g.beginPath(); for (let i = 0; i < 20; i++) g.lineTo(Math.cos(i * .314) * (i % 2 ? 40 : 76), Math.sin(i * .314) * (i % 2 ? 40 : 76)); g.fill(); text('啪！', 0, 14, 40, '#b3241b', 'center'); g.restore(); } text('烏蠅仔歷險記', 22, 46, 32, '#fff', 'left', '#1c5c7a');
  },
  function advert() {
    const a = t * .5; for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffd23f' : '#ff8a1f'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 420, a + i * .3927, a + (i + 1) * .3927); g.fill(); }
    g.save(); g.translate(150, 170); g.rotate(Math.sin(t * 4) * .25); box('#fff', -8, 10, 16, 130, 8); box('#1f6fc0', -62, -110, 124, 124, 16); g.fillStyle = '#ffd23f'; for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) g.fillRect(-50 + x * 21, -98 + y * 21, 14, 14); g.restore();
    text('超級烏蠅拍', 395, 92, 44, '#b3241b', 'center', '#fff'); const s = 1 + Math.sin(t * 7) * .07; g.save(); g.translate(395, 180); g.scale(s, s); text('$99', 0, 26, 92, '#fff', 'center', '#b3241b'); g.restore(); text('打唔中，唔包賠花樽', 395, 278, 27, '#5a1a10', 'center', '#fff');
  }
];
const CH = ['8', '18', '28', '38', '88'];
export function tvReset() { ch = Math.random() * SHOWS.length | 0; t = clock = hurt = flashT = 0; flash = ''; noise = .6; cracks = []; }
export function tvNext(n) { ch = n ?? (ch + 1) % SHOWS.length; t = 0; noise = .5; }
export function tvNews(s) { flash = s; flashT = 9; if (ch) tvNext(0); }
export function tvHurt() { hurt++; noise = 1.3; const x = 90 + Math.random() * 400, y = 60 + Math.random() * 200; for (let i = 0; i < 9; i++) { const a = i * .7 + Math.random() * .4, l = []; for (let r = 0; r < 200 + Math.random() * 180; r += 40) l.push([x + Math.cos(a + (Math.random() - .5) * .3) * r, y + Math.sin(a + (Math.random() - .5) * .3) * r]); cracks.push(l); } }
export const tvState = () => ({ ch, t, hurt, noise });
export function tvTick(dt, draw = true) { // 唔喺畫面都照行，等隔籬房聽到嘅節目啱返
  t += dt; clock += dt; noise -= dt; if (flashT > 0 && (flashT -= dt) <= 0) flash = ''; if (t > 11 && flashT <= 0) tvNext(); if (hurt && Math.random() < dt * hurt * .7) noise = .18;
  if (!draw || clock < 1 / 15) return; clock = 0; g.save(); g.clearRect(0, 0, W, H);
  if (noise > 0) { for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 12) { const v = Math.random() * 230 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 12, 8); } text('頻道 ' + CH[ch], W - 24, 50, 34, '#7dff8a', 'right', '#000'); }
  else SHOWS[ch]();
  g.restore(); g.strokeStyle = '#e8f4ff'; g.lineWidth = 2.5; for (const l of cracks) { g.beginPath(); for (const p of l) g.lineTo(...p); g.stroke(); } tex.needsUpdate = true;
}

// 阿爸部電腦：自己作嘅打機畫面
let pg, pt = 0, pclock = 0, playing = false; const ptex = canvasTex(640, 360, (c) => { pg = c; }); export const pcMat = new T.MeshBasicMaterial({ map: ptex, toneMapped: false });
export const pcState = () => playing;
export function pcSet(on) { playing = on; }
export function pcTick(dt) {
  pt += dt; pclock += dt; if (pclock < 1 / 20) return; pclock = 0; const k = g; g = pg; g.save(); g.clearRect(0, 0, 640, 360);
  if (!playing) { const s = g.createLinearGradient(0, 0, 640, 360); s.addColorStop(0, '#123a5c'); s.addColorStop(1, '#3a8a86'); g.fillStyle = s; g.fillRect(0, 0, 640, 360); const x = 110 + Math.abs((pt * 60) % 840 - 420), y = 80 + Math.abs((pt * 43) % 400 - 200); text('休息中……', x, y, 42, '#fff', 'center'); for (let i = 0; i < 5; i++) box(['#e2725b', '#f0c23c', '#6fc3cf', '#9cc46a', '#d98fb8'][i], 20, 20 + i * 56, 38, 38, 8); }
  else {
    const s = g.createLinearGradient(0, 0, 0, 360); s.addColorStop(0, '#150f38'); s.addColorStop(1, '#5a2a78'); g.fillStyle = s; g.fillRect(0, 0, 640, 360); for (let i = 0; i < 60; i++) box('#ffffffaa', 640 - (pt * (60 + i % 3 * 70) + i * 97) % 660, (i * 53) % 330, 3 + i % 3, 2);
    for (let i = 0; i < 9; i++) { const h = 40 + (i * 37) % 70; box('#2b1750', 700 - (pt * 90 + i * 90) % 810, 360 - h, 80, h, 4); }
    const y = 180 + Math.sin(pt * 2.1) * 86; g.fillStyle = '#ffd45e'; g.beginPath(); g.moveTo(150, y); g.lineTo(76, y - 28); g.lineTo(94, y); g.lineTo(76, y + 28); g.fill(); dot('#ff7a2a', 74, y, 12 + Math.sin(pt * 40) * 7, 7); for (let i = 0; i < 6; i++) box('#7dfff0', 150 + (pt * 620 + i * 84) % 500, 180 + Math.sin((pt - i * .1) * 2.1) * 86 - 2, 28, 5, 2);
    for (let i = 0; i < 4; i++) { const x = 680 - (pt * 130 + i * 175) % 720, ey = 90 + i * 62 + Math.sin(pt * 3 + i) * 24, hit = (pt + i * .7) % 2.3 > 2; if (hit) { for (let q = 0; q < 8; q++) dot(q % 2 ? '#ffd23f' : '#ff6a2a', x + Math.cos(q * .785) * 26, ey + Math.sin(q * .785) * 26, 11); } else { fly(x, ey, 1.5, pt); } }
    text('分數 ' + String(Math.floor(pt * 137) % 99999).padStart(5, '0'), 18, 36, 26); for (let i = 0; i < 3; i++) dot('#ff4f5e', 560 + i * 28, 28, 10);
  }
  g.restore(); g = k; ptex.needsUpdate = true;
}
