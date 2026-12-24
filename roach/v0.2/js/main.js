import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG } from './config.js';
import { groups, buildRoom, sweep, pushOut, fan, foam, clockHands, lights } from './room.js';
import { buildRoach, crawl, airborne, glide, hiding, onSurface, R as RR } from './roach.js';
import { art, artURL, face } from './art.js';
import { mat, LITE } from './kit.js';
import { stick, isTouch, setupTouch } from './touch.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { tvTick, tvNews, tvState, pcTick } from './tv.js';
import { ROOMS, DOORS, roomOf, blocked, findPath } from './nav.js';
import { Items, items, shards, shoes, pushItem } from './items.js';
import { Person, NAMES } from './people.js';
import { initAudio, setVolume, buzz, sfx, updateAudio, hushAudio, probe } from './audio.js';

const $ = (i) => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), money = (n) => 'HK$' + n.toLocaleString('en-HK');
const debug = new URLSearchParams(location.search).has('debug');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('roach-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('roach-' + k, JSON.stringify(v)); } catch { /* 存唔到都照玩 */ } } };

let gl;
try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch { $('lead').textContent = '你個瀏覽器開唔到 3D 畫面（WebGL）。請開啟硬件加速，或者換 Chrome／Edge 再試。'; $('start').hidden = true; throw new Error('no webgl'); }
gl.shadowMap.enabled = true; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
const scene = new T.Scene(); scene.background = new T.Color(0x1a120c); { const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; p.dispose(); }
const cam = new T.PerspectiveCamera(68, 1, .1, 120);
let quality = LITE ? 1.5 : 2, wide = 68; // 流暢度唔夠會自動降低解像度
const resize = () => { gl.setPixelRatio(Math.min(devicePixelRatio, quality)); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; wide = cam.aspect < 1 ? 86 : 68; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350)); resize();
$('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); $('lead').textContent = '部機記憶體唔夠，畫面停咗。閂咗其他分頁，再重新載入呢頁。'; });

const world = new C.World({ gravity: new C.Vec3(0, -CFG.gravity, 0), allowSleep: true }); world.broadphase = new C.SAPBroadphase(world); world.solver.iterations = 8;
const ground = new C.Material(), stuff = new C.Material();
world.addContactMaterial(new C.ContactMaterial(ground, stuff, { friction: .45, restitution: .25 })); world.addContactMaterial(new C.ContactMaterial(stuff, stuff, { friction: .35, restitution: .3 }));
buildRoom(scene, world, ground);

// ---------- 曱甴 ----------
const flyG = buildRoach(); scene.add(flyG);
const spot = new T.Mesh(new T.CircleGeometry(.4, 18), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); scene.add(spot); // 高度影
const HOME = V(15.6, RR, -16.4), fly = { pos: V(), vel: V(), normal: V(0, 1, 0), dir: V(0, 0, -1), on: true, landed: true, time: 0, safeAt: HOME.clone(), head: V(-1, 0, 1) };
const puffs = []; const puffM = mat(0xfff5dc);
const puff = (p) => { for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(.22, 0), puffM); m.position.copy(p); scene.add(m); puffs.push({ m, v: V((Math.random() - .5) * 12, Math.random() * 6, (Math.random() - .5) * 12), t: .4 }); } };

// ---------- 局面 ----------
let state = 'menu', yaw = 0, pitch = 0, G = {}, shake = 0, freeze = 0, sayUntil = 0, locked = false, fallback = false, edge = 0, show = null;
const keys = new Set(), opt = store.get('opt', { sens: 1, vol: .6, inv: false }); if (!CFG.diff[opt.diff]) opt.diff = 'easy';
const bestKey = (d) => 'best-v' + CFG.scoreVersion + (d === 'easy' ? '' : '-' + d); // 三級紀錄分開計
const sys = new Items(scene, world, stuff, damage);
let actor = null, speaker = null; // 最近出手嗰個、講緊嘢嗰個
const hooks = { say, killed, shake: (v) => { shake = Math.max(shake, v); }, puff, actor: (p) => { actor = p; }, people: () => here, scared, felled, gone, hidden: () => fly.hid, flying: () => fly.wing > 0, ambush: () => !fly.hid && fly.out < 2.5, area: (p) => ROOMS[Math.max(0, roomOf(p.pos.x, p.pos.z))], diff: () => CFG.diff[G.diff] || CFG.diff.easy };
const crew = Object.fromEntries(['mum', 'girl'].map((k) => [k, new Person(k, scene, world, stuff, sys, hooks)])); let here = [];
function cast() { here = [crew.mum]; crew.mum.enter(true); crew.girl.enter(false); crew.girl.dest = crew.mum.dest = null; actor = here[0]; whoHud(); }
function whoHud() { $('who').innerHTML = here.map((p) => `<label>${p.name} <i><u></u></i><span></span></label>`).join(''); }

function reset() {
  G = { diff: opt.diff, score: 0, time: CFG.round, lives: CFG.lives, scare: 0, fuel: 0, downs: 0, level: 0, bill: new Map(), bonus: 0, chain: null, t: 0 };
  sys.reset(); cast(); show = { phase: 'wait', t: 0 }; foam.visible = false; bathLight(false); spawnFly(); fly.time = 0; freeze = 0; $('feed').textContent = ''; $('toast').className = ''; hud(true);
}
function spawnFly() { fly.pos.copy(HOME); fly.vel.set(0, 0, 0); fly.normal.set(0, 1, 0); yaw = 2.36; pitch = -.2; Object.assign(fly, { on: true, landed: true, dead: false, safe: 2.5, dash: 0, cool: 0, respawn: 0, wing: 0, hid: false, out: 99, rest: false }); flyG.visible = true; fly.safeAt.copy(fly.pos); flyG.scale.setScalar(1.15); camN.set(0, 1, 0); }
// ---------- 驚嚇度、能力 ----------
function scared(p, v, why) {
  if (state !== 'play' || v <= 0) return; const C = CFG.roach, was = G.scare; G.scare += v; if (why !== 'show') sfx.boo(); feed(`${p.name}${{ far: '見到你', feet: '腳邊有嘢', face: '貼面見到你', pop: '俾你嚇餐死', near: '見到人暈低', show: '同你對望咗' }[why] || '嚇親'}　驚嚇 +${v}`);
  if (was < C.needJump && G.scare >= C.needJump) unlock('jump', '識跳喇！', isTouch() ? '撳「跳」跳上枱面' : '撳 Space 跳上枱面');
  if (was < C.needFly && G.scare >= C.needFly) { G.fuel = 1; setTimeout(() => state === 'play' && unlock('fly', '識飛喇！', isTouch() ? '跳起之後再撳一次就飛，飛中人會暈低' : '跳起之後再撳 Space 就飛，飛中人會暈低'), was < C.needJump ? 2600 : 0); }
  else if (G.scare >= C.needFly && fly.wing <= 0) G.fuel = Math.min(1, G.fuel + v / C.refill);
}
let cardT; function unlock(k, h, s) { sfx.unlock(); $('toast').className = ''; $('card').innerHTML = `${art(k)}<div><b>${h}</b><span>${s}</span></div>`; $('card').className = 'on'; clearTimeout(cardT); cardT = setTimeout(() => { $('card').className = ''; }, 3400); }
function felled(p, seg) { // 有人冧低：旁邊嘅人會俾佢壓埋，見到嘅人會更驚
  G.downs++; toast(`${p.name}暈咗！`, 1500); const q = V();
  for (const o of here) if (o !== p) { const m = o.pos.clone().setY(6), v = o.pos.clone().sub(p.pos), l = v.length() || 1, on = (e, r) => l < r && v.dot(e) / l > .5; if (seg.closestPointToPoint(m, true, q).distanceTo(m) < 5 || on(p.fall, 11) || on(p.push, 7.5)) { if (o.faint(v.setY(0))) toast('冧骨牌！', 1600); } else if (roomOf(o.pos.x, o.pos.z) === roomOf(p.pos.x, p.pos.z)) o.shock(25, 'near'); }
}
function gone(p) { p.enter(false); here = here.filter((o) => o !== p); if (actor === p) actor = here[0]; whoHud(); if (show.phase !== 'done') show.phase = 'done'; bathLight(false); }
function bathLight(on) { if (G.bath !== on) { G.bath = on; if (state === 'play') sfx.tap(on); } }
// ---------- 阿女廁所嗰幕 ----------
const MIRROR = { x0: -32.4, x1: -26.6, y0: 10.9, y1: 17.8, z: -17.2 };
function stepShow(dt) { // 回傳 true = 定住其他嘢，淨係做戲
  const g = crew.girl, S = show; S.t += dt;
  if (S.phase === 'wait' && G.t > CFG.show.at) { S.phase = 'walk'; S.t = 0; g.enter(true, 0); g.state = 'home'; g.sit = 0; g.sleepy = true; g.pos.set(-5.25, 0, 15.8); g.yaw = 0; g.stay = g.rest0 = 1e9; g.dest = V(-5.25, 0, 15.8); g.tip.copy(g.shoulder(1)).add(V(1, 0, 0)); here.push(g); whoHud(); toast('阿女要刷牙瞓覺\n去廁所塊鏡度等佢！', 3200); }
  else if (S.phase === 'walk') { if (roomOf(g.pos.x, g.pos.z) === 3) bathLight(true); if (g.state === 'busy') { S.phase = 'brush'; S.t = 0; S.on = S.peek = 0; g.stay = g.rest0 = 1e9; } else if (g.state === 'faint') { S.phase = 'done'; bathLight(false); } }
  else if (S.phase === 'brush') {
    if (g.state !== 'busy') { S.phase = 'done'; return false; } // 中途俾佢見到
    const p = fly.pos, at0 = !fly.dead && p.z < MIRROR.z + 1 && p.x > MIRROR.x0 && p.x < MIRROR.x1 && p.y > MIRROR.y0 && p.y < MIRROR.y1; S.on = at0 ? S.on + dt : 0;
    // 佢半瞓半醒：喺洗手盆附近流連太耐先會提早發現你
    S.peek = !at0 && !fly.dead && !fly.hid && p.z < g.pos.z - .5 && p.y > 7 && p.distanceTo(g.headAt()) < 6.5 ? S.peek + dt : Math.max(0, S.peek - dt); if (S.peek > 1.6) { g.sleepy = false; g.shock(40, 'face'); S.phase = 'done'; return false; }
    if (S.on > .25) { S.phase = 'stare'; S.t = 0; g.sleepy = false; g.state = 'stare'; g.hands[0].visible = true; fly.vel.set(0, 0, 0); fly.dash = 0; fly.wing = 0; g.say('stare', true); $('hud').classList.add('cine'); if (p.distanceTo(V(-29.5, 14.4, p.z)) > 0) S.a = p.clone(); }
    else if (S.t > CFG.show.wait) { S.phase = 'done'; g.begin('leave'); g.say('bye', true); }
  }
  else if (S.phase === 'stare') {
    fly.safe = Math.max(fly.safe, .1); fly.pos.lerp(V(-29.5, 14.3, MIRROR.z + RR), 1 - Math.exp(-5 * dt)); fly.normal.set(0, 0, 1); fly.on = true; g.gape = S.t > 1.15 ? 1.4 : .3;
    if (S.t > 1.15 && !S.yelled) { S.yelled = true; g.say('scream', true); sfx.scream('girl', g.headAt(), 1.5); shake = .7; g.flail = 1; scared(g, CFG.show.bonus, 'show'); g.scare = 100; tvNews('最新消息：有女子刷牙期間目擊曱甴，全家震驚！　　'); }
    if (S.yelled) { g.flail = 1; if (S.t < 2.3) for (let i = 0; i < 2; i++) froth(g.headAt().add(V(0, -.7, -1.5))); if (S.t > 1.5) foam.visible = true; if (S.t > 1.45 && !S.swept) { S.swept = true; actor = g; for (const it of items) { const q = it.mesh.position; if (!it.dead && q.x > -33.5 && q.x < -26 && q.z < -13.6 && q.y > 7) sys.strike(it, V((q.x > -29.5 ? 1 : -1) * (6 + Math.random() * 7), 5 + Math.random() * 5, 9 + Math.random() * 8), 0); } } }
    if (S.t > 2.7) { S.phase = 'after'; S.t = 0; g.gape = 0; g.begin('crazy'); fly.safe = 1.6; $('hud').classList.remove('cine'); yaw = Math.PI; pitch = -.1; const m = crew.mum; if (here.includes(m) && m.state !== 'faint') { m.dest = V(-21.4, 0, -11.7); m.go('come'); m.say('come', true); } }
    return true;
  }
  else if (S.phase === 'after' && S.t > 25) { S.phase = 'done'; }
  if (S.phase === 'done' && here.includes(g) && g.state === 'busy') g.begin('leave');
  return false;
}
function froth(p) { const m = new T.Mesh(new T.IcosahedronGeometry(.13 + Math.random() * .12, 1), frothM); m.position.copy(p); scene.add(m); puffs.push({ m, v: V((Math.random() - .5) * 9, Math.random() * 5 - 1, -9 - Math.random() * 7), t: .4 }); }
const frothM = mat(0xffffff, { roughness: .3 });
function damage(it, gain, broke) {
  G.score += gain; const id = it.kind + (broke ? '' : '-d'), key = `${it.k.name}${broke ? '' : '（跌親）'}`;
  if (broke && it.paid0) { const o = G.bill.get(it.kind + '-d'); if (o) { o.n--; o.sum -= it.paid0; if (!o.n) G.bill.delete(it.kind + '-d'); } gain += it.paid0; }
  const l = G.bill.get(id) || { name: key, n: 0, sum: 0 }; l.n++; l.sum += gain; G.bill.set(id, l); if (!broke) it.paid0 = gain;
  if (broke || gain >= 10) feed(`${it.k.name} ${broke ? '爛咗' : '跌咗'}　+${money(gain)}`);
  const who = actor || here[0];
  if (!broke) return; sfx.cash(); if (it.k.price >= 150 && it.kind !== 'tv') tvNews(`最新消息：${it.k.name}證實打爛，損失 ${money(it.k.price)}！　　${who.name}：唔關我事，係隻曱甴！　　`);
  if (!G.chain) G.chain = { t: CFG.comboWindow, n: 0, sum: 0 }; G.chain.n++; G.chain.sum += gain;
  if (it.kind === 'statue') { freeze = 1; sfx.gong(); toast(CFG.statue === 'cat' ? '招財貓爛咗！' : '有怪莫怪！', 2200); who.say(CFG.statue === 'cat' ? 'cat' : 'statue', true); }
  else if (it.kind === 'tv') { toast('電視冇咗！', 1800); who.say('tv', true); } else who.say('broke', gain >= 200);
}
function flushChain() { const c = G.chain; if (!c) return; G.chain = null; if (c.n >= CFG.comboCount) { const b = Math.round(c.sum * CFG.comboBonus); G.score += b; G.bonus += b; toast(`連環破壞 ×${c.n}　+${money(b)}`, 1500); } }
function killed(why) {
  if (fly.dead || fly.safe > 0 || state !== 'play') return; fly.dead = true; fly.wing = 0; fly.on = false; G.lives--; fly.respawn = 1.7; sfx.splat(); shake = .8; if (isTouch()) navigator.vibrate?.(90); flyG.scale.set(1.8, .12, 1.8);
  toast({ swat: '啪！', shoe: '拖鞋爆頭！', thing: '俾嘢掟中！' }[why] || '啪！', 1300); if (G.lives <= 0) fly.respawn = 1.3;
}
let toastT; function toast(s, ms) { $('toast').textContent = s; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, ms); }
function feed(s) { const d = document.createElement('div'); d.textContent = s; $('feed').append(d); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
function say(s, p) { speaker = p; $('speech').textContent = s; sayUntil = performance.now() + 2400; }

function finish() {
  flushChain(); state = 'end'; letGo(); document.exitPointerLock?.(); buzz(0, 0); hushAudio(); $('hud').hidden = $('touch').hidden = true;
  const k = bestKey(G.diff), old = store.get(k, 0), best = Math.max(old, G.score); store.set(k, best);
  $('hud').classList.remove('cine'); $('card').className = ''; const rows = [...G.bill.values()].sort((a, b) => b.sum - a.sum).map((l) => `<tr><td>${l.name}</td><td>×${l.n}</td><td>${money(l.sum)}</td></tr>`);
  if (G.bonus) rows.push(`<tr><td>連環破壞獎金</td><td></td><td>${money(G.bonus)}</td></tr>`);
  $('receipt').innerHTML = `<h2>${art(G.lives > 0 ? 'rich' : 'ko', 'mini')}執屋帳單</h2><p>${G.lives > 0 ? '時間到，曱甴全身而退' : '曱甴陣亡，人類慘勝'}<br>難度：${CFG.diff[G.diff].name}　驚嚇度 ${G.scare}　嚇暈 ${G.downs} 次</p><div class="rows"><table>${rows.join('') || '<tr><td>乜都冇爛，間屋企理過開局</td></tr>'}</table><div id="more" hidden></div></div><div id="total"><span>破壞總值</span><b>${money(G.score)}</b></div><p>${G.score > old && G.score ? '新紀錄！' : '最高紀錄 ' + money(best)}</p><button id="again">再玩一局${isTouch() ? '' : '（R）'}</button><button id="home">返主頁轉難度</button>`; $('home').onclick = () => { state = 'menu'; $('end').hidden = true; $('menu').hidden = false; $('start').textContent = '出嚟嚇人'; $('lead').textContent = lead0; drawDiff(); };
  $('again').onclick = play; $('end').hidden = false; menuBest(); $('receipt').scrollTop = 0; $('receipt').querySelector('.rows').onscroll = () => moreRows(false); moreRows();
}
// 明細未睇晒就喺底部寫明仲有幾多項，撳一下會捲落去
function moreRows(fit = true) {
  const box = $('receipt').querySelector('.rows'), m = $('more'); if (!box || state !== 'end') return;
  const R = (e) => e.getBoundingClientRect(), rows = [...box.querySelectorAll('tr')];
  const cut = () => rows.some((r) => R(r).bottom > R(box).bottom + 2);
  if (!m.textContent) m.textContent = '↓';
  if (fit) { // 由頂計起，框高啱啱好停喺行與行之間，唔會有半行俾提示遮住
    const st = box.scrollTop; box.style.height = ''; m.hidden = true; box.scrollTop = 0;
    if (cut()) {
      m.hidden = false; const top = R(box).top, lim = R(box).bottom - R(m).height + 1, k = rows.filter((r) => R(r).bottom <= lim);
      if (k.length) box.style.height = `${R(k[k.length - 1]).bottom - top + R(m).height}px`;
    }
    box.scrollTop = st;
  }
  m.hidden = !cut(); if (m.hidden) return;
  const y = R(m).top; m.textContent = `↓ 仲有 ${rows.filter((r) => (R(r).top + R(r).bottom) / 2 > y).length} 項`;
  m.onclick = () => box.scrollBy({ top: box.clientHeight * .7, behavior: 'smooth' });
}
addEventListener('resize', () => requestAnimationFrame(() => moreRows()));
const lead0 = $('lead').textContent;
function menuBest() { const b = store.get(bestKey(opt.diff), 0); $('best').textContent = b ? `「${CFG.diff[opt.diff].name}」最高紀錄：${money(b)}` : ''; }
function drawDiff() { const lockd = state === 'pause'; for (const r of document.querySelectorAll('[name=diff]')) { r.checked = r.value === (lockd ? G.diff : opt.diff); r.disabled = lockd; } $('difftip').textContent = lockd ? '玩緊唔轉得難度，完咗呢局先。' : CFG.diff[opt.diff].tip; menuBest(); }
for (const r of document.querySelectorAll('[name=diff]')) r.onchange = () => { opt.diff = r.value; store.set('opt', opt); drawDiff(); };

// ---------- 輸入 ----------
async function lock() {
  if (isTouch()) { if (screen.orientation?.lock && !document.fullscreenElement) try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { /* iPhone 冇全螢幕，照玩 */ } return; }
  if (document.pointerLockElement) return; try { await $('view').requestPointerLock(); } catch { fallback = true; } }
function play() { initAudio(); setVolume(opt.mute ? 0 : opt.vol); const fresh = state !== 'pause'; if (fresh) reset(); state = 'play'; if (fresh) toast(`夜晚，屋企仲開住燈\n阿媽喺${here[0].spot.where}${here[0].spot.label}`, 3200); if (fresh) hints(); keys.clear(); $('menu').hidden = $('end').hidden = true; $('hud').hidden = $('touch').hidden = false; $('start').blur(); lock(); }
function pause() { if (state !== 'play') return; state = 'pause'; letGo(); buzz(0, 0); hushAudio(); $('menu').hidden = false; $('hud').hidden = $('touch').hidden = true; $('lead').textContent = '暫停咗。佢哋唞緊氣。'; $('start').textContent = '繼續'; drawDiff(); }
$('start').onclick = play;
document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked) fallback = false; else if (was) pause(); });
document.addEventListener('pointerlockerror', () => { fallback = true; });
addEventListener('blur', () => { keys.clear(); if (!debug && !isTouch()) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const turn = (dx, dy, s) => { yaw -= dx * s; pitch = clamp(pitch - dy * s * (opt.inv ? -1 : 1), -1.45, 1.45); };
const letGo = setupTouch({ playing: () => state === 'play', look: (x, y) => turn(x, y, .0062 * opt.sens), dash, land: hop, pause, mute: () => setMute(!opt.mute), used: (k) => { if (k === 'rot') { opt.norot = true; store.set('opt', opt); $('brot').hidden = true; } else $('hint' + k).classList.remove('on'); } });
function setMute(m) { opt.mute = m; store.set('opt', opt); setVolume(m ? 0 : opt.vol); $('mute').checked = m; $('bmute').setAttribute('aria-pressed', m); }
let hintT; function hints() { if (!isTouch()) return; $('brot').hidden = !!opt.norot; for (const k of ['l', 'r']) $('hint' + k).classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => { for (const k of ['l', 'r']) $('hint' + k).classList.remove('on'); }, 6000); }
addEventListener('mousemove', (e) => {
  if (state !== 'play' || isTouch()) return; if (!locked) { const u = e.clientX / innerWidth; edge = u < .12 ? 1 - u / .12 : u > .88 ? -(u - .88) / .12 : 0; }
  const s = CFG.roach.sens * opt.sens, m = 160; turn(clamp(e.movementX, -m, m), clamp(e.movementY, -m, m), s);
});
addEventListener('mousedown', (e) => { if (state !== 'play' || e.button || isTouch()) return; if (!locked) lock(); dash(); });
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) return setMute(!opt.mute);
  if (e.code === 'KeyR' && state === 'end') return play(); if (state !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape') return pause(); if (e.repeat) return;
  keys.add(e.code); if (e.code === 'Space' && fly.wing <= 0) hop(); else if (e.code === 'KeyE' && fly.wing > 0) hop();
});
addEventListener('keyup', (e) => keys.delete(e.code));
$('sens').value = opt.sens; $('vol').value = opt.vol; $('inv').checked = opt.inv; setMute(!!opt.mute); $('mute').onchange = (e) => setMute(e.target.checked);
$('sens').oninput = (e) => { opt.sens = +e.target.value; store.set('opt', opt); }; $('vol').oninput = (e) => { opt.vol = +e.target.value; setMute(false); }; $('inv').onchange = (e) => { opt.inv = e.target.checked; store.set('opt', opt); };

// ---------- 爬、跳、飛 ----------
const ray = new T.Raycaster();
const look = () => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), ahead = () => V(-Math.sin(yaw), 0, -Math.cos(yaw));
function wish(f) { const r = V(Math.cos(yaw), 0, -Math.sin(yaw)), d = V(), k = (a) => keys.has(a) ? 1 : 0; d.addScaledVector(f, k('KeyW') - k('KeyS') + stick.y).addScaledVector(r, k('KeyD') - k('KeyA') + stick.x); return d.lengthSq() > 1 ? d.normalize() : d; }
function dash() { if (fly.dead || fly.cool > 0 || fly.wing > 0 || !fly.on || show.phase === 'stare') return; const d = wish(ahead()); if (d.lengthSq() < .01) d.copy(ahead()); fly.dir.copy(d.normalize()); fly.dash = CFG.roach.dashTime; fly.cool = CFG.roach.dashCool; sfx.dash(); }
// 一個掣三個用途：企穩 → 跳；半空 → 飛；飛緊 → 落地
function hop() {
  const C = CFG.roach; if (fly.dead || show.phase === 'stare') return; if (fly.wing > 0) { fly.wing = 0; fly.vel.multiplyScalar(.4); return; }
  if (G.scare < C.needJump) { if (G.nag !== (G.t | 0)) feed(`驚嚇度夠 ${C.needJump} 先識跳`); G.nag = G.t | 0; return; }
  if (fly.on || fly.rest) { const n = fly.normal, d = wish(ahead()); fly.vel.copy(d.multiplyScalar(C.air)); if (n.y > .5 || !fly.on) fly.vel.y = C.jump; else fly.vel.copy(n).multiplyScalar(13).setY(16); fly.pos.addScaledVector(n, .08); fly.on = false; fly.rest = false; fly.normal.set(0, 1, 0); fly.dash = 0; sfx.hop(); }
  else if (G.fuel >= 1) { G.fuel = 0; fly.wing = C.flyTime; fly.vel.copy(look()).multiplyScalar(C.fly * .8); sfx.dash(); }
  else if (G.scare >= C.needFly) feed('再嚇人先飛得返');
}
function bump(meshes, r) { let hit = false; for (const k of meshes) { const n = pushOut(fly.pos, k, r); if (!n) continue; hit = true; const v = fly.vel.dot(n); if (v < 0) fly.vel.addScaledVector(n, -v); } return hit; }
const near = (p, r = 9) => Math.hypot(fly.pos.x - p.pos.x, fly.pos.z - p.pos.z) < r;
function touch() { // 撞物件同撞人；企喺物件上面就回傳 true
  let top = false; for (const it of items) if (!it.dead && it.mesh.position.distanceTo(fly.pos) < it.rad + RR) { const h = pushItem(it, fly.pos, RR); if (h) { const v = fly.vel.dot(h); if (v < 0) fly.vel.addScaledVector(h, -v); if (h.y > .6) top = true; } }
  for (const p of here) {
    if (p.state === 'faint') { if (near(p, 20)) bump(p.core, RR); continue; } if (!near(p)) continue;
    if (fly.wing > 0 && near(p, 2.3) && fly.pos.y < 17 + p.base) { const d = fly.vel.clone().setY(0); if (d.lengthSq() < 1) d.copy(ahead()); d.normalize(); const out = p.faint(d); if (out) { freeze = .07; shake = .7; sfx.splat(); if (isTouch()) navigator.vibrate?.(60); scared(p, 25, 'face'); p.scare = Math.min(100, p.scare + 25); G.fuel = 1; } else p.shock(5, 'face'); fly.vel.copy(d.multiplyScalar(-13)).setY(9); fly.pos.addScaledVector(fly.vel, .03); }
    bump(p.core, RR);
  }
  if (fly.wing > 0 && fly.pos.distanceTo(fan.position) < 9) bump(fan.children, .5); return top;
}
function stepFly(dt) {
  const C = CFG.roach; fly.time += dt; fly.cool = Math.max(0, fly.cool - dt); if (fly.safe) fly.safe = Math.max(0, fly.safe - dt);
  if (fly.dead) { fly.vel.y -= 40 * dt; fly.pos.y = Math.max(.1, fly.pos.y + fly.vel.y * dt); fly.respawn -= dt; if (fly.respawn <= 0) { if (G.lives <= 0) return finish(); spawnFly(); } return; }
  if (!locked && !isTouch()) yaw += edge * 2.2 * dt;
  if (fly.wing > 0) { const w = wish(look()); w.y += stick.up + (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('KeyC') ? 1 : 0); if (w.lengthSq() > 1) w.normalize(); if (w.lengthSq() < .01) w.copy(look()).multiplyScalar(.45); fly.wing -= dt; glide(fly, look(), w, dt, touch); if (fly.wing <= 0) { fly.wing = 0; fly.vel.multiplyScalar(.5); } }
  else if (fly.on) { crawl(fly, wish(ahead()), dt, touch); const s = fly.vel.length(); if (s > 2) sfx.skitter(Math.min(1, s / 20)); if (s > 1) fly.head.copy(fly.vel); }
  else { airborne(fly, wish(ahead()), dt, touch); if (fly.landed) sfx.land(); }
  if (!fly.on) fly.head.copy(fly.wing > 0 ? look() : V(fly.vel.x, 0, fly.vel.z).lengthSq() > 1 ? V(fly.vel.x, 0, fly.vel.z) : ahead());
  fly.landed = fly.on; const h = hiding(fly); if (h) fly.out = 0; else fly.out += dt; fly.hid = h;
}
function tick(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  G.t += dt; if (G.t > 1) sys.live = true; G.time -= dt;
  if (stepShow(dt)) { crew.girl.step(dt, fly); world.step(dt); sys.step(dt, G.t); G.time += dt; return; }
  stepFly(dt); if (state !== 'play') return; for (const p of [...here]) p.step(dt, fly);
  for (const it of items) if (it.hot > 0) { it.hot -= dt; if (!it.dead && !fly.dead && !fly.safe && it.body.velocity.length() > 6 && it.mesh.position.distanceTo(fly.pos) < it.r + .55) { it.hot = 0; killed('thing'); } }
  for (const s of shoes) { s.prev.copy(s.body.position); s.was = s.hot; } world.step(dt / 2); world.step(dt / 2);
  for (const s of shoes) if (s.was && s.age < 1.5 && !fly.dead && !fly.safe) { const q = new T.Line3(s.prev, V().copy(s.body.position)).closestPointToPoint(fly.pos, true, V()); if (q.distanceTo(fly.pos) < 1.15) { s.hot = false; killed('shoe'); crew.mum.say('hit', true); } }
  sys.step(dt, G.t);
  if (G.chain && (G.chain.t -= dt) <= 0) flushChain();
  if (G.time <= 0) finish();
}

// ---------- 畫面 ----------
const flyQ = new T.Quaternion(), mtx = new T.Matrix4(), camP = V(0, 14, 10), aimP = V(), camN = V(0, 1, 0), upN = V(0, 1, 0); let dist = 4;
function drawFly(dt, t) {
  upN.lerp(fly.normal, 1 - Math.exp(-16 * dt)).normalize(); const f = fly.head.clone(); f.addScaledVector(upN, -f.dot(upN)); if (f.lengthSq() < .001) f.copy(onSurface(ahead(), fly.normal)); f.normalize();
  mtx.lookAt(V(), f, upN); flyQ.setFromRotationMatrix(mtx); flyG.quaternion.slerp(flyQ, 1 - Math.exp(-18 * dt)); flyG.position.copy(fly.pos).addScaledVector(upN, -.02);
  flyG.visible = !(fly.safe && show.phase !== 'stare' && Math.sin(t * 26) < -.3); flyG.userData.anim(dt, t, fly.dead ? 0 : fly.on ? fly.vel.length() : 6, fly.wing > 0, fly.dead);
  const y = fly.pos.y * (1 - sweep(fly.pos, V(fly.pos.x, 0, fly.pos.z))); spot.position.set(fly.pos.x, y + .06, fly.pos.z); spot.rotation.x = -Math.PI / 2; spot.visible = !fly.on && !fly.dead; spot.material.opacity = .45 / (1 + (fly.pos.y - y) * .1);
}
function drawCam(dt, t) {
  if (state === 'menu' || state === 'end') { const a = t * .1 + 2.3, m = state === 'menu' ? .55 : .8; cam.position.set(Math.cos(a) * 27 * m + 2, 17, Math.sin(a) * 21 * m); aimP.set(1, 4, 0); cam.fov = wide; cam.lookAt(aimP); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 900 ? (state === 'menu' ? -200 : 180) : 0, 0, innerWidth, innerHeight); return; }
  if (cam.view) cam.clearViewOffset();
  if (show.phase === 'stare') { // 對望：側面影住兩個，尖叫嗰下推近塊面
    const g = crew.girl.headAt(), k = show.yelled; cam.position.copy(k ? V(-30.9, 14.6, -16.3) : V(-34.2, 15.1, -14.8)); if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-3 * dt); } cam.fov = k ? 74 : wide > 70 ? 78 : 62; cam.lookAt(aimP.copy(k ? g.clone().add(V(0, -.2, 0)) : V(-29.5, 14.4, -14.8))); cam.updateProjectionMatrix(); camP.copy(cam.position); dist = 1; return;
  }
  const D = CFG.roach.camDist; camN.lerp(fly.on ? fly.normal : UP, 1 - Math.exp(-7 * dt)); const f = look(), top = fly.pos.clone().addScaledVector(camN, fly.hid ? .35 : 1.05), head = fly.pos.clone().lerp(top, sweep(fly.pos, top, .2)), back = head.clone().addScaledVector(f, -D);
  let free = sweep(head, back, .2) * D;
  ray.set(head, f.clone().negate()); ray.far = free + .3; const wall = ray.intersectObjects([...here.filter((p) => p.pos.distanceTo(head) < 24).flatMap((p) => p.core), ...items.filter((i) => !i.dead && i.mesh.position.distanceTo(head) < i.rad + 6).map((i) => i.mesh)], true)[0]; if (wall) free = Math.min(free, Math.max(0, wall.distance - .3));
  dist = free < dist ? free : dist + (free - dist) * Math.min(1, dt * 5); camP.copy(head).addScaledVector(f, -Math.max(.02, dist)); cam.position.copy(camP); if (camP.distanceTo(fly.pos) < .75) flyG.visible = false;
  if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-7 * dt); }
  cam.lookAt(aimP.copy(camP).add(f)); const fv = wide + (fly.wing > 0 ? 12 : fly.dash > 0 ? 9 : 0); cam.fov += (fv - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix();
}
const icon = face;
let shown = -1, livesShown = -1;
function hud(force) {
  if (force) shown = livesShown = -1; if (shown !== G.score) { shown = G.score; $('score').textContent = money(G.score); }
  if (livesShown !== G.lives) { livesShown = G.lives; $('lives').innerHTML = Array.from({ length: CFG.lives }, (_, i) => icon.replace('<svg', `<svg class="${i < G.lives ? '' : 'gone'}"`)).join(''); }
  const s = Math.max(0, Math.ceil(G.time)); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('clock').className = s <= 20 ? 'low' : '';
  const bar = (i, v) => { $(i).style.transform = `scaleX(${clamp(v, 0, 1)})`; }; const C = CFG.roach; bar('scare', G.scare / C.needFly); $('scaren').textContent = G.scare; $('bars').className = G.scare >= C.needFly ? 'l2' : G.scare >= C.needJump ? 'l1' : ''; bar('fuel', fly.wing > 0 ? fly.wing / C.flyTime : G.fuel); $('fuel').className = fly.wing > 0 || G.fuel >= 1 ? 'full' : ''; bar('dash', 1 - fly.cool / C.dashCool);
  here.forEach((p, i) => { const r = $('who').children[i]; if (!r) return; r.querySelector('u').style.transform = `scaleX(${clamp(p.scare / 100, 0, 1)})`; r.className = ['chase', 'windup', 'swing', 'recover'].includes(p.state) ? 'hot' : p.scare >= 80 ? 'mad' : ''; r.lastChild.textContent = p.status; });
  $('combo').textContent = G.chain && G.chain.n > 1 ? `連環 ×${G.chain.n}` : '';
  const act = fly.wing > 0 ? '落地' : (fly.on || fly.rest) ? '跳' : G.fuel >= 1 ? '飛' : '跳', can = !fly.dead && (fly.wing > 0 || (fly.on || fly.rest ? G.scare >= C.needJump : G.fuel >= 1));
  if (isTouch()) { $('bland').textContent = act; $('bland').classList.toggle('dim', !can); $('bdash').classList.toggle('dim', fly.cool > 0 || !fly.on); $('bup').hidden = $('bdown').hidden = !(fly.wing > 0); }
  $('tip').textContent = fly.dead || show.phase === 'stare' ? '' : fly.wing > 0 ? (isTouch() ? '撞佢！' : '撞佢！　E 落地') : fly.hid ? '匿埋咗，佢哋見你唔到' : !fly.on && !fly.rest && G.fuel >= 1 ? (isTouch() ? '撳「飛」' : '再撳 Space 飛！') : show.phase === 'brush' && roomOf(fly.pos.x, fly.pos.z) === 3 ? '爬上洗手盆塊鏡' : '';
  const sp = $('speech'), who = speaker || here[0], p = who.pos.clone().setY(18.5 + who.jump + who.base).project(cam), on = performance.now() < sayUntil && p.z < 1 && (show.phase === 'stare' || roomOf(who.pos.x, who.pos.z) === roomOf(fly.pos.x, fly.pos.z)); sp.style.display = on ? 'block' : 'none';
  if (on) sp.style.transform = `translate(${clamp((p.x + 1) / 2 * innerWidth, 130, innerWidth - 130)}px,${clamp((1 - p.y) / 2 * innerHeight, 118, innerHeight - 170)}px) translate(-50%,-100%)`;
}
let last = performance.now(), acc = 0, fps = 60, slow = 0;
function render(dt, t) {
  fan.rotation.y += dt * 5; if (state !== 'pause') tvTick(dt, groups[0].visible); if (groups[1].visible) pcTick(dt);
  { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60; [(d.getHours() % 12 + m / 60) / 12, m / 60, Math.floor(s) / 60].forEach((v, i) => { clockHands[i].rotation.z = -v * Math.PI * 2; }); }
  if (state === 'play') drawFly(dt, t);
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t -= dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(.01, p.t * 2.5)); if (p.t <= 0) { scene.remove(p.m); p.m.geometry.dispose(); puffs.splice(i, 1); } }
  drawCam(dt, t); if (state === 'play') { cam.getWorldDirection(aimP); updateAudio({ pos: fly.pos, fwd: aimP, up: V(0, 1, 0).applyQuaternion(cam.quaternion), here, tvOn: items.some((i) => i.kind === 'tv' && !i.dead), pcOn: items.some((i) => i.kind === 'monitor' && !i.dead), fanSpeed: 1 }); hud(); buzz(fly.wing > 0 && !fly.dead ? 1.5 : 0, -.7 + fly.vel.length() / 40); }
  cull(); glow(t); gl.shadowMap.autoUpdate = false; tickN++;
  // 主光影隔格更新，陽光影每四格更新一次，兩樣唔喺同一格做
  const doBeam = lights.beam?.visible && (tickN < 3 || tickN % 4 === 1), doKey = tickN < 3 || tickN % (LITE ? 3 : 2) === 0; lights.key.shadow.autoUpdate = false;
  if (doBeam) { lights.blind.castShadow = true; lights.beam.shadow.needsUpdate = true; if (tickN >= 3) lights.key.shadow.needsUpdate = false; gl.shadowMap.needsUpdate = true; } else if (doKey) { lights.key.shadow.needsUpdate = true; gl.shadowMap.needsUpdate = true; }
  if (tickN < 3) lights.key.shadow.needsUpdate = true;
  gl.render(scene, cam); if (lights.blind) lights.blind.castShadow = false;
}
let tickN = 0;
// 會郁嘅光：電視同電腦跟畫面閃、座地燈俾人打爛就熄、浮塵慢慢飄
const TVC = [0x8fb8ff, 0xffc27a, 0xff9a7a, 0xa8e8ff, 0xffd257]; const find = (k) => items.find((i) => i.kind === k && !i.dead);
function glow(t) {
  const inB = roomOf(cam.position.x, cam.position.z) === 3, b = G.bath ? 1 : 0; lights.bath.intensity = vis[3] || vis[0] ? b * (LITE ? 60 : 45) : 0; lights.hemi.intensity = (LITE ? 1.15 : .8) * (inB && !b ? .72 : 1);
  const d = lights.dust.geometry.attributes.position; for (let i = t * 60 % 3 | 0; i < d.count; i += 3) { d.array[i * 3] += Math.sin(t * .4 + i) * .004; d.array[i * 3 + 1] += Math.cos(t * .3 + i * 2) * .004; } d.needsUpdate = true;
  if (!lights.tv) return; const T0 = tvState(), tv = find('tv'), lamp = find('lamp'), pc = find('monitor');
  lights.tv.intensity = tv && vis[0] ? 30 + Math.sin(t * 7) * 3 + Math.sin(t * 23) * 3 : 0; lights.tv.color.setHex(T0.noise > 0 ? 0xdfe8ff : TVC[T0.ch]);
  if (lamp) lights.lamp.position.copy(lamp.mesh.position).add(V(0, 4.4, 0).applyQuaternion(lamp.mesh.quaternion)); lights.lamp.intensity = lamp && vis[0] ? 70 : 0; lights.pc.intensity = pc && vis[1] ? 24 + Math.sin(t * 11) * 4 : 0;
}
// 客廳牆上嘅街招
function poster() {
  const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 720; const g = c.getContext('2d'), F = '"Noto Serif HK","Noto Serif CJK HK","PMingLiU",serif'; g.fillStyle = '#e4c98f'; g.fillRect(0, 0, 512, 720); g.strokeStyle = '#3a2212'; g.lineWidth = 14; g.strokeRect(16, 16, 480, 688); g.fillStyle = '#2a1707'; g.textAlign = 'center'; g.font = `900 104px ${F}`; g.fillText('通　緝', 256, 128); g.drawImage(im, 96, 146, 320, 419); g.font = `900 46px ${F}`; g.fillText('識飛　極度危險', 256, 624); g.font = `700 32px ${F}`; g.fillText('見到請即搬屋', 256, 676); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.Mesh(new T.PlaneGeometry(4.6, 6.47), mat(0xffffff, { map: t })); p.position.set(22.9, 12.4, -9.4); p.rotation.y = -Math.PI / 2; groups[0].add(p); }; im.src = artURL('look').replace('<svg', '<svg');
}
// 反光用返間屋真正嘅樣：喺客廳中間影一次全景做環境貼圖
function roomMirror() {
  const rt = new T.WebGLCubeRenderTarget(LITE ? 128 : 256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(.1, 90, rt), hide = [flyG, spot, ...Object.values(crew).map((p) => p.rig)], was = hide.map((o) => o.visible), old = scene.environment; cc.position.set(4, 12, 11); hide.forEach((o) => { o.visible = false; });
  groups.forEach((g) => { g.visible = true; }); const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; cc.update(gl, scene); gl.toneMapping = tm; hide.forEach((o, i) => { o.visible = was[i]; });
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromCubemap(rt.texture).texture; scene.environmentIntensity = LITE ? .5 : .55; pm.dispose(); rt.dispose(); old?.dispose?.();
}
// 只畫鏡頭望到嘅房：自己間房，加上望到門口嘅隔籬房
const frustum = new T.Frustum(), vp = new T.Matrix4(), ds = new T.Sphere(), vis = [true, true, true, true];
function cull() {
  cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const r = Math.max(0, roomOf(cam.position.x, cam.position.z)); vis.fill(false); vis[r] = true;
  const door = (d) => { ds.center.set((d.x0 + d.x1) / 2, 9.7, (d.z0 + d.z1) / 2); ds.radius = 10.4; return frustum.intersectsSphere(ds); }; if (r && door(DOORS[r - 1])) vis[0] = true; if (vis[0]) for (const d of DOORS) if (d.to === 3 && door(d)) vis[d.to] = true;
  groups.forEach((g, i) => { g.visible = vis[i]; }); const show = (m) => { const k = roomOf(m.position.x, m.position.z); m.visible = k < 0 || vis[k]; }; for (const i of items) if (!i.dead) show(i.mesh); for (const s of shards) show(s.mesh); for (const s of shoes) show(s.mesh); for (const p of here) { const k = roomOf(p.pos.x, p.pos.z); p.rig.visible = k < 0 || vis[k] || p.armed; }
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; fps += (1 / Math.max(dt, .001) - fps) * .05;
  if (state === 'play') { acc = Math.min(acc + dt, 4 / 60); while (acc >= 1 / 60 && state === 'play') { tick(1 / 60); acc -= 1 / 60; } }
  render(dt, now / 1000);
  if (state === 'play') { slow = fps < (LITE ? 26 : 42) ? slow + dt : 0; // 唔夠順：先降解像度，再熄額外光源，最後再降
    if (slow > 3) { slow = 0; const q = Math.min(quality, devicePixelRatio); if (q > 1.15) { quality = Math.max(1.1, q - .3); resize(); } else if (lights.tv?.visible) extras(false); else if (q > .8) { quality = .8; resize(); } } }
  if (debug) $('dbg').textContent = `FPS ${fps.toFixed(0)}\n活動物件 ${world.bodies.filter((b) => b.type === 1 && b.sleepState !== 2).length}\n碎片 ${shards.length}\n${here.map((p) => p.kind + ' ' + p.state).join('\n')}\n畫面 ${gl.info.render.calls}`;
  if (!window.__stop) requestAnimationFrame(frame);
}
function extras(on) { for (const k of ['beam', 'tv', 'lamp', 'pc']) if (lights[k]) lights[k].visible = on; lights.key.intensity = LITE ? 2.15 : on ? 1.75 : 2; }
function setLow(v) { opt.low = v; store.set('opt', opt); $('low').checked = v; quality = v ? 1 : LITE ? 1.5 : 2; extras(!v); resize(); }
$('low').onchange = (e) => setLow(e.target.checked); if (opt.low) setLow(true);
poster(); $('hero').innerHTML = art('look'); $('lineup').innerHTML = [['boo', '嚇人', '驚嚇度愈高，佢哋愈失控'], ['jump', '100 識跳', '跳上枱面、梳化'], ['fly', '250 識飛', '飛中人會暈低壓爛嘢']].map(([k, h, s]) => `<figure>${art(k)}<figcaption><b>${h}</b>${s}</figcaption></figure>`).join(''); reset(); drawDiff(); gl.shadowMap.needsUpdate = true; roomMirror(); $('start').disabled = false; $('start').textContent = '出嚟嚇人'; if (debug) window.__fly = { opt, T, C, G: () => G, probe, sfx, stick, view: () => [yaw, pitch], fly, crew, here: () => here, roomOf, blocked, findPath, cull, killed, shoes, items, shards, sys, world, tick, render, keys, play, state: () => state, setLook: (a, b) => { yaw = a; pitch = b; }, hop, dash, scared, unlock, show: () => show, foam, cast, frame, pushItem, pushOut, tvState, tvTick, cam, scene, gl };
requestAnimationFrame(frame);
