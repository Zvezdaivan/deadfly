// 載入素材：斷線、慢網自動再試，最多四次；真係唔得先報錯，講明邊個檔
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
export async function again(url, load) { let last; for (let i = 0; i < 4; i++) { try { return await load(i ? `${url}${url.includes('?') ? '&' : '?'}r=${i}` : url); } catch (e) { last = e; await nap(400 * 2 ** i); } } throw new Error(`載入唔到 ${url.split('/').slice(-2).join('/')}（${last?.message || last?.type || last}）`); }
export const get = (url) => again(String(url), async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r; });
export const buffer = (url) => again(String(url), async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
export const blob = (url) => again(String(url), async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.blob(); });
