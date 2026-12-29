// 用真實錄音（hd/audio/sfx.bin，出處見 CREDITS.md）；載入唔到先即場合成。環境聲有位置：行近先大聲，隔牆會悶，左右耳分得出方向。
import { LITE } from './kit.js';
import { sweep } from './room.js';
import { roomOf } from './nav.js';
import { tvState, pcState } from './tv.js';
import { DEF } from './scene.js';

let ac, master, amb, fx, white, brown, wing; export let volume = .6;
const quietIn = (k) => DEF && !(k in DEF.sound); // 呢個場景冇嘅聲源
const ear = { x: 0, y: 14, z: 0 }, loops = {}, R = Math.random, now = () => ac.currentTime;
const P = (x, y, z) => ({ x, y, z });
export const SPOTS = { fan: P(3, 23.4, -2), tv: P(-19.4, 8.6, 2), pc: P(-26.4, 10, -8), pctower: P(-27, 3, -4), stove: P(12.9, 10, 34.8), fridge: P(3.2, 5, 33), aircon: P(13, 21, -16), clock: P(-22.6, 18.4, -10), drip: P(-44, 4, 27.4), sink: P(-35.5, 8.5, 21), window: P(-5, 15, -17.6), altar: P(13, 11, 14) };

// ---------- 錄音 ----------
let raw = null, bank = {}, room; const pack = fetch(new URL('../hd/audio/sfx.bin', import.meta.url)).then((q) => q.ok ? q.arrayBuffer() : null).then((b) => { raw = b; }).catch(() => {});
async function decode() {
  await pack; if (!raw) return; const n = new DataView(raw).getUint32(0, true), idx = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), base = 4 + n;
  await Promise.all(Object.entries(idx).flatMap(([k, L]) => { bank[k] = []; return L.map(async ([o, l, len], i) => { try { const b = await ac.decodeAudioData(raw.slice(base + o, base + o + l)); if (len) b.len = len; bank[k][i] = b; } catch { /* 個別檔案開唔到就用合成聲頂上 */ } }); }));
  for (const k in bank) { bank[k] = bank[k].filter(Boolean); if (!bank[k].length) delete bank[k]; } raw = null;
}
// 播一段錄音；o：g 音量、rate 快慢、when 遲幾耐、i 指定邊段、dur 剪短、wet 迴響
const recent = {};
function play(k, to, o = {}) {
  const L = bank[k]; if (!L) return false; let i = o.i ?? R() * L.length | 0; if (o.i === undefined && L.length > 1 && i === recent[k]) i = (i + 1) % L.length; recent[k] = i;
  const q = ac.createBufferSource(), v = gain(o.g ?? 1), t = now() + (o.when || 0); q.buffer = L[Math.min(i, L.length - 1)]; q.playbackRate.value = (o.rate ?? 1) * (1 + (R() - .5) * (o.wob ?? .08)); chain(q, v, to); q.start(t); if (o.dur) { v.gain.setValueAtTime(o.g ?? 1, t + o.dur * .6); v.gain.linearRampToValueAtTime(0, t + o.dur); q.stop(t + o.dur + .02); } return true;
}
function loop(k, to, g, rate = 1) { const L = bank[k]; if (!L) return null; const b = L[0], q = ac.createBufferSource(), v = gain(g); q.buffer = b; q.loop = true; q.loopStart = .08; q.loopEnd = .08 + (b.len || b.duration - .2); q.playbackRate.value = rate; chain(q, v, to); q.start(0, .08 + R() * (b.len || 1)); return v; }

export function initAudio() {
  if (ac) { ac.resume?.(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.connect(ac.destination); // 幾樣嘢一齊爛都唔會爆咪
    master = gain(volume, comp); amb = gain(0, master); fx = gain(1, master);
    white = buf(2, () => R() * 2 - 1); let b = 0; brown = buf(4, () => { b = (b + (R() * 2 - 1) * .06) / 1.02; return b * 5; });
    wing = { a: osc('sawtooth', 170), b: osc('sawtooth', 173), g: gain(0) }; const f = filt('bandpass', 520, .8); wing.a.connect(f); wing.b.connect(f); f.connect(wing.g); wing.g.connect(fx);
    { const v = ac.createConvolver(), n = ac.sampleRate * .55 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / n; y += ((R() * 2 - 1) * (1 - t) ** 3.2 - y) * (.75 - t * .5); d[i] = i < 160 ? 0 : y; } } v.buffer = b; room = gain(.22); chain(room, v, gain(.9), master); fx.connect(room); } // 細房間嘅迴響
    decode().then(build);
  } catch (e) { ac = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain.setTargetAtTime(v, now(), .03); }
export function hushAudio() { window.speechSynthesis?.cancel(); if (!ac) return; amb.gain.setTargetAtTime(0, now(), .05); wing.g.gain.setTargetAtTime(0, now(), .03); setTimeout(() => { if (quiet) ac.suspend?.(); }, 1200); quiet = true; }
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
export const recorded = () => Object.keys(bank).length;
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
function build() { if (DEF) for (const k in SPOTS) { const p = DEF.sound[k]; if (p) SPOTS[k] = P(...p); }
  const rec = (k, g, rate, synth) => (to) => { const v = loop(k, to, g, rate); if (!v) return synth(to); return { v0: v }; };
  source('fan', 5, rec('L_fan', 1.5, .92, (to) => { // 四塊扇葉掃過嘅「呼呼」聲，再加摩打嗡聲
    const v = bed(to, brown, 'lowpass', 480, .55), lfo = osc('sine', 3.2), d = gain(.36); chain(lfo, d).connect(v.gain); const w = bed(to, white, 'bandpass', 900, .05, .6), d2 = gain(.04); lfo.connect(d2); d2.connect(w.gain); chain(osc('sine', 98), gain(.07), to); chain(osc('triangle', 196), gain(.012), to); }));
  source('fridge', 3, rec('L_fridge', 1.6, 1, (to) => { chain(osc('sine', 50), gain(.3), to); chain(osc('sine', 100), gain(.2), to); bed(to, brown, 'lowpass', 220, .3); }));
  source('aircon', 4, rec('L_aircon', 1, 1, (to) => { bed(to, white, 'bandpass', 520, .16, .5); chain(osc('sawtooth', 60), filt('lowpass', 240), gain(.12), to); }));
  source('window', 6, rec('L_window', 1.9, 1, (to) => { bed(to, brown, 'lowpass', 380, .7); }));
  source('stove', 4, (to) => ({ sizzle: loop('L_fry', to, 0) || bed(to, white, 'highpass', 3600, 0), flame: loop('L_stove', to, 0, .8) || bed(to, brown, 'lowpass', 300, 0) }));
  const small = (to, lo, hi) => { const a = filt('highpass', lo), b = filt('lowpass', hi); chain(a, b, to); return a; }; // 電視、電腦細喇叭嘅聲
  source('tv', 5, (to) => { const spk = small(to, 260, 4800); return { spk, snow: bed(spk, white, 'highpass', 900, 0), pan2: loop('L_fry', spk, 0) || bed(spk, white, 'highpass', 3200, 0), music: ['M_news', 'M_cook', 'M_drama', 'M_toon', 'M_ad'].map((k) => loop(k, spk, 0)) }; });
  source('pc', 4, (to) => { const spk = small(to, 200, 7000); return { spk, music: loop('M_game', spk, 0), keys: loop('L_keys', to, 0) }; }); source('pctower', 3, rec('L_pctower', .5, 1, (to) => { bed(to, white, 'bandpass', 700, .1, .5); chain(osc('sine', 120), gain(.05), to); }));
  for (const k of ['clock', 'drip', 'altar']) source(k, k === 'altar' ? 5 : 3);
  loops.clock.rec = loop('L_clock', loops.clock.input, .9); loops.drip.rec = loop('L_drip', loops.drip.input, 1.1); source('sink', 4); loops.sink.tap = loop('L_tap', loops.sink.input, 0); loops.sink.brush = loop('L_brush', loops.sink.input, 0); wing.rec = loop('L_wing', fx, 0); ready = true;
}
let ready = false;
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
  if (!ac || !ready || ac.state === 'closed') return; const L = ac.listener; quiet = false; Object.assign(ear, { x: pos.x, y: pos.y, z: pos.z });
  if (L.positionX) { const k = now(); L.positionX.setTargetAtTime(pos.x, k, .02); L.positionY.setTargetAtTime(pos.y, k, .02); L.positionZ.setTargetAtTime(pos.z, k, .02); L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = up.x; L.upY.value = up.y; L.upZ.value = up.z; } else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  if (tick++ % 6 === 0) amb.gain.setTargetAtTime(1, now(), .25);
  const doing = (a) => here.find((p) => p.state === 'busy' && p.sit > .9 && p.spot.act === a), cook = doing('stir'), brush = doing('brush'), pray = doing('pray'), T = tvState(), playing = pcOn && pcState();
  const want = { fan: .36 * fanSpeed, fridge: .5, aircon: 1, window: .22, stove: .5, tv: tvOn ? 3.2 : 0, pc: playing ? 2.4 : 0, pctower: 1, clock: 2.4, drip: 2, altar: 1.6, sink: 1.4 };
  if (tick % 6 === 1) for (const k in loops) { const s = loops[k], [f, g] = wallOf(s.p); s.level = quietIn(k) ? 0 : want[k] * g; s.v.gain.setTargetAtTime(s.level, now(), .12); s.lp.frequency.setTargetAtTime(f, now(), .12); }
  const S = loops.stove; S.sizzle.gain.setTargetAtTime(cook ? (bank.L_fry ? 1.5 : .16 + Math.sin(now() * 7) * .03) : 0, now(), .15); S.flame.gain.setTargetAtTime(cook ? .5 : .12, now(), .3);
  if (cook) { if (!bank.L_fry) every('crack', () => .03 + R() * .13, (w) => noise(S.input, .02, 'highpass', 4500, .25 * R(), w)); every('scrape', 1.57, (w) => { if (play('pot', S.input, { g: .22, rate: 1.5, when: w, dur: .16 })) return; noise(S.input, .22, 'bandpass', 2600, .3, w, 3); tone(S.input, 1450, 1300, .2, .06, 'triangle', w + .1); }); }
  const tv = loops.tv; if (tvOn) { if (T.ch !== lastCh) { lastCh = T.ch; beat = 0; for (const k of ['fan', 'talk', 'pan', 'pad', 'toon', 'boing', 'ad']) next[k] = 0; } const snow = T.noise > 0; tv.snow.gain.setTargetAtTime(snow ? .3 : 0, now(), .01); tv.pan2.gain.setTargetAtTime(!snow && T.ch === 1 ? .12 : 0, now(), .1); tv.music.forEach((m, i) => m?.gain.setTargetAtTime(!snow && i === T.ch ? .4 : 0, now(), .06)); if (!snow && tv.level > .02) { if (!bank.M_news) SHOWS[T.ch](tv.spk, T.t); else if (T.ch < 3 || T.ch === 4) every('talk', T.ch === 2 ? 2.6 : 1.9, (w) => voice(tv.spk, [128, 235, beat++ % 2 ? 140 : 240, 0, 180][T.ch], 9, { when: w, rate: .13, g: .3 })); } } else tv.music.forEach((m) => m?.gain.setTargetAtTime(0, now(), .05));
  loops.pc.music?.gain.setTargetAtTime(playing ? .5 : 0, now(), .1); loops.pc.keys?.gain.setTargetAtTime(playing ? .5 : 0, now(), .1);
  if (playing && loops.pc.level > .02 && !loops.pc.music) { const to = loops.pc.spk; every('chip', .107, (w) => { const i = pcb++, n = CHIP[i % 32], l = LEAD[(i >> 1) % 16]; tone(to, hz(n), hz(n), .1, .13, 'square', w); if (i % 2 === 0 && l) tone(to, hz(l), hz(l), .2, .1, 'square', w); if (i % 4 === 2) noise(to, .05, 'highpass', 5000, .16, w); if (i % 8 === 0) tone(to, 130, 45, .12, .4, 'sine', w); }); every('pew', () => .35 + R() * .8, (w) => { tone(to, 1700, 260, .14, .14, 'sawtooth', w); if (R() < .4) noise(to, .3, 'lowpass', 900, .5, w + .12); }); every('key', () => .08 + R() * .25, (w) => noise(to, .018, 'bandpass', 2400, .22, w, 2)); }
  const s = new Date().getSeconds(); if (s !== sec && !loops.clock.rec) { sec = s; tone(loops.clock.input, s % 2 ? 2300 : 1900, 1500, .035, .5, 'triangle'); }
  if (!loops.drip.rec && !quietIn('drip')) every('drip', () => 1.4 + R() * 2.6, (w) => { tone(loops.drip.input, 620, 1500, .07, .5, 'sine', w); tone(loops.drip.input, 900, 1700, .05, .16, 'sine', w + .09); });
  loops.sink.tap?.gain.setTargetAtTime(brush ? .8 : 0, now(), .2); loops.sink.brush?.gain.setTargetAtTime(brush ? 1.3 : 0, now(), .1); if (brush && !loops.sink.tap) every('tap', .16, (w) => noise(out(SPOTS.sink, 4), .24, 'bandpass', 1500 + R() * 500, .2, w, .5)); if (brush && !loops.sink.brush) every('brush', .21, (w) => noise(loops.drip.input && out(brush.pos.clone().setY(13.5), 3), .12, 'bandpass', 4200, .22, w, 1.4));
  if (pray) { every('fish', .72, (w) => play('wood', loops.altar.input, { i: 0, g: .8, rate: 1.7, when: w, wob: .01, dur: .22 }) || tone(loops.altar.input, 540, 400, .12, .6, 'sine', w)); every('chant', 2.9, (w) => voice(loops.altar.input, 165, 13, { when: w, rate: .21, g: .3, wob: .005 })); }
  if (!quietIn('window')) every('street', () => 9 + R() * 18, (w) => { if (R() < .5) { tone(loops.window.input, 392, 392, .35, .25, 'sawtooth', w, .02); tone(loops.window.input, 494, 494, .35, .2, 'sawtooth', w, .02); } else for (let i = 0; i < 4; i++) tone(loops.window.input, 2600 + R() * 900, 3300, .07, .25, 'sine', w + i * .13); });
}
export function buzz(level, pitch) { if (!ac) return; if (wing.rec) { wing.rec.gain.setTargetAtTime(level * .75, now(), .05); level *= .25; } wing.g.gain.setTargetAtTime(level * .1, now(), .04); wing.a.frequency.setTargetAtTime(150 + pitch * 90, now(), .05); wing.b.frequency.setTargetAtTime(154 + pitch * 93, now(), .05); }

// 對白：部機有香港粵語語音就用佢讀，按遠近同隔牆調細聲；冇就用返合成嘅「人聲」
let speech = false, hkv = null; const TONE = { mum: [1.15, 1.18], dad: [.72, 1.08], gran: [.88, .9], girl: [1.5, 1.2] };
export const hkVoice = () => { const L = window.speechSynthesis?.getVoices?.() || []; return L.filter((v) => /^(zh|yue)[-_]?(HK|Hant[-_]HK)/i.test(v.lang) || /^yue/i.test(v.lang)); };
export function setSpeech(on) { speech = on; if (!on) window.speechSynthesis?.cancel(); }
function speak(who, p, line) { const kind = vb(who);
  if (!speech || !line) return false; const L = hkVoice(); if (!L.length) return false; const [f, g] = wallOf(p), d = Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z), vol = Math.min(1, volume * 1.5 * g * (f < 1000 ? .8 : 1) * 9 / Math.max(9, d)); if (vol < .04) return true;
  const u = new SpeechSynthesisUtterance(line.replace(/[…—！？!?]{2,}/g, '！').replace(/^[……—]+$/, '')); if (!u.text.trim()) return true; const male = L.find((v) => /male|男|WanLung|Danny/i.test(v.name) && !/female/i.test(v.name)); u.voice = kind === 'dad' && male || L.find((v) => v !== male) || L[0]; u.lang = u.voice.lang; [u.pitch, u.rate] = TONE[kind]; if (kind === 'dad' && male) u.pitch = 1; u.pitch *= vr(who); u.volume = vol; speechSynthesis.cancel(); speechSynthesis.speak(u); return true;
}

// ---------- 一次性聲效：乜嘢材料爛就乜嘢聲 ----------
import { GOODS } from './goods.js';
const MATTER = { glass: 'glass', cup: 'glass', cream: 'glass', soy: 'glass', frame: 'glass', bowl: 'china', pasta: 'china', plate: 'china', vase: 'china', pig: 'china', statue: 'china', thermos: 'metal', incense: 'metal', wok: 'metal', cooker: 'gear', clock: 'gear', dryer: 'gear', robot: 'gear', tv: 'gear', monitor: 'gear', lamp: 'glass', desklamp: 'glass', tile: 'click', tank: 'glass', globe: 'plastic', trophy: 'metal', perfume: 'glass', teapot: 'china', micro: 'gear', tfan: 'gear', plant: 'china', remote: 'plastic', stool: 'plastic', shampoo: 'plastic', duck: 'duck', ...Object.fromEntries(Object.entries(GOODS).map(([k, v]) => [k, v.m])) };
const last = {}; const spaced = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
const BASE = { lady: ['mum', .94], boy: ['dad', 1.18], old: ['dad', .86] }, vb = (k) => BASE[k]?.[0] || k, vr = (k) => BASE[k]?.[1] || 1; // 其他人嘅聲：用返四把底聲，高低唔同
const S = (f) => (...a) => { if (ac) f(...a); };
export const sfx = {
  swish: S((p, kind) => { const o = out(p, 8); if (play('swish', o, { g: 1.1, rate: kind === 'gran' ? .8 : 1 })) return; noise(o, .18, 'bandpass', kind === 'gran' ? 900 : 1500, .5); }),
  zap: S((p) => { const o = out(p, 8); if (play('spark', o)) return; for (let i = 0; i < 7; i++) noise(o, .03, 'highpass', 3500, .5 * R(), i * .028); tone(o, 110, 95, .22, .25, 'sawtooth'); }),
  smack: S((p) => { const o = out(p, 8); if (play('slap', o, { g: 1.5 })) { play('flap', o, { g: .9, rate: .8 }); return; } noise(o, .09, 'lowpass', 2600, 1); tone(o, 190, 60, .12, .6); }),
  warn: S((p) => tone(out(p, 9), 520, 780, .1, .22, 'square')),
  crash: S((kind, p) => {
    const m = MATTER[kind], o = out(p, 9);
    if (bank.glass) { // 主聲 + 跌碎片 + 大件嘢嘅悶響
      const big = GOODS[kind]?.big || ['tv', 'monitor', 'micro', 'tank', 'cooker', 'lamp', 'till', 'espresso'].includes(kind); if (m === 'soft' || m === 'egg') { play('cloth', o, { g: 1.3, rate: .7 }); play('body', o, { g: .6 }); if (m === 'egg') { play('crunch', o, { g: .9 }); play('splat', o, { g: .8, rate: 1.2 }); } return; }
      if (m === 'china') { play('china', o, { g: 1.3 }); play('bowl', o, { g: 1, rate: .9 }); play('shards', o, { g: .5, rate: .7, when: .12 }); }
      else if (m === 'metal') { play('metal', o, { g: 1.2 }); play('pot', o, { g: .8, when: .05 }); }
      else if (m === 'gear' || m === 'plastic' || m === 'click') { play('gear', o, { g: 1.2 }); if (m === 'gear') { play('spark', o, { g: .6, when: .1 }); play('plastic', o, { g: .8, when: .06 }); } }
      else { play('glass', o, { g: 1.4, rate: big ? .8 : 1 }); play('shards', o, { g: .9, when: .16 + R() * .1 }); }
      if (big) { play('glass', o, { g: 1.2, rate: .75, when: .04 }); play('shards', o, { g: .8, rate: .85, when: .35 }); play('body', o, { g: .9 }); } if (kind === 'tank') play('splat', o, { g: 1.2, rate: .6, when: .05 }); return; }
    if (m === 'china') { noise(o, .16, 'bandpass', 2300, 1, 0, 1); tone(o, 420, 210, .1, .4, 'triangle'); for (let i = 0; i < 9; i++) tone(o, 1100 + R() * 1900, 900 + R() * 900, .1 + R() * .12, .2, 'triangle', .02 + i * .045 * (1 + R())); }
    else if (m === 'metal') { for (const f of [310, 523, 847, 1290]) tone(o, f, f * .985, .9, .22, 'triangle'); noise(o, .1, 'highpass', 2500, .5); }
    else if (m === 'gear') { noise(o, .22, 'lowpass', 1800, .9); for (let i = 0; i < 6; i++) noise(o, .035, 'highpass', 4000, .6 * R(), .05 + i * .06); tone(o, 900, 60, .5, .25, 'sawtooth'); if (kind === 'tv' || kind === 'monitor') { noise(o, .4, 'highpass', 3400, .8, .03); for (let i = 0; i < 10; i++) tone(o, 2200 + R() * 3000, 2000, .2, .12, 'triangle', .04 + i * .05); } }
    else { noise(o, .32, 'highpass', 3400, .75); for (let i = 0; i < 9; i++) tone(o, 2300 + R() * 3600, 2100 + R() * 1500, .16 + R() * .25, .13, 'sine', i * .035 * (1 + R())); }
  }),
  thud: S((v, kind, p) => { // 跌落、互撞：麻雀「嗒嗒」、膠凳、鐵鑊、膠鴨各有各聲
    if (!spaced('thud', 45)) return; const m = MATTER[kind], g = Math.min(.8, v / 34), o = out(p, 6); if (bank.clack) { const q = { click: ['clack', 1.4], plastic: ['plastic', 1.1], metal: ['pot', 1], china: ['bowl', 1.05], glass: ['glasshit', 1.1], gear: ['plastic', .75] }[m]; if (m !== 'duck') { play(q ? q[0] : 'wood', o, { g: g * 1.5, rate: q ? q[1] : .8, wob: .25 }); return; } }
    if (m === 'click') tone(o, 2100 + R() * 700, 1600, .035, g * .7, 'triangle'); else if (m === 'plastic') { tone(o, 260 + R() * 60, 130, .09, g * .7, 'triangle'); noise(o, .05, 'bandpass', 1200, g * .5); } else if (m === 'metal') { for (const f of [480, 760, 1210]) tone(o, f, f * .98, .5, g * .25, 'triangle'); } else if (m === 'duck') { tone(o, 700, 1250, .09, g * .5, 'square'); tone(o, 1250, 640, .12, g * .4, 'square', .1); } else if (m === 'china' || m === 'glass') tone(o, m === 'china' ? 1300 : 2500, m === 'china' ? 1100 : 2300, .14, g * .35, 'triangle'); else { tone(o, 130, 52, .11, g * .8); noise(o, .05, 'lowpass', 600, g * .5); }
  }),
  step: S((who, p, run) => { const kind = vb(who); const o = out(p, 5), h = kind === 'gran' ? .6 : 1; if (play('step', o, { g: .8 * h * run, rate: kind === 'dad' ? .85 : 1.05 })) { play('flap', o, { g: .4 * h * run, rate: 1.5, when: .07 + R() * .02, dur: .12 }); return; } noise(o, .05, 'bandpass', kind === 'dad' ? 620 : 950, .5 * h * run, 0, 1.2); noise(o, .035, 'highpass', 2200, .28 * h * run, .055); tone(o, 105, 60, .06, .35 * h * run); }), // 拖鞋「啪噠」
  say: S((who, p, n, line, kind = vb(who)) => speak(who, p, line) || voice(out(p, 9), { mum: 262, dad: 128, gran: 205, girl: 345 }[kind] * vr(who), Math.min(13, n), { rate: kind === 'gran' ? .17 : .125, g: .55, wob: kind === 'gran' ? .07 : .025 })),
  scream: S((who, p, dur = .8, soft) => { const kind = vb(who); // 尖叫：高音拗上去再震落嚟
    if (bank.scream_f) { const o = out(p, 15), l = kind === 'dad' ? (soft ? 'yelp_m' : 'scream_m') : soft ? 'yelp_f' : kind === 'girl' ? (dur > 1.2 ? 'scream_f' : R() < .5 ? 'scream_g' : 'scream_f2') : R() < .6 ? 'scream_f' : 'scream_f2', k = { mum: 1, girl: 1.22, gran: .84, dad: 1 }[kind] * vr(who) * (l === 'scream_g' ? .8 : 1); play(l, o, { g: (soft ? 1.2 : 1.7) * (kind === 'dad' ? 1 : 1.35), rate: k, wob: .06 }); return; }
    const to = out(p, 13), f = (kind === 'girl' ? 980 : kind === 'dad' ? 420 : 740) * vr(who), t = now(), o = ac.createOscillator(), o2 = ac.createOscillator(), v = gain(0), a = filt('bandpass', f * 1.6, 1.6), b = filt('bandpass', 2900, 3), m = gain(1), vib = ac.createOscillator(), vd = gain(f * .05); o.type = o2.type = 'sawtooth'; vib.frequency.value = 9; vib.connect(vd); vd.connect(o.frequency); vd.connect(o2.frequency);
    for (const [q, k] of [[o, 1], [o2, 1.012]]) { q.frequency.setValueAtTime(f * .55 * k, t); q.frequency.exponentialRampToValueAtTime(f * (soft ? 1 : 1.35) * k, t + .09); q.frequency.exponentialRampToValueAtTime(f * (soft ? .35 : .9) * k, t + dur); q.connect(a); q.connect(b); }
    a.connect(m); b.connect(m); m.connect(v); v.connect(to); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(soft ? .25 : .5, t + .05); v.gain.setValueAtTime(soft ? .25 : .5, t + dur * .7); v.gain.exponentialRampToValueAtTime(.001, t + dur); for (const q of [o, o2, vib]) { q.start(t); q.stop(t + dur + .05); } }),
  thump: S((p) => { const o = out(p, 12); if (play('body', o, { g: 1.8, rate: .85 })) { play('cloth', o, { g: 1 }); play('wood', o, { g: .7, rate: .6, when: .05 }); return; } tone(o, 95, 32, .4, 1); noise(o, .16, 'lowpass', 420, 1); noise(o, .3, 'bandpass', 900, .3, .04); for (let i = 0; i < 4; i++) tone(o, 1500 + i * 260, 1500 + i * 260, .12, .09, 'sine', .35 + i * .11); }),
  skitter: S((k) => { if (spaced('skit', 42) && !play('tap', fx, { g: .1 + .13 * k, rate: 2.3 + R() * .9, dur: .045 })) noise(fx, .012, 'highpass', 3200 + R() * 2200, .05 + .07 * k, 0, 2); }),
  hop: S(() => { if (play('cloth', fx, { g: .5, rate: 2 })) { play('swish', fx, { g: .35, rate: 1.7 }); return; } tone(fx, 210, 620, .16, .2, 'square'); noise(fx, .05, 'highpass', 2400, .12); }),
  unlock: S(() => { if (play('unlock', fx, { g: 1, wob: 0 })) return; [523, 659, 784, 1047].forEach((f, i) => tone(fx, f, f, .2, .16, 'square', i * .085)); }),
  boo: S(() => { if (play('boo', fx, { g: .8 })) { play('chitter', fx, { g: .5 }); return; } tone(fx, 160, 150, .5, .3, 'sawtooth'); tone(fx, 226, 214, .5, .25, 'sawtooth'); }),
  level: S((n, up) => { if (bank.slap) { for (let i = 0; i < (up ? n : 1); i++) play('slap', fx, { g: up ? .8 + i * .12 : .4, rate: up ? .8 + i * .05 : .6, when: i * .13 }); if (up && n >= 3) play('boo', fx, { g: .5, when: n * .13 }); return; } for (let i = 0; i < (up ? n : 1); i++) { noise(fx, .07, 'lowpass', 1500, .5, i * .11); tone(fx, up ? 170 + i * 26 : 150, up ? 90 : 60, .1, .4, 'triangle', i * .11); } if (up) { tone(fx, 196 + n * 40, 196 + n * 40, .3, .16, 'square', n * .11); tone(fx, 185 + n * 40, 185 + n * 40, .3, .12, 'square', n * .11); } }), // 拖鞋啪啪聲
  pulse: S((n) => { if (play('heart', fx, { g: .5 + n * .16, rate: 1 + n * .05, wob: 0 })) return; tone(fx, 74, 44, .16, .3 + n * .05); if (n >= 5) tone(fx, 110, 104, .12, .12, 'sawtooth', .13); }),
  piano: S((n) => { const m = 53 + [0, 2, 4, 5, 7, 9, 11][n % 7] + 12 * (n / 7 | 0), f = 440 * 2 ** ((m - 69) / 12), i = m < 54 ? 0 : m < 66 ? 1 : 2; if (play('piano', fx, { i, g: .7, rate: 2 ** ((m - [48, 60, 72][i]) / 12), wob: 0 })) return; tone(fx, f, f, 1.1, .3, 'triangle'); tone(fx, f * 2, f * 2, .5, .08, 'sine'); }),
  // 噴氣、鬆動、跣腳、電單車、門鐘
  fizz: S((p, d) => { const o = out(p, 10); noise(o, d, 'highpass', 2600, .7); noise(o, d * .9, 'bandpass', 1400, .4, .03, 1); tone(o, 320, 760, d, .08, 'sawtooth'); }),
  creak: S((p) => { const o = out(p, 9); for (let i = 0; i < 4; i++) tone(o, 340 + R() * 160, 210 + R() * 60, .11, .16, 'sawtooth', i * .1); play('wood', o, { g: .7, rate: .7 }); }),
  slide: S((p) => { const o = out(p, 9); tone(o, 1500, 420, .22, .2, 'sine'); play('swish', o, { g: .8, rate: 1.5 }); }),
  bike: S((d) => { for (let i = 0; i < d * 13; i++) tone(fx, 78 + 34 * Math.min(1, i / 16) + (i % 2) * 9, 58, .075, .32, 'sawtooth', i / 13); noise(fx, d, 'lowpass', 420, .35); }),
  bell: S(() => { tone(fx, 988, 980, .55, .3, 'sine'); tone(fx, 784, 778, .9, .3, 'sine', .38); }),
  flash: S(() => { noise(fx, .05, 'highpass', 2600, .5); tone(fx, 2400, 1800, .04, .2, 'square'); noise(fx, .07, 'bandpass', 1500, .4, .09); }),
  pop: S((p) => { const o = out(p, 13); noise(o, .07, 'lowpass', 3200, 1.2); tone(o, 260, 60, .07, .7); }),
  // 婚宴：開樽、掌聲、進行曲、嘯叫、拍板
  cork: S((p) => { const o = out(p, 11); tone(o, 420, 1300, .05, .6); noise(o, .5, 'highpass', 3200, .35, .05, 1); }),
  clap: S((d = 2.4) => { for (let i = 0; i < d * 34; i++) noise(fx, .03 + R() * .02, 'bandpass', 1100 + R() * 1500, .16 + R() * .16, R() * d); }),
  fanfare: S(() => { [[0, 392, .16], [.18, 392, .16], [.36, 392, .16], [.54, 523, .5], [1.08, 466, .16], [1.26, 523, .7]].forEach(([w, f, d]) => { tone(fx, f, f, d, .15, 'square', w); tone(fx, f * 1.5, f * 1.5, d, .09, 'square', w); tone(fx, f / 2, f / 2, d, .16, 'sawtooth', w); }); }),
  march: S(() => { [[0, 392, .3], [.45, 523, .22], [.68, 523, .12], [.82, 523, .7]].forEach(([w, f, d]) => { for (const k of [1, 1.26, 1.5]) tone(fx, f * k, f * k, d, .1, 'triangle', w); }); }),
  howl: S((d = 1.1) => { tone(fx, 1900, 2850, d, .16, 'sine'); tone(fx, 1912, 2880, d, .1, 'sawtooth', .02); }),
  tap: S((on) => tone(fx, on ? 1500 : 900, on ? 900 : 500, .05, .14, 'triangle')),
  dash: S(() => play('swish', fx, { g: .7, rate: 1.4 }) || noise(fx, .12, 'highpass', 1800, .2)), munch: S(() => noise(fx, .05, 'bandpass', 900, .25)), land: S(() => tone(fx, 900, 500, .03, .08, 'triangle')),
  splat: S(() => { if (play('splat', fx, { g: 1.3 })) { play('crunch', fx, { g: 1.1, rate: 1.4 }); play('slap', fx, { g: 1.2, rate: .8 }); return; } noise(fx, .2, 'lowpass', 700, 1); tone(fx, 300, 40, .4, .4, 'sawtooth'); }),
  gong: S(() => { if (play('gong', fx, { g: 1.1, wob: 0 })) return; for (const f of [110, 164, 221, 333]) tone(fx, f, f * .97, 1.8, .22); }),
  // v1.1：落蛋、蛋郁、爆蛋、細曱甴彈起、掃把
  lay: S((p) => { const o = out(p, 8); tone(o, 300, 120, .16, .35, 'sine'); tone(o, 520, 760, .08, .2, 'sine', .14); }),
  tick: S((p, k) => { const o = out(p, 9); noise(o, .03, 'bandpass', 900 + k * 1400, .5); tone(o, 180 + k * 260, 150, .05, .22, 'triangle'); }),
  hatch: S((p) => { const o = out(p, 14); noise(o, .1, 'lowpass', 2600, 1.1); tone(o, 340, 70, .1, .6); for (let i = 0; i < 9; i++) tone(o, 900 + R() * 900, 1500 + R() * 900, .06, .12, 'square', .08 + i * .055); if (play('chitter', fx, { g: .8, rate: 1.5 })) return; }),
  pip: S((p) => { if (!spaced('pip', 70)) return; const o = out(p, 6); tone(o, 760 + R() * 300, 1500, .06, .14, 'square'); }),
  sweep: S((p) => { const o = out(p, 8); noise(o, .3, 'highpass', 1800, .35, .08); noise(o, .24, 'highpass', 2200, .3, .4); }),
  cash: S(() => { if (!spaced('cash', 90)) return; if (play('coin', fx, { g: .55, rate: 1.2 })) return; tone(fx, 1300, 1300, .08, .1, 'square'); tone(fx, 1900, 1900, .25, .1, 'square', .08); })
};
// 測試用：量度每個聲源而家嘅實際音量
export function probe() { if (!ac) return null; const o = {}; for (const k in loops) { const s = loops[k]; if (!s.an) { s.an = ac.createAnalyser(); s.an.fftSize = 8192; s.pan.connect(s.an); o[k] = 0; continue; } const d = new Float32Array(8192); s.an.getFloatTimeDomainData(d); o[k] = +Math.sqrt(d.reduce((a, v) => a + v * v, 0) / 8192).toFixed(4); } return { state: ac.state, o }; }
export const nodes = () => ({ ac, master, loops });
