// 水飯台：跟囚室時鐘排節目。有廣東話發聲就真係講，冇就用字幕加收音機講嘢聲
import { IDLE } from './fitline.js';
import * as snd from './audio.js';
import { WHO, JINGLE, OPEN, NEWS, JOKE, TRAFFIC, AD, LETTER, SONG, AFTER, sayDate, sayTime, part, weather } from './scripts.js';
export const CH = ['水飯一台', '水飯二台（音樂）', '水飯三台（健身）', '沙沙聲'];
const bags = {}; const draw = (k, a) => { let b = bags[k]; if (!b || !b.length) { b = bags[k] = a.map((_, i) => i).sort(() => Math.random() - .5); if (b.length > 1 && b[b.length - 1] === bags[k + '_']) b.unshift(b.pop()); } return a[bags[k + '_'] = b.pop()]; };
const cut = t => { const o = []; for (const s of t.match(/[^。！？]+[。！？]*/g) || [t]) { if (o.length && (o[o.length - 1] + s).length <= 30) o[o.length - 1] += s; else o.push(s); } return o; };
export function buildRadio(show, clock) {
  let on = false, ch = 0, q = [], cur = null, held = false, turn = 0, armed = false, uid = 0, voices = null, quiet = false, seq = 0; const syn = window.speechSynthesis;
  function pick() { let v = []; try { v = syn ? syn.getVoices().filter(x => /^(zh[-_]hk|yue)/i.test(x.lang) || /cantonese|粵語|粤语|sin-?ji/i.test(x.name)) : []; } catch { } if (!v.length) return null; const man = v.find(x => /danny|wan ?lung|male(?!.*fe)|aasing/i.test(x.name) && !/female/i.test(x.name)), girl = v.find(x => x !== man) || v[0]; return { host: man || v[0], news: girl, ad: girl, solo: !man }; } try { syn && syn.addEventListener && syn.addEventListener('voiceschanged', () => { voices = pick(); }); } catch { }
  const say = (who, t, tag) => { for (const s of cut(t)) q.push({ who, s, tag }); }, fx = (f, gap) => q.push({ f, gap }), J = () => say('host', draw('jg', JINGLE));
  // ---------- 節目 ----------
  const P = {
    time() { q.push({ who: 'host', live: () => '香港時間，' + sayTime(clock().hour) + '。' }); },
    news(n = 3) { fx(snd.newsSting, 2.3); say('news', '水飯台假新聞，由假釋小姐報道。全部都係假，請唔好轉發。', '假新聞'); for (let i = 0; i < n; i++) { say('news', draw('n', NEWS), '假新聞'); q.push({ gap: .5 }); } say('news', '假新聞報道完畢。真嗰啲，通常仲離譜。', '假新聞'); },
    weather() { weather(clock().hour).forEach(t => say('host', t, '虛構天氣')); },
    joke() { const [a, b] = draw('j', JOKE); say('host', draw('ji', ['輪到講笑話，唔好笑可以寫信嚟投訴。', '講個笑話畀你聽，笑唔笑由你，你有嘅係時間。', '笑話時間。職員話笑得太大聲要記名，所以我講得普通啲。'])); say('host', a); q.push({ gap: .7 }); say('host', b); fx(snd.tish, 1.6); },
    traffic() { say('host', '交通消息。' + draw('t', TRAFFIC)); }, ad() { fx(snd.chime, .9); say('ad', draw('a', AD)); q.push({ gap: .5 }); }, letter() { const [a, b] = draw('l', LETTER); say('host', '聽眾來信時間。'); say('host', a); q.push({ gap: .5 }); say('host', b); },
    song(s = 34) { const [n, by] = draw('s', SONG); say('host', `跟住送上${by}嘅${n}。`); q.push({ song: s, name: `${n}　${by}` }); if (Math.random() < .6) say('host', draw('af', AFTER)); }, jingle() { fx(snd.chime, .9); J(); }
  };
  const LOOP = ['joke', 'song', 'traffic', 'joke', 'ad', 'weather', 'letter', 'song', 'news', 'joke', 'ad', 'song', 'jingle', 'joke', 'traffic', 'letter'];
  function fill() { if (ch === 3) return; if (ch === 2) { if (quiet) return; say('fit', draw('fi', IDLE)); q.push({ gap: .6 }); q.push({ song: 40, name: '健身台　休息音樂' }); return; } if (ch === 1) { P.song(52); if (turn++ % 3 === 2) { P.time(); J(); } return; } const k = LOOP[turn++ % LOOP.length]; if (turn % 5 === 0) P.time(); k === 'news' ? P.news(2) : P[k](); }
  function hello() { if (ch === 2) { fx(snd.chime, .9); return; } const h = clock().hour; fx(snd.chime, .9); say('host', `呢度係${ch ? '水飯二台，少講嘢，多唱歌' : '水飯一台'}。`); P.time(); if (!ch) { say('host', sayDate() + '。' + draw('o' + part(h), OPEN[part(h)])); } turn = 0; }
  // ---------- 播放 ----------
  function hush() { uid++; try { syn && syn.cancel(); } catch { } snd.songStop(); cur = null; show(null); }
  function next() {
    if (!q.length) fill(); const it = q.shift(); if (!it) { show(null); return; } const id = ++uid; cur = { it, t: 0, T: it.gap || .3, m: 0 }; if (it.f) { it.f(); show(null); return; } if (it.song) { cur.T = it.song; snd.song(it.song); show({ who: '♪', s: it.name }); return; } if (it.live) it.s = it.live(); if (!it.s) return;
    const n = it.s.length; if (it.mute) show(null); else show({ who: WHO[it.who] + (it.tag ? `（${it.tag}）` : ''), s: it.s }); voices ||= pick(); cur.T = .45 + n * .205; if (voices) { try { const u = new SpeechSynthesisUtterance(it.s), v = voices[it.who] || voices.host; u.voice = v; u.lang = v.lang; u.rate = it.who === 'news' ? 1.12 : it.who === 'ad' ? 1.18 : it.who === 'fit' ? 1.14 : 1.04; u.pitch = it.who === 'host' && voices.solo ? .72 : it.who === 'ad' ? 1.25 : 1; u.volume = .95; const done = () => { if (id === uid && cur) { cur.T = cur.t + .22; cur.tts = 0; } }; u.onend = done; u.onerror = e => { if (id !== uid) return; if (e.error === 'canceled' || e.error === 'interrupted') return done(); voices = null; if (cur) { cur.tts = 0; } }; cur.tts = 1; cur.T = 4 + n * .55; syn.resume && syn.resume(); syn.speak(u); } catch { cur.tts = 0; } }
  }
  function top(rem) { hush(); q = []; const k = Math.floor(rem); for (let i = Math.min(5, k); i >= 0; i--) snd.pip(rem - i, i === 0); q.push({ gap: rem + .95 }); q.push({ who: 'host', live: () => '香港時間，' + sayTime(clock().hour) + '。' }); if (!ch) { q.push({ gap: .4 }); P.news(3); P.weather(); turn = 0; } }
  function step(d) {
    if (!on || held || d <= 0) return; const { hour, speed } = clock(); snd.radioHiss(ch === 3 ? .30 : .045); if (ch < 2) { const rem = (1 - hour % 1) * 3600 / speed; if (rem < 5.4 && !armed && speed <= 10) { armed = true; top(rem); show({ who: '報時', s: '嘟、嘟、嘟、嘟、嘟、嘟──' }); cur = { it: q.shift(), t: 0, T: 0, m: 0 }; cur.T = cur.it.gap; } else if (rem < 1 && !armed && speed > 10) { armed = true; snd.pip(0, true); } else if (rem > 8) armed = false; }
    if (!cur) { next(); return; } cur.t += d; if (cur.it.s && !cur.tts) { cur.m -= d; if (cur.m <= 0 && cur.t < cur.T - .35) { cur.m = .085 + Math.random() * .10; snd.voice(cur.it.who === 'fit' ? 'host' : cur.it.who); } } if (cur.t >= cur.T) { if (cur.tts) { try { syn.cancel(); } catch { } } cur = null; next(); }
  }
  return {
    step, get on() { return on; }, get ch() { return ch; }, get cur() { return cur && cur.it; }, get voice() { return !!(voices ||= pick()); }, P, get q() { return q; },
    power(v) { if (v === on) return; on = v; seq++; quiet = false; snd.radio(v); hush(); q = []; if (v) { armed = false; if (ch < 3) hello(); } },
    tune() { ch = (ch + 1) % 4; seq++; quiet = false; hush(); q = []; snd.sweep(); if (on && ch < 3) { q.push({ gap: .8 }); hello(); } return CH[ch]; },
    get seq() { return seq; }, get idle() { return !cur && !q.length; }, get quiet() { return quiet; }, set quiet(v) { quiet = v; if (v) { q = q.filter(i => i.f || i.who === 'fit'); } }, cut() { hush(); q = []; }, tell(s) { say('fit', s); }, shout(s) { if (cur && cur.it.mute) hush(); if (cur || q.length) return; q.push({ who: 'fit', s, mute: 1 }); next(); },
    hold(v) { if (v === held) return; held = v; if (!on) return; if (v) { if (cur && cur.it.s) q.unshift(cur.it); else if (cur && cur.it.song) q.unshift({ song: Math.max(6, cur.T - cur.t), name: cur.it.name }); hush(); snd.radioDuck(true); } else snd.radioDuck(false); }
  };
}
