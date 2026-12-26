// 揀地圖。UAT 用 'pick'（主頁自選）；正式推出改做 'draw'（第一局屋企，之後抽籤，玩過先解鎖自選）
import cafe from './scenes/cafe.js';
import office from './scenes/office.js';
import banquet from './scenes/banquet.js';
const Q = new URLSearchParams(location.search), get = (k, d) => { try { return JSON.parse(localStorage.getItem('roach-' + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem('roach-' + k, JSON.stringify(v)); } catch { /* 存唔到都照玩 */ } };
export const MAPMODE = Q.get('map') || 'pick';
export const MAPS = [{ id: 'home', name: '公屋', sub: '夜晚' }, { id: 'cafe', name: '茶餐廳', sub: '午市' }, { id: 'office', name: '中環寫字樓', sub: '夜晚 OT' }, { id: 'banquet', name: '酒樓婚宴', sub: '七點，未開席' }];
const DEFS = { cafe, office, banquet }, ok = (s) => MAPS.some((m) => m.id === s);
export const SCENE = ok(Q.get('s')) ? Q.get('s') : MAPMODE === 'draw' ? drawn() : ok(get('map')) ? get('map') : 'home';
export const DEF = DEFS[SCENE] || null; // null = 原本屋企
function drawn() { return ok(get('map')) && get('seen', []).length ? get('map') : 'home'; }
export const seen = () => get('seen', []);
export const played = () => { const s = seen(); if (!s.includes(SCENE)) set('seen', [...s, SCENE]); };
// 抽籤：三張輪晒先會重複，亦唔會連續兩次一樣
export function draw() { let bag = get('bag', []).filter((k) => ok(k) && k !== SCENE); if (!bag.length) bag = MAPS.map((m) => m.id).filter((k) => k !== SCENE).sort(() => Math.random() - .5); const k = bag.shift(); set('bag', bag); return k; }
export function goMap(id) { set('map', id); const u = new URL(location); u.searchParams.delete('bench'); u.searchParams.set('s', id); location.replace(u); }
