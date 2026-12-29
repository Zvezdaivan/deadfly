// 手機操作：左手拇指搖桿飛行，右手拉畫面轉向，右下角四個掣
import { TOUCH } from './kit.js';
export const stick = { x: 0, y: 0, up: 0, look: 0 }; // x 右、y 前、up 升降，全部 -1 至 1；look = 幾多隻手指拖緊轉向
let on = TOUCH; export const isTouch = () => on;
const $ = (i) => document.getElementById(i), R = 54;
export function setupTouch({ stars, playing, look, dash, sham, egg, land, pause, mute, used }) {
  const pad = $('touch'), base = $('base'), knob = $('knob'), ids = new Map(); let joy = null;
  const enable = () => { on = true; document.body.classList.add('touch'); }; if (on) enable();
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !on) enable(); }, true); // 有觸控屏嘅手提電腦
  const reset = () => { ids.clear(); stick.look = 0; joy = null; stick.x = stick.y = stick.up = 0; base.classList.remove('on'); knob.style.transform = ''; for (const b of pad.querySelectorAll('button')) b.classList.remove('hit'); };
  const move = (e) => {
    const p = ids.get(e.pointerId); if (!p) return; if (e.cancelable) e.preventDefault(); if (Math.abs(e.clientX - p.x0) + Math.abs(e.clientY - p.y0) > 12) used(joy === e.pointerId ? 'l' : 'r');
    if (joy === e.pointerId) {
      let dx = e.clientX - p.x0, dy = e.clientY - p.y0; const l = Math.hypot(dx, dy), k = l > R ? R / l : 1; dx *= k; dy *= k; knob.style.transform = `translate(${dx}px,${dy}px)`;
      const m = Math.min(1, l / R), v = m < .14 ? 0 : (m - .14) / .86; stick.x = l ? dx / Math.min(l, R) * v : 0; stick.y = l ? -dy / Math.min(l, R) * v : 0; // 中間留少少死位
    } else look(e.clientX - p.x, e.clientY - p.y); // 撳住掣都可以順手轉向
    p.x = e.clientX; p.y = e.clientY;
  };
  pad.addEventListener('pointerdown', (e) => {
    if (!playing()) return; if (e.cancelable) e.preventDefault(); const q = $('stars').getBoundingClientRect(); if (q.width && e.clientX > q.left - 10 && e.clientX < q.right + 12 && e.clientY > q.top - 8 && e.clientY < q.bottom + 12 && !e.target.closest('button')) return void stars(); const b = e.target.closest('button'), id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* 冇都得 */ }
    ids.set(id, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b });
    if (!b && !(joy === null && e.clientX < innerWidth * .45)) stick.look++;
    if (b) { b.classList.add('hit'); if (b.id === 'bdash') dash(); else if (b.id === 'bland') land(); else if (b.id === 'bsham') sham(); else if (b.id === 'begg') egg(); else if (b.id === 'bup') stick.up = 1; else if (b.id === 'bdown') stick.up = -1; else if (b.id === 'bmute') mute(); else if (b.id === 'brot') used('rot'); else if (b.id === 'bpause') { reset(); pause(); } }
    else if (joy === null && e.clientX < innerWidth * .45) { joy = id; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; knob.style.transform = ''; base.classList.add('on'); }
  });
  pad.addEventListener('pointermove', move);
  const end = (e) => { const p = ids.get(e.pointerId); if (!p) return; ids.delete(e.pointerId); if (!p.b && joy !== e.pointerId) stick.look = Math.max(0, stick.look - 1); if (p.b) { p.b.classList.remove('hit'); if (p.b.id === 'bup' || p.b.id === 'bdown') stick.up = 0; } if (joy === e.pointerId) { joy = null; stick.x = stick.y = 0; base.classList.remove('on'); knob.style.transform = ''; } };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, end);
  for (const t of ['touchstart', 'touchmove']) pad.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // 唔俾瀏覽器捲頁、放大
  for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, (e) => { if (on && playing()) e.preventDefault(); });
  return reset;
}
