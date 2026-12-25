// 全部聲音即場合成，冇用任何錄音檔。環境聲有位置：行近先大聲，隔牆會悶，左右耳分得出方向。
import { LITE } from './kit.js';
import { sweep } from './room.js';
import { roomOf } from './nav.js';
import { tvState, pcState } from './tv.js';

let ac, master, amb, fx, white, brown, wing; export let volume = .6;
const ear = { x: 0, y: 14, z: 0 }, loops = {}, R = Math.random, now = () => ac.currentTime;
const P = (x, y, z) => ({ x, y, z });
export const SPOTS = { fan: P(3, 23.4, -2), tv: P(-19.4, 8.6, 2), pc: P(-26.4, 10, -8), pctower: P(-27, 3, -4), stove: P(12.9, 10, 34.8), fridge: P(3.2, 5, 33), aircon: P(13, 21, -16), clock: P(-22.6, 18.4, -10), drip: P(-44, 4, 27.4), sink: P(-35.5, 8.5, 21), window: P(-5, 15, -17.6), altar: P(13, 11, 14) };

export function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination); // 幾樣嘢一齊爛都唔會爆咪
    master = gain(volume, comp); amb = gain(0, master); fx = gain(1, master);
    white = buf(2, () => R() * 2 - 1); let b = 0; brown = buf(4, () => { b = (b + (R() * 2 - 1) * .06) / 1.02; return b * 5; });
    wing = { a: osc('sawtooth', 170), b: osc('sawtooth', 173), g: gain(0) }; const f = filt('bandpass', 520, .8); wing.a.connect(f); wing.b.connect(f); f.connect(wing.g); wing.g.connect(fx);
    build();
  } catch (e) { ac = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain.setTargetAtTime(v, now(), .03); }
export function hushAudio() { if (!ac) return; amb.gain.setTargetAtTime(0, now(), .05); wing.g.gain.setTargetAtTime(0, now(), .03); setTimeout(() => { if (quiet) ac.suspend?.(); }, 1200); quiet = true; }
let quiet = true;

// ---------- 基本零件 ----------
function gain(v, to) { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
function filt(type, f, q = .7) { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
function osc(type, f) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; }
function buf(sec, fn) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fn(i); return b; }
function hiss(b, loop = true) { const s = ac.createBufferSource(); s.buffer = b; s.loop = loop; return s; }
function chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
function panner(p, ref = 4) { const n = ac.createPanner(); n.panningModel = LITE ? 'equalpower' : 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.5; place(n, p); return n; }
function place(n, p) { if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z); }
// 隔住牆：高音冇晒，細聲好多；望穿門口嗰種只係悶少少
function wallOf(p) { const a = roomOf(ear.x, ear.z), b = roomOf(p.x, p.z); if (a === b || a < 0 || b < 0) return [18000, 1]; return sweep(ear, p, 0) > .97 ? [6500, .85] : [750, .42]; }
// 一次性聲效嘅出口：有位置就入立體聲，冇就直出
function out(p, ref = 5) { if (!p) return fx; const [f, g] = wallOf(p), l = filt('lowpass', f, .3), n = panner(p, ref); chain(l, gain(g), n, fx); return l; }
function noise(to, dur, type, freq, g, when = 0, q = .7, src = white) {
  const s = hiss(src, false), v = gain(0), t = now() + when; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dur); chain(s, filt(type, freq, q), v, to); s.start(t, R() * 1.2, dur + .02);
}
function tone(to, f, end, dur, g, type = 'sine', when = 0, attack = .003) {
  const o = ac.createOscillator(), v = gain(0), t = now() + when; o.type = type; o.frequency.setValueAtTime(f, t); if (end !== f) o.frequency.exponentialRampToValueAtTime(end, t + dur);
  v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(g, t + attack); v.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(v); v.connect(to); o.start(t); o.stop(t + dur + .02);
}
// 模擬人聲：唔係真說話，淨係有音調同口型
const VOWELS = [[750, 1200], [500, 1800], [330, 2300], [480, 900], [350, 780]];
function voice(to, pitch, n, o = {}) {
  const { rate = .13, g = .22, wob = .02, when = 0 } = o, t0 = now() + when, s = ac.createOscillator(), v = gain(0), f1 = filt('bandpass', 700, 5), f2 = filt('bandpass', 1500, 7), mix = gain(1); s.type = 'sawtooth'; s.connect(f1); s.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(v); v.connect(to);
  for (let i = 0; i < n; i++) { const t = t0 + i * rate * (.85 + R() * .3), [a, b] = VOWELS[R() * 5 | 0], p = pitch * [1, 1.12, .89, 1.26, .8, 1.06][R() * 6 | 0] * (1 + (R() - .5) * wob * 4); s.frequency.setTargetAtTime(p, t, .015); f1.frequency.setTargetAtTime(a, t, .012); f2.frequency.setTargetAtTime(b, t, .012); v.gain.setTargetAtTime(g * (.7 + R() * .5), t, .012); v.gain.setTargetAtTime(g * .12, t + rate * .62, .02); }
  const end = t0 + n * rate + .05; v.gain.setTargetAtTime(0, end, .03); s.start(t0); s.stop(end + .25);
}

// ---------- 環境聲 ----------
// 每個聲源：內容 → 悶聲濾波 → 音量 → 立體位置
function source(name, ref, make) { const lp = filt('lowpass', 18000, .3), v = gain(0), pan = panner(SPOTS[name], ref), input = gain(1); chain(input, lp, v, pan, amb); const s = { input, lp, v, pan, level: 0, p: SPOTS[name] }; loops[name] = s; Object.assign(s, make?.(input)); return s; }
function bed(to, b, type, f, g, q) { const s = hiss(b), v = gain(g); chain(s, filt(type, f, q), v, to); s.start(0, R()); return v; }
function build() {
  source('fan', 5, (to) => { // 四塊扇葉掃過嘅「呼呼」聲，再加摩打嗡聲
    const v = bed(to, brown, 'lowpass', 480, .55), lfo = osc('sine', 3.2), d = gain(.36); chain(lfo, d).connect(v.gain); const w = bed(to, white, 'bandpass', 900, .05, .6), d2 = gain(.04); lfo.connect(d2); d2.connect(w.gain); chain(osc('sine', 98), gain(.07), to); chain(osc('triangle', 196), gain(.012), to); });
  source('fridge', 3, (to) => { chain(osc('sine', 50), gain(.3), to); chain(osc('sine', 100), gain(.2), to); bed(to, brown, 'lowpass', 220, .3); });
  source('aircon', 4, (to) => { bed(to, white, 'bandpass', 520, .16, .5); chain(osc('sawtooth', 60), filt('lowpass', 240), gain(.12), to); });
  source('window', 6, (to) => { bed(to, brown, 'lowpass', 380, .7); });
  source('stove', 4, (to) => ({ sizzle: bed(to, white, 'highpass', 3600, 0), flame: bed(to, brown, 'lowpass', 300, 0) }));
  const small = (to, lo, hi) => { const a = filt('highpass', lo), b = filt('lowpass', hi); chain(a, b, to); return a; }; // 電視、電腦細喇叭嘅聲
  source('tv', 5, (to) => { const spk = small(to, 260, 4800); return { spk, snow: bed(spk, white, 'highpass', 900, 0), pan2: bed(spk, white, 'highpass', 3200, 0) }; });
  source('pc', 4, (to) => ({ spk: small(to, 200, 7000) })); source('pctower', 3, (to) => { bed(to, white, 'bandpass', 700, .1, .5); chain(osc('sine', 120), gain(.05), to); });
  for (const k of ['clock', 'drip', 'altar']) source(k, k === 'altar' ? 5 : 3);
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12), next = {};
const every = (k, sec, fn) => { const t = now(); if (!next[k] || next[k] < t - .5) next[k] = t + .03; while (next[k] < t + .16) { fn(next[k] - t); next[k] += typeof sec === 'function' ? sec() : sec; } };
let beat = 0, pcb = 0, sec = -1, lastCh = -1;
const JINGLE = [72, 76, 79, 84, 79, 76, 74, 77, 81, 86, 81, 77], TOON = [67, 0, 71, 72, 0, 74, 72, 71, 67, 0, 64, 67, 0, 69, 71, 0], CHIP = [57, 64, 69, 64, 72, 69, 64, 60, 55, 62, 67, 62, 71, 67, 62, 59, 53, 60, 65, 60, 69, 65, 60, 57, 55, 62, 67, 71, 74, 71, 67, 62], LEAD = [81, 0, 0, 79, 76, 0, 77, 0, 79, 0, 74, 0, 0, 76, 74, 71];
const SHOWS = [ // 對返電視五個台
  (to, t) => { if (t < 1.6) every('fan', .2, (w) => tone(to, hz([67, 72, 76, 79, 84, 84, 84, 84][beat++ % 8]), hz([67, 72, 76, 79, 84, 84, 84, 84][(beat - 1) % 8]), .3, .16, 'sawtooth', w)); else every('talk', 1.7, (w) => voice(to, 128, 11, { when: w, rate: .125, g: .5 })); },
  (to) => { every('talk', 2.1, (w) => voice(to, 235, 10, { when: w, rate: .13, g: .4 })); every('pan', .62, (w) => tone(to, 1900 + R() * 500, 1500, .12, .1, 'triangle', w)); },
  (to) => { every('pad', 2.4, (w) => { const c = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]][beat++ % 4]; for (const n of c) tone(to, hz(n), hz(n), 2.3, .07, 'triangle', w, .5); voice(to, beat % 2 ? 135 : 245, 7, { when: w + .3, rate: .17, g: .45, wob: .06 }); }); },
  (to) => { every('toon', .16, (w) => { const n = TOON[beat++ % 16]; if (n) tone(to, hz(n + 12), hz(n + 12), .13, .15, 'square', w); if (beat % 4 === 0) tone(to, hz(n > 0 ? n - 24 : 43), hz(43), .12, .2, 'triangle', w); }); every('boing', 2.4, (w) => tone(to, 240, 900, .28, .22, 'sine', w)); },
  (to) => { every('ad', .15, (w) => { const n = JINGLE[beat++ % 12]; tone(to, hz(n), hz(n), .16, .13, 'square', w); if (beat % 2) noise(to, .04, 'highpass', 6000, .1, w); }); every('talk', 2.6, (w) => voice(to, 180, 9, { when: w, rate: .1, g: .42 })); }
];
// 每格更新：聽眾位置、每個聲源幾大聲、隔唔隔牆
let tick = 0;
export function updateAudio({ pos, fwd, up, here, tvOn, pcOn, fanSpeed }) {
  if (!ac || ac.state === 'closed') return; const L = ac.listener; quiet = false; Object.assign(ear, { x: pos.x, y: pos.y, z: pos.z });
  if (L.positionX) { const k = now(); L.positionX.setTargetAtTime(pos.x, k, .02); L.positionY.setTargetAtTime(pos.y, k, .02); L.positionZ.setTargetAtTime(pos.z, k, .02); L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z; } else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  if (tick++ % 6 === 0) amb.gain.setTargetAtTime(1, now(), .25);
  const doing = (a) => here.find((p) => p.state === 'busy' && p.sit > .9 && p.spot.act === a), cook = doing('stir'), brush = doing('brush'), pray = doing('pray'), T = tvState(), playing = pcOn && pcState();
  const want = { fan: .36 * fanSpeed, fridge: .5, aircon: 1, window: .22, stove: .5, tv: tvOn ? 3.2 : 0, pc: playing ? 2.4 : 0, pctower: 1, clock: 2.4, drip: 2, altar: 1.6 };
  if (tick % 6 === 1) for (const k in loops) { const s = loops[k], [f, g] = wallOf(s.p); s.level = want[k] * g; s.v.gain.setTargetAtTime(s.level, now(), .12); s.lp.frequency.setTargetAtTime(f, now(), .12); }
  const S = loops.stove; S.sizzle.gain.setTargetAtTime(cook ? .16 + Math.sin(now() * 7) * .03 : 0, now(), .15); S.flame.gain.setTargetAtTime(cook ? .5 : .12, now(), .3);
  if (cook) { every('crack', () => .03 + R() * .13, (w) => noise(S.input, .02, 'highpass', 4500, .25 * R(), w)); every('scrape', 1.57, (w) => { noise(S.input, .22, 'bandpass', 2600, .3, w, 3); tone(S.input, 1450, 1300, .2, .06, 'triangle', w + .1); }); }
  const tv = loops.tv; if (tvOn) { if (T.ch !== lastCh) { lastCh = T.ch; beat = 0; for (const k of ['fan', 'talk', 'pan', 'pad', 'toon', 'boing', 'ad']) next[k] = 0; } const snow = T.noise > 0; tv.snow.gain.setTargetAtTime(snow ? .3 : 0, now(), .01); tv.pan2.gain.setTargetAtTime(!snow && T.ch === 1 ? .12 : 0, now(), .1); if (!snow && tv.level > .02) SHOWS[T.ch](tv.spk, T.t); }
  if (playing && loops.pc.level > .02) { const to = loops.pc.spk; every('chip', .107, (w) => { const i = pcb++, n = CHIP[i % 32], l = LEAD[(i >> 1) % 16]; tone(to, hz(n), hz(n), .1, .13, 'square', w); if (i % 2 === 0 && l) tone(to, hz(l), hz(l), .2, .1, 'square', w); if (i % 4 === 2) noise(to, .05, 'highpass', 5000, .16, w); if (i % 8 === 0) tone(to, 130, 45, .12, .4, 'sine', w); }); every('pew', () => .35 + R() * .8, (w) => { tone(to, 1700, 260, .14, .14, 'sawtooth', w); if (R() < .4) noise(to, .3, 'lowpass', 900, .5, w + .12); }); every('key', () => .08 + R() * .25, (w) => noise(to, .018, 'bandpass', 2400, .22, w, 2)); }
  const s = new Date().getSeconds(); if (s !== sec) { sec = s; tone(loops.clock.input, s % 2 ? 2300 : 1900, 1500, .035, .5, 'triangle'); }
  every('drip', () => 1.4 + R() * 2.6, (w) => { tone(loops.drip.input, 620, 1500, .07, .5, 'sine', w); tone(loops.drip.input, 900, 1700, .05, .16, 'sine', w + .09); });
  if (brush) every('tap', .16, (w) => noise(out(SPOTS.sink, 4), .24, 'bandpass', 1500 + R() * 500, .2, w, .5)); if (brush) every('brush', .21, (w) => noise(loops.drip.input && out(brush.pos.clone().setY(13.5), 3), .12, 'bandpass', 4200, .22, w, 1.4));
  if (pray) { every('fish', .72, (w) => tone(loops.altar.input, 540, 400, .12, .6, 'sine', w)); every('chant', 2.9, (w) => voice(loops.altar.input, 165, 13, { when: w, rate: .21, g: .3, wob: .005 })); }
  every('street', () => 9 + R() * 18, (w) => { if (R() < .5) { tone(loops.window.input, 392, 392, .35, .25, 'sawtooth', w, .02); tone(loops.window.input, 494, 494, .35, .2, 'sawtooth', w, .02); } else for (let i = 0; i < 4; i++) tone(loops.window.input, 2600 + R() * 900, 3300, .07, .25, 'sine', w + i * .13); });
}
export function buzz(level, pitch) { if (!ac) return; wing.g.gain.setTargetAtTime(level * .1, now(), .04); wing.a.frequency.setTargetAtTime(150 + pitch * 90, now(), .05); wing.b.frequency.setTargetAtTime(154 + pitch * 93, now(), .05); }

// ---------- 一次性聲效：乜嘢材料爛就乜嘢聲 ----------
const MATTER = { glass: 'glass', cup: 'glass', cream: 'glass', soy: 'glass', frame: 'glass', bowl: 'china', plate: 'china', vase: 'china', pig: 'china', statue: 'china', thermos: 'metal', incense: 'metal', wok: 'metal', cooker: 'gear', clock: 'gear', dryer: 'gear', robot: 'gear', tv: 'gear', monitor: 'gear', lamp: 'glass', desklamp: 'glass', tile: 'click', tank: 'glass', globe: 'plastic', trophy: 'metal', perfume: 'glass', teapot: 'china', micro: 'gear', tfan: 'gear', plant: 'china', remote: 'plastic', stool: 'plastic', shampoo: 'plastic', duck: 'duck' };
const last = {}; const spaced = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
const S = (f) => (...a) => { if (ac) f(...a); };
export const sfx = {
  swish: S((p, kind) => { const o = out(p, 8); noise(o, .18, 'bandpass', kind === 'gran' ? 900 : 1500, .5); }),
  zap: S((p) => { const o = out(p, 8); for (let i = 0; i < 7; i++) noise(o, .03, 'highpass', 3500, .5 * R(), i * .028); tone(o, 110, 95, .22, .25, 'sawtooth'); }),
  smack: S((p) => { const o = out(p, 8); noise(o, .09, 'lowpass', 2600, 1); tone(o, 190, 60, .12, .6); }),
  warn: S((p) => tone(out(p, 9), 520, 780, .1, .22, 'square')),
  crash: S((kind, p) => {
    const m = MATTER[kind], o = out(p, 9);
    if (m === 'china') { noise(o, .16, 'bandpass', 2300, 1, 0, 1); tone(o, 420, 210, .1, .4, 'triangle'); for (let i = 0; i < 9; i++) tone(o, 1100 + R() * 1900, 900 + R() * 900, .1 + R() * .12, .2, 'triangle', .02 + i * .045 * (1 + R())); }
    else if (m === 'metal') { for (const f of [310, 523, 847, 1290]) tone(o, f, f * .985, .9, .22, 'triangle'); noise(o, .1, 'highpass', 2500, .5); }
    else if (m === 'gear') { noise(o, .22, 'lowpass', 1800, .9); for (let i = 0; i < 6; i++) noise(o, .035, 'highpass', 4000, .6 * R(), .05 + i * .06); tone(o, 900, 60, .5, .25, 'sawtooth'); if (kind === 'tv' || kind === 'monitor') { noise(o, .4, 'highpass', 3400, .8, .03); for (let i = 0; i < 10; i++) tone(o, 2200 + R() * 3000, 2000, .2, .12, 'triangle', .04 + i * .05); } }
    else { noise(o, .32, 'highpass', 3400, .75); for (let i = 0; i < 9; i++) tone(o, 2300 + R() * 3600, 2100 + R() * 1500, .16 + R() * .25, .13, 'sine', i * .035 * (1 + R())); }
  }),
  thud: S((v, kind, p) => { // 跌落、互撞：麻雀「嗒嗒」、膠凳、鐵鑊、膠鴨各有各聲
    if (!spaced('thud', 45)) return; const m = MATTER[kind], g = Math.min(.8, v / 34), o = out(p, 6);
    if (m === 'click') tone(o, 2100 + R() * 700, 1600, .035, g * .7, 'triangle'); else if (m === 'plastic') { tone(o, 260 + R() * 60, 130, .09, g * .7, 'triangle'); noise(o, .05, 'bandpass', 1200, g * .5); } else if (m === 'metal') { for (const f of [480, 760, 1210]) tone(o, f, f * .98, .5, g * .25, 'triangle'); } else if (m === 'duck') { tone(o, 700, 1250, .09, g * .5, 'square'); tone(o, 1250, 640, .12, g * .4, 'square', .1); } else if (m === 'china' || m === 'glass') tone(o, m === 'china' ? 1300 : 2500, m === 'china' ? 1100 : 2300, .14, g * .35, 'triangle'); else { tone(o, 130, 52, .11, g * .8); noise(o, .05, 'lowpass', 600, g * .5); }
  }),
  step: S((kind, p, run) => { const o = out(p, 5), h = kind === 'gran' ? .6 : 1; noise(o, .05, 'bandpass', kind === 'dad' ? 620 : 950, .5 * h * run, 0, 1.2); noise(o, .035, 'highpass', 2200, .28 * h * run, .055); tone(o, 105, 60, .06, .35 * h * run); }), // 拖鞋「啪噠」
  say: S((kind, p, n) => voice(out(p, 9), { mum: 262, dad: 128, gran: 205, girl: 345 }[kind], Math.min(13, n), { rate: kind === 'gran' ? .17 : .125, g: .55, wob: kind === 'gran' ? .07 : .025 })),
  scream: S((kind, p, dur = .8, soft) => { // 尖叫：高音拗上去再震落嚟
    const to = out(p, 13), f = kind === 'girl' ? 980 : 740, t = now(), o = ac.createOscillator(), o2 = ac.createOscillator(), v = gain(0), a = filt('bandpass', f * 1.6, 1.6), b = filt('bandpass', 2900, 3), m = gain(1), vib = ac.createOscillator(), vd = gain(f * .05); o.type = o2.type = 'sawtooth'; vib.frequency.value = 9; vib.connect(vd); vd.connect(o.frequency); vd.connect(o2.frequency);
    for (const [q, k] of [[o, 1], [o2, 1.012]]) { q.frequency.setValueAtTime(f * .55 * k, t); q.frequency.exponentialRampToValueAtTime(f * (soft ? 1 : 1.35) * k, t + .09); q.frequency.exponentialRampToValueAtTime(f * (soft ? .35 : .9) * k, t + dur); q.connect(a); q.connect(b); }
    a.connect(m); b.connect(m); m.connect(v); v.connect(to); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(soft ? .25 : .5, t + .05); v.gain.setValueAtTime(soft ? .25 : .5, t + dur * .7); v.gain.exponentialRampToValueAtTime(.001, t + dur); for (const q of [o, o2, vib]) { q.start(t); q.stop(t + dur + .05); } }),
  thump: S((p) => { const o = out(p, 12); tone(o, 95, 32, .4, 1); noise(o, .16, 'lowpass', 420, 1); noise(o, .3, 'bandpass', 900, .3, .04); for (let i = 0; i < 4; i++) tone(o, 1500 + i * 260, 1500 + i * 260, .12, .09, 'sine', .35 + i * .11); }),
  skitter: S((k) => { if (spaced('skit', 34)) noise(fx, .012, 'highpass', 3200 + R() * 2200, .05 + .07 * k, 0, 2); }),
  hop: S(() => { tone(fx, 210, 620, .16, .2, 'square'); noise(fx, .05, 'highpass', 2400, .12); }),
  unlock: S(() => { [523, 659, 784, 1047].forEach((f, i) => tone(fx, f, f, .2, .16, 'square', i * .085)); }),
  boo: S(() => { tone(fx, 160, 150, .5, .3, 'sawtooth'); tone(fx, 226, 214, .5, .25, 'sawtooth'); }),
  level: S((n, up) => { for (let i = 0; i < (up ? n : 1); i++) { noise(fx, .07, 'lowpass', 1500, .5, i * .11); tone(fx, up ? 170 + i * 26 : 150, up ? 90 : 60, .1, .4, 'triangle', i * .11); } if (up) { tone(fx, 196 + n * 40, 196 + n * 40, .3, .16, 'square', n * .11); tone(fx, 185 + n * 40, 185 + n * 40, .3, .12, 'square', n * .11); } }), // 拖鞋啪啪聲
  pulse: S((n) => { tone(fx, 74, 44, .16, .3 + n * .05); if (n >= 5) tone(fx, 110, 104, .12, .12, 'sawtooth', .13); }),
  piano: S((n) => { const f = 440 * 2 ** ((48 + [0, 2, 4, 5, 7, 9, 11][n % 7] + 12 * (n / 7 | 0) - 69 + 5) / 12); tone(fx, f, f, 1.1, .3, 'triangle'); tone(fx, f * 2, f * 2, .5, .08, 'sine'); }),
  tap: S((on) => tone(fx, on ? 1500 : 900, on ? 900 : 500, .05, .14, 'triangle')),
  dash: S(() => noise(fx, .12, 'highpass', 1800, .2)), munch: S(() => noise(fx, .05, 'bandpass', 900, .25)), land: S(() => tone(fx, 900, 500, .03, .08, 'triangle')),
  splat: S(() => { noise(fx, .2, 'lowpass', 700, 1); tone(fx, 300, 40, .4, .4, 'sawtooth'); }),
  gong: S(() => { for (const f of [110, 164, 221, 333]) tone(fx, f, f * .97, 1.8, .22); }),
  cash: S(() => { if (!spaced('cash', 90)) return; tone(fx, 1300, 1300, .08, .1, 'square'); tone(fx, 1900, 1900, .25, .1, 'square', .08); })
};
// 測試用：量度每個聲源而家嘅實際音量
export function probe() { if (!ac) return null; const o = {}; for (const k in loops) { const s = loops[k]; if (!s.an) { s.an = ac.createAnalyser(); s.an.fftSize = 8192; s.pan.connect(s.an); o[k] = 0; continue; } const d = new Float32Array(8192); s.an.getFloatTimeDomainData(d); o[k] = +Math.sqrt(d.reduce((a, v) => a + v * v, 0) / 8192).toFixed(4); } return { state: ac.state, o }; }
