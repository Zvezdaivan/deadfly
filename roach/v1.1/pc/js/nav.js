// 房間資料同尋路。格仔 0.5（5 厘米），角色半徑 RAD
import { DEF } from './scene.js';
export const RAD = 1.7;
export const ROOMS = DEF ? DEF.rooms : [
  { id: 'living', name: '客飯廳', x0: -23, x1: 33, z0: -18, z1: 18 },
  { id: 'kids', name: '仔女房', x0: -47, x1: -24.4, z0: -18, z1: 8.6 },
  { id: 'kitchen', name: '廚房', x0: .4, x1: 23, z0: 19.4, z1: 37 },
  { id: 'bath', name: '廁所', x0: -47, x1: -24.4, z0: 19.4, z1: 36.4 },
  { id: 'master', name: '主人房', x0: -73, x1: -48.4, z0: -18, z1: 18 },
  { id: 'hall', name: '走廊', x0: -47, x1: -24.4, z0: 10, z1: 18 }
];
export const DOORS = DEF ? DEF.doors : [ // a、b：門兩邊係邊間房（a 喺座標細嗰邊）；alongX = 牆沿住 x 行
  { a: 5, b: 0, x0: -24.4, x1: -23, z0: 11.3, z1: 16.8 }, { a: 0, b: 2, x0: 1.5, x1: 7, z0: 18, z1: 19.4, alongX: true }, { a: 1, b: 5, x0: -33, x1: -27.5, z0: 8.6, z1: 10, alongX: true },
  { a: 5, b: 3, x0: -30.2, x1: -24.7, z0: 18, z1: 19.4, alongX: true }, { a: 4, b: 5, x0: -48.4, x1: -47, z0: 11.3, z1: 16.8 }
];
const inside = (r, x, z, m = 0) => x >= r.x0 + m && x <= r.x1 - m && z >= r.z0 + m && z <= r.z1 - m;
export function roomOf(x, z) { for (let i = 0; i < ROOMS.length; i++) if (inside(ROOMS[i], x, z)) return i; for (const d of DOORS) if (inside(d, x, z)) return (d.alongX ? z < (d.z0 + d.z1) / 2 : x < (d.x0 + d.x1) / 2) ? d.a : d.b; return -1; }
const [X0, Z0, S, W, H] = DEF ? DEF.grid : [-75, -20, .5, 220, 116]; let grid = null, zone = null, main = 0;
const ix = (x) => Math.round((x - X0) / S), iz = (z) => Math.round((z - Z0) / S);
export function buildGrid(rects) {
  grid = new Uint8Array(W * H).fill(1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + i * S, z = Z0 + j * S; if (roomOf(x, z) >= 0 && !rects.some(([a, b, c, d]) => { const dx = Math.max(a - x, 0, x - c), dz = Math.max(b - z, 0, z - d); return dx * dx + dz * dz < RAD * RAD; })) grid[j * W + i] = 0; }
  // 分開邊啲格行得通：main = 最大嗰片
  zone = new Int16Array(W * H); let n = 0, big = 0; main = 0; for (let c = 0; c < W * H; c++) { if (grid[c] || zone[c]) continue; const q = [c]; zone[c] = ++n; let k = 0; while (q.length) { const a = q.pop(), x = a % W; k++; for (const [b, ok] of [[a - 1, x > 0], [a + 1, x < W - 1], [a - W, a >= W], [a + W, a < W * (H - 1)]]) if (ok && !grid[b] && !zone[b]) { zone[b] = n; q.push(b); } } if (k > big) { big = k; main = n; } }
}
export const blocked = (x, z) => { const i = ix(x), j = iz(z); return i < 0 || j < 0 || i >= W || j >= H || grid[j * W + i] === 1; };
export function nearest(x, z, max = 24, only = 0) { // 最近行得到嘅位（同一間房優先）
  const a = ix(x), b = iz(z), r0 = roomOf(x, z); let best = -1, bd = 1e9;
  for (let r = 0; r <= max; r++) { for (let j = b - r; j <= b + r; j++) for (let i = a - r; i <= a + r; i++) { if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r || i < 0 || j < 0 || i >= W || j >= H || grid[j * W + i] || only && zone[j * W + i] !== only) continue; const d = Math.hypot(i - a, j - b) + (r0 >= 0 && roomOf(X0 + i * S, Z0 + j * S) !== r0 ? 30 : 0); if (d < bd) { bd = d; best = j * W + i; } } if (best >= 0 && bd <= r) break; }
  return best;
}
const clearLine = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .25); for (let k = 0; k <= n; k++) if (blocked(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)) return false; return true; };
const g = new Float64Array(W * H), shut = new Uint8Array(W * H), from = new Int32Array(W * H);
export function findPath(x0, z0, x1, z1) { // A*，再拉直
  let s = nearest(x0, z0), e = nearest(x1, z1); if (s < 0 || e < 0) return []; let out0 = null; if (zone[s] !== zone[e]) { if (zone[s] !== main) { s = nearest(x0, z0, 24, main); if (s < 0) return []; out0 = [X0 + (s % W) * S, Z0 + (s / W | 0) * S]; } if (zone[e] !== main) e = nearest(x1, z1, 24, main); if (e < 0) return []; } g.fill(1e9); from.fill(-1); shut.fill(0); g[s] = 0;
  const ex = e % W, ez = e / W | 0, h = (c) => Math.hypot(c % W - ex, (c / W | 0) - ez), heap = [[h(s), s]];
  const push = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= n[0]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  while (heap.length) {
    const c = pop()[1]; if (c === e) break; if (shut[c]) continue; shut[c] = 1; /* 每格只計一次 */ const x = c % W, z = c / W | 0;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dz) continue; const i = x + dx, j = z + dz; if (i < 0 || j < 0 || i >= W || j >= H) continue; const n = j * W + i; if (grid[n] || shut[n] || (dx && dz && (grid[z * W + i] || grid[j * W + x]))) continue; const q = g[c] + (dx && dz ? 1.414 : 1); if (q < g[n]) { g[n] = q; from[n] = c; push([q + h(n), n]); } }
  }
  if (from[e] < 0 && e !== s) return out0 ? [out0] : []; const pts = []; for (let c = e; c >= 0; c = from[c]) pts.unshift([X0 + (c % W) * S, Z0 + (c / W | 0) * S]);
  const out = []; let k = 0; while (k < pts.length - 1) { let n = pts.length - 1; while (n > k + 1 && !clearLine(...pts[k], ...pts[n])) n--; out.push(pts[n]); k = n; } if (out0) out.unshift(out0); return out.length ? out : pts;
}
