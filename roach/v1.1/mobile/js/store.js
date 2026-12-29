// 瀏覽器入面存嘅設定同紀錄：讀返嚟先驗格式，唔啱就用預設，咁樣壞咗嘅資料唔會令遊戲開唔到
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, bool = (v) => typeof v === 'boolean', words = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string');
const OPT = { sens: (v) => num(v, .1, 5), vol: (v) => num(v, 0, 1), inv: bool, mute: bool, low: bool, norot: bool, follow: bool, speech: bool, diff: (v) => typeof v === 'string', tier: (v) => [0, 1, 2].includes(v) };
const good = (k, v) => k === 'opt' ? !!v && typeof v === 'object' && !Array.isArray(v) : k === 'seen' || k === 'bag' || k === 'jobs' ? words(v) : k === 'map' ? typeof v === 'string' : num(v, 0, 1e12);
export const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('roach-' + k)); if (!good(k, v)) return d; return k === 'opt' ? { ...d, ...Object.fromEntries(Object.entries(v).filter(([n, x]) => OPT[n]?.(x))) } : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('roach-' + k, JSON.stringify(v)); } catch { /* 存唔到都照玩 */ } }
};
