// 每局三個任務：一易、一中、一難，唔會同上一局一樣。進度全部由 G.st 讀
import { DEF } from './scene.js';
import { store } from './store.js';
const J = (id, lv, text, need, get, ok = true) => ({ id, lv, text, need, get, ok });
export const newStats = () => ({ who: new Set(), broke: 0, sham: 0, nick: 0, eggs: 0, brood: 0, baby: 0, combo: 0, slip: 0, domino: 0, fly: 0, calm: 0, crawl: 0, hitAt: 0, ids: [] });
// G：而家嗰局；par：呢張圖做到幾多錢先算好
export const pool = (par) => [
  J('who', 0, '嚇親三個唔同嘅人', 3, (G) => G.st.who.size), J('sham', 0, '裝死嚇親一個人', 1, (G) => G.st.sham), J('broke', 0, '整爛六件嘢', 6, (G) => G.st.broke), J('star1', 0, '做一個 ★ 場面', 1, (G) => G.st.ids.filter((k) => k !== 'final').length, !!DEF),
  J('calm', 1, '連續七十秒唔俾人打中', 70, (G) => Math.min(70, G.st.calm | 0)), J('fly', 1, '飛暈兩個人', 2, (G) => G.st.fly), J('crawl', 1, `未識飛之前整爛 ${(par * .12 / 100 | 0) * 100} 蚊`, (par * .12 / 100 | 0) * 100, (G) => G.st.crawl), J('nick', 1, '忍到最後一刻先詐屍', 1, (G) => G.st.nick), J('combo', 1, '一次連環破壞五件', 5, (G) => G.st.combo), J('egg', 1, '生一次蛋', 1, (G) => G.st.eggs),
  J('brood', 2, '細曱甴整爛十件嘢', 10, (G) => G.st.brood), J('final', 2, '做完重頭戲', 1, (G) => G.st.ids.includes('final') ? 1 : 0, !!DEF), J('slip', 2, '升到四隻拖鞋再甩身', 1, (G) => G.st.slip), J('downs', 2, '一局嚇暈五次', 5, (G) => G.downs), J('sham3', 2, '裝死呃到三個人', 3, (G) => G.st.sham), J('money', 2, `總值過 ${(par / 1000 | 0) * 1000} 蚊`, (par / 1000 | 0) * 1000, (G) => G.score)
].filter((j) => j.ok);
export function deal(par) {
  const last = store.get('jobs', []), all = pool(par), out = []; for (const lv of [0, 1, 2]) { let L = all.filter((j) => j.lv === lv && !last.includes(j.id) && !(out.some((o) => o.id === 'sham') && ['nick', 'sham3'].includes(j.id)) && !(out.some((o) => o.id === 'nick') && j.id === 'sham3')); if (!L.length) L = all.filter((j) => j.lv === lv); const j = L[Math.random() * L.length | 0]; out.push({ ...j, done: false, pay: Math.max(100, Math.round(par * [.04, .07, .12][lv] / 100) * 100) }); }
  store.set('jobs', out.map((j) => j.id)); return out;
}
// 評級：同一張圖先比得，茶餐廳同婚宴啲嘢唔同價
export const grade = (score, par) => { const k = score / par; return k >= 1 ? 'A' : k >= .6 ? 'B' : k >= .35 ? 'C' : k >= .15 ? 'D' : 'E'; };
