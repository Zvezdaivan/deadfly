import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG } from './config.js';
import { ROOM, OUT, groups, boxes, bumps, landables, buildRoom, sweep, pushOut, fan, clockHands, lights, SUN } from './room.js';
import { mat, LITE, canvasTex, ball, cyl, rbox, at, merge } from './kit.js';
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
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('fly-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('fly-' + k, JSON.stringify(v)); } catch { /* 存唔到都照玩 */ } } };

let gl;
try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch { $('lead').textContent = '你個瀏覽器開唔到 3D 畫面（WebGL）。請開啟硬件加速，或者換 Chrome／Edge 再試。'; $('start').hidden = true; throw new Error('no webgl'); }
gl.shadowMap.enabled = true; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
const scene = new T.Scene(); scene.background = new T.Color(0xe9dcc0); { const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; p.dispose(); }
const cam = new T.PerspectiveCamera(68, 1, .1, 120);
let quality = LITE ? 1.5 : 2, wide = 68; // 流暢度唔夠會自動降低解像度
const resize = () => { gl.setPixelRatio(Math.min(devicePixelRatio, quality)); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; wide = cam.aspect < 1 ? 86 : 68; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350)); resize();
$('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); $('lead').textContent = '部機記憶體唔夠，畫面停咗。閂咗其他分頁，再重新載入呢頁。'; });

const world = new C.World({ gravity: new C.Vec3(0, -CFG.gravity, 0), allowSleep: true }); world.broadphase = new C.SAPBroadphase(world); world.solver.iterations = 8;
const ground = new C.Material(), stuff = new C.Material();
world.addContactMaterial(new C.ContactMaterial(ground, stuff, { friction: .45, restitution: .25 })); world.addContactMaterial(new C.ContactMaterial(stuff, stuff, { friction: .35, restitution: .3 }));
buildRoom(scene, world, ground);

// ---------- 烏蠅 ----------
const flyG = new T.Group(); scene.add(flyG); const wings = [], buzzers = [];
{
  const P = (g, m, f) => { const k = new T.Mesh(g, m); k.castShadow = true; f?.(k); flyG.add(k); return k; }, seg = (c, w, h) => canvasTex(w, h, c);
  const shell = new T.MeshPhysicalMaterial({ color: 0x3d8f7c, metalness: .72, roughness: .27, iridescence: .85, iridescenceIOR: 1.7, clearcoat: .5, clearcoatRoughness: .3 }), dark = mat(0x2a3234, { roughness: .62 }), leg = mat(0x1a1c1d, { roughness: .5 });
  shell.map = seg((g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); for (let i = 1; i < 6; i++) { g.fillStyle = '#39484a'; g.fillRect(0, i * 42, 256, 7); g.fillStyle = '#ffffff'; g.fillRect(0, i * 42 + 7, 256, 3); } }, 256, 256);
  const eye = mat(0xffffff, { roughness: .22, map: seg((g) => { g.fillStyle = '#7d120c'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 26; y++) for (let x = 0; x < 26; x++) { g.fillStyle = (x + y) % 3 ? '#c22c1c' : '#e0503a'; g.beginPath(); g.arc(x * 10 + (y % 2) * 5, y * 10, 4.1, 0, 7); g.fill(); } }, 256, 256) }); // 複眼
  P(at(ball(.2, 32, 22).rotateX(-Math.PI / 2), 0, 0, .24, 0, 0, 0, [1, .86, 1.45]), shell); P(at(ball(.175, 26, 18), 0, .025, -.06, 0, 0, 0, [1.05, 1, 1.12]), dark); P(at(ball(.135, 24, 16), 0, .02, -.27, 0, 0, 0, [1.1, 1, .8]), dark);
  P(merge([0, 1, 2, 3].map((i) => at(rbox(.018, .02, .2, .006), -.066 + i * .044, .187 - Math.abs(i - 1.5) ** 2 * .008, -.06, 0))), mat(0x8d9692, { roughness: .6 })); // 背上灰紋
  P(merge([-1, 1].map((s) => at(ball(.112, 24, 18), s * .1, .065, -.31, 0, s * -.4, 0, [.85, 1.1, .95]))), eye);
  P(merge([at(cyl(.02, .034, .13, 10), 0, -.1, -.35, -.35), at(ball(.04, 10, 8), 0, -.165, -.33, 0, 0, 0, [1.3, .5, 1]), ...[-1, 1].map((s) => at(cyl(.007, .012, .1, 6), s * .035, .06, -.41, -.9, 0, s * -.3))]), leg);
  P(merge([...Array(90)].map((_, i) => { const a = i * 2.4, u = (i + .5) / 90, y = 1 - u * 1.35, r = Math.sqrt(Math.max(0, 1 - y * y)), b = i % 3 ? .176 : .2, z = i % 3 ? -.06 : .24, d = V(Math.cos(a) * r, y, Math.sin(a) * r); const g = new T.ConeGeometry(.0035, .055 + (i % 5) * .008, 3), q = new T.Quaternion().setFromUnitVectors(UP, d); g.applyQuaternion(q); g.translate(d.x * b, d.y * b * .95 + .02, z + d.z * b * (i % 3 ? 1.1 : 1.4)); return g; })), leg, (k) => { k.castShadow = false; }); // 剛毛
  P(merge([-1, 1].flatMap((s) => [0, 1, 2].flatMap((i) => { const z = -.17 + i * .13, o = (i - 1) * .13, A = V(s * .1, -.08, z), B = V(s * .3, .02, z + o * .7), C = V(s * .4, -.17, z + o * 1.3), D = V(s * .47, -.21, z + o * 1.6); return [[A, B, .021, .017], [B, C, .015, .01], [C, D, .009, .006]].map(([a, b, r0, r1]) => { const d = b.clone().sub(a), g = cyl(r1, r0, d.length(), 7); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize())); const c = a.clone().add(b).multiplyScalar(.5); g.translate(c.x, c.y, c.z); return g; }); }))), leg);
  const veins = seg((g) => { g.clearRect(0, 0, 256, 512); g.beginPath(); g.moveTo(118, 508); g.bezierCurveTo(-30, 330, 10, 30, 130, 6); g.bezierCurveTo(262, 40, 262, 330, 138, 508); g.closePath(); g.fillStyle = 'rgba(214,232,236,.34)'; g.fill(); g.strokeStyle = 'rgba(60,46,34,.85)'; g.lineWidth = 6; g.stroke(); g.lineWidth = 3.5; for (const [a, b, c, d] of [[60, 330, 70, 60], [100, 330, 122, 20], [150, 330, 186, 70], [180, 380, 236, 200]]) { g.beginPath(); g.moveTo(128, 500); g.quadraticCurveTo(a, b, c, d); g.stroke(); } g.beginPath(); g.moveTo(66, 250); g.lineTo(112, 230); g.moveTo(116, 160); g.lineTo(170, 185); g.moveTo(150, 300); g.lineTo(206, 300); g.stroke(); }, 256, 512); // 翼脈
  const wingM = new T.MeshPhysicalMaterial({ map: veins, transparent: true, side: T.DoubleSide, depthWrite: false, roughness: .15, iridescence: .9, iridescenceIOR: 1.4 });
  for (const s of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(.3 * s, .64), wingM); w.geometry.translate(0, .32, 0); w.geometry.rotateX(Math.PI / 2); const h = new T.Group(); h.position.set(s * .08, .15, -.04); h.rotation.y = s * .62; h.add(w); flyG.add(h); wings.push([h, s]); }
  flyG.scale.setScalar(1.25);
}
const spot = new T.Mesh(new T.CircleGeometry(.4, 18), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); scene.add(spot); // 高度影
const fly = { pos: V(), vel: V(), normal: V(0, 1, 0), dir: V(0, 0, -1), landed: null, time: 0, safeAt: V(-5, 17, -14) };
const puffs = []; const puffM = mat(0xfff5dc);
const puff = (p) => { for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(.22, 0), puffM); m.position.copy(p); scene.add(m); puffs.push({ m, v: V((Math.random() - .5) * 12, Math.random() * 6, (Math.random() - .5) * 12), t: .4 }); } };

// ---------- 局面 ----------
let state = 'menu', yaw = 0, pitch = 0, G = {}, shake = 0, freeze = 0, sayUntil = 0, locked = false, fallback = false, edge = 0, landing = null, scan = 0;
const keys = new Set(), opt = store.get('opt', { sens: 1, vol: .6, inv: false }); if (!CFG.diff[opt.diff]) opt.diff = 'easy';
const bestKey = (d) => 'best-v' + CFG.scoreVersion + (d === 'easy' ? '' : '-' + d); // 三級紀錄分開計
const sys = new Items(scene, world, stuff, damage);
let actor = null, speaker = null; // 最近出手嗰個、講緊嘢嗰個
const hooks = { say, killed, shake: (v) => { shake = Math.max(shake, v); }, puff, actor: (p) => { actor = p; }, people: () => here, diff: () => CFG.diff[G.diff] || CFG.diff.easy };
const crew = Object.fromEntries(['mum', 'dad', 'gran'].map((k) => [k, new Person(k, scene, world, stuff, sys, hooks)])); let here = [];
function cast(list) { // 每局隨機一至兩個人喺屋企
  const pool = ['mum', 'dad', 'gran']; for (let i = 2; i; i--) { const j = Math.random() * (i + 1) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; } const pick = list || pool.slice(0, Math.random() < .4 ? 1 : 2).map((k) => [k]); here = [];
  for (const k in crew) { const p = pick.find((x) => x[0] === k); crew[k].enter(!!p, p?.[1]); if (p) here.push(crew[k]); }
  if (here.length > 1 && here[0].spot.where === '廁所' && here[1].spot.where === '廁所') here[0].enter(true, 0); actor = here[0]; $('who').innerHTML = here.map((p) => `<label>${p.name} <i><u></u></i><span></span></label>`).join('');
}

function reset() {
  G = { diff: opt.diff, score: 0, time: CFG.round, lives: CFG.lives, hunger: 100, bill: new Map(), bonus: 0, chain: null, t: 0 };
  sys.reset(); cast(); spawnFly(); fly.time = 0; freeze = 0; $('feed').textContent = ''; $('toast').className = ''; hud(true);
}
function spawnFly() { fly.pos.set(-5, 17, -14); fly.vel.set(0, 0, 0); yaw = Math.PI; pitch = -.12; Object.assign(fly, { landed: null, dead: false, safe: 2.5, dash: 0, cool: 0, eating: null, respawn: 0 }); flyG.visible = true; fly.safeAt.copy(fly.pos); flyG.scale.setScalar(1.25); }
function damage(it, gain, broke) {
  G.score += gain; const id = it.kind + (broke ? '' : '-d'), key = `${it.k.name}${broke ? '' : '（跌親）'}`;
  if (broke && it.paid0) { const o = G.bill.get(it.kind + '-d'); if (o) { o.n--; o.sum -= it.paid0; if (!o.n) G.bill.delete(it.kind + '-d'); } gain += it.paid0; }
  const l = G.bill.get(id) || { name: key, n: 0, sum: 0 }; l.n++; l.sum += gain; G.bill.set(id, l); if (!broke) it.paid0 = gain;
  if (broke || gain >= 10) feed(`${it.k.name} ${broke ? '爛咗' : '跌咗'}　+${money(gain)}`);
  const who = actor || here[0]; who.rage = Math.min(100, who.rage + (broke ? 7 + Math.sqrt(gain) * .35 : 1));
  if (!broke) return; sfx.cash(); if (it.k.price >= 150 && it.kind !== 'tv') tvNews(`最新消息：${it.k.name}證實打爛，損失 ${money(it.k.price)}！　　${who.name}：我冇打，係隻烏蠅！　　`);
  if (!G.chain) G.chain = { t: CFG.comboWindow, n: 0, sum: 0 }; G.chain.n++; G.chain.sum += gain;
  if (it.kind === 'statue') { freeze = 1; sfx.gong(); toast(CFG.statue === 'cat' ? '招財貓爛咗！' : '有怪莫怪！', 2200); for (const p of here) p.rage = 100; who.say(CFG.statue === 'cat' ? 'cat' : 'statue', true); }
  else if (it.kind === 'tv') { toast('電視冇咗！', 1800); who.say('tv', true); } else who.say('broke', gain >= 200);
}
function flushChain() { const c = G.chain; if (!c) return; G.chain = null; if (c.n >= CFG.comboCount) { const b = Math.round(c.sum * CFG.comboBonus); G.score += b; G.bonus += b; toast(`連環破壞 ×${c.n}　+${money(b)}`, 1500); } }
function killed(why) {
  if (fly.dead || fly.safe > 0 || state !== 'play') return; fly.dead = true; fly.landed = null; fly.eating = null; G.lives--; fly.respawn = 1.7; sfx.splat(); shake = .8; if (isTouch()) navigator.vibrate?.(90); flyG.scale.set(2, .15, 2);
  toast({ swat: '啪！', zap: '吱——啪！', shoe: '拖鞋爆頭！' }[why] || '餓死咗！', 1300); if (G.lives <= 0) fly.respawn = 1.3;
}
let toastT; function toast(s, ms) { $('toast').textContent = s; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, ms); }
function feed(s) { const d = document.createElement('div'); d.textContent = s; $('feed').append(d); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
function say(s, p) { speaker = p; $('speech').textContent = s; sayUntil = performance.now() + 2400; }

function finish() {
  flushChain(); state = 'end'; letGo(); document.exitPointerLock?.(); buzz(0, 0); hushAudio(); $('hud').hidden = $('touch').hidden = true;
  const k = bestKey(G.diff), old = store.get(k, 0), best = Math.max(old, G.score); store.set(k, best);
  const rows = [...G.bill.values()].sort((a, b) => b.sum - a.sum).map((l) => `<tr><td>${l.name}</td><td>×${l.n}</td><td>${money(l.sum)}</td></tr>`);
  if (G.bonus) rows.push(`<tr><td>連環破壞獎金</td><td></td><td>${money(G.bonus)}</td></tr>`);
  $('receipt').innerHTML = `<h2>執屋帳單</h2><p>${G.lives > 0 ? '時間到，烏蠅全身而退' : '烏蠅陣亡，人類慘勝'}<br>難度：${CFG.diff[G.diff].name}　喺屋企：${here.map((p) => p.name).join('、')}</p><div class="rows"><table>${rows.join('') || '<tr><td>乜都冇爛，間屋企理過開局</td></tr>'}</table><div id="more" hidden></div></div><div id="total"><span>破壞總值</span><b>${money(G.score)}</b></div><p>${G.score > old && G.score ? '新紀錄！' : '最高紀錄 ' + money(best)}</p><button id="again">再玩一局${isTouch() ? '' : '（R）'}</button><button id="home">返主頁轉難度</button>`; $('home').onclick = () => { state = 'menu'; $('end').hidden = true; $('menu').hidden = false; $('start').textContent = '開始搗亂'; $('lead').textContent = lead0; drawDiff(); };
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
function play() { initAudio(); setVolume(opt.mute ? 0 : opt.vol); const fresh = state !== 'pause'; if (fresh) reset(); state = 'play'; if (fresh) toast(here.map((p) => `${p.name}喺${p.spot.where}${p.spot.label}`).join('\n'), 3200); if (fresh) hints(); keys.clear(); $('menu').hidden = $('end').hidden = true; $('hud').hidden = $('touch').hidden = false; $('start').blur(); lock(); }
function pause() { if (state !== 'play') return; state = 'pause'; letGo(); buzz(0, 0); hushAudio(); $('menu').hidden = false; $('hud').hidden = $('touch').hidden = true; $('lead').textContent = '暫停咗。屋企人唞緊氣。'; $('start').textContent = '繼續'; drawDiff(); }
$('start').onclick = play;
document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked) fallback = false; else if (was) pause(); });
document.addEventListener('pointerlockerror', () => { fallback = true; });
addEventListener('blur', () => { keys.clear(); if (!debug && !isTouch()) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const turn = (dx, dy, s) => { yaw -= dx * s; pitch = clamp(pitch - dy * s * (opt.inv ? -1 : 1), -1.45, 1.45); };
const letGo = setupTouch({ playing: () => state === 'play', look: (x, y) => turn(x, y, .0062 * opt.sens), dash, land: toggleLand, pause, mute: () => setMute(!opt.mute), used: (k) => { if (k === 'rot') { opt.norot = true; store.set('opt', opt); $('brot').hidden = true; } else $('hint' + k).classList.remove('on'); } });
function setMute(m) { opt.mute = m; store.set('opt', opt); setVolume(m ? 0 : opt.vol); $('mute').checked = m; $('bmute').setAttribute('aria-pressed', m); }
let hintT; function hints() { if (!isTouch()) return; $('brot').hidden = !!opt.norot; for (const k of ['l', 'r']) $('hint' + k).classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => { for (const k of ['l', 'r']) $('hint' + k).classList.remove('on'); }, 6000); }
addEventListener('mousemove', (e) => {
  if (state !== 'play' || isTouch()) return; if (!locked) { const u = e.clientX / innerWidth; edge = u < .12 ? 1 - u / .12 : u > .88 ? -(u - .88) / .12 : 0; }
  const s = CFG.fly.sens * opt.sens, m = 160; turn(clamp(e.movementX, -m, m), clamp(e.movementY, -m, m), s);
});
addEventListener('mousedown', (e) => { if (state !== 'play' || e.button || isTouch()) return; if (!locked) lock(); dash(); });
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) return setMute(!opt.mute);
  if (e.code === 'KeyR' && state === 'end') return play(); if (state !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape') return pause(); if (e.repeat) return;
  keys.add(e.code); if (e.code === 'KeyE') toggleLand(); if (e.code === 'Space' && fly.landed) takeoff();
});
addEventListener('keyup', (e) => keys.delete(e.code));
$('sens').value = opt.sens; $('vol').value = opt.vol; $('inv').checked = opt.inv; setMute(!!opt.mute); $('mute').onchange = (e) => setMute(e.target.checked);
$('sens').oninput = (e) => { opt.sens = +e.target.value; store.set('opt', opt); }; $('vol').oninput = (e) => { opt.vol = +e.target.value; setMute(false); }; $('inv').onchange = (e) => { opt.inv = e.target.checked; store.set('opt', opt); };

// ---------- 飛行 ----------
const ray = new T.Raycaster();
const look = () => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
function findLanding() {
  const near = items.filter((i) => !i.dead && i.mesh.position.distanceTo(fly.pos) < 7).map((i) => i.mesh), list = landables.concat(near); let best = null;
  const l = look();
  for (const [d, bias, far] of [[V(0, -1, 0), 0, 3], [l, .3, 3.4], [l.clone().add(V(0, -1, 0)).normalize(), 0, 3.4], [UP, 1, 2], [V(1, 0, 0), 1, 1.8], [V(-1, 0, 0), 1, 1.8], [V(0, 0, 1), 1, 1.8], [V(0, 0, -1), 1, 1.8]]) {
    ray.set(fly.pos, d); ray.far = far; const h = ray.intersectObjects(list, true)[0]; if (!h || !h.face) continue;
    const it = h.object.userData.item || null, s = h.distance + bias - (it?.k.food ? 2.5 : 0); if (!best || s < best.s) best = { s, it, p: h.point, n: h.face.normal.clone().transformDirection(h.object.matrixWorld) };
  }
  return best;
}
function toggleLand() {
  if (fly.dead) return; if (fly.landed) return takeoff(); const h = findLanding(); if (!h) return;
  sfx.land(); fly.landed = h; fly.normal.copy(h.n); fly.vel.set(0, 0, 0); fly.dash = 0;
  if (h.it) { const q = h.it.mesh.quaternion.clone().invert(); h.lp = h.p.clone().sub(h.it.mesh.position).applyQuaternion(q); h.ln = h.n.clone().applyQuaternion(q); }
}
function takeoff() { if (!fly.landed) return; fly.vel.copy(fly.normal).multiplyScalar(9); fly.pos.addScaledVector(fly.normal, .15); fly.landed = null; fly.eating = null; }
function dash() {
  if (fly.dead || fly.cool > 0) return; const d = wish(); if (d.lengthSq() < .01) d.copy(look()); if (fly.landed) { if (d.dot(fly.normal) < .2) d.addScaledVector(fly.normal, 1); takeoff(); }
  fly.dir.copy(d.normalize()); fly.dash = CFG.fly.dashTime; fly.cool = CFG.fly.dashCool; sfx.dash();
}
function wish() {
  const f = look(), r = V(Math.cos(yaw), 0, -Math.sin(yaw)), d = V(), k = (a) => keys.has(a) ? 1 : 0;
  d.addScaledVector(f, k('KeyW') - k('KeyS') + stick.y).addScaledVector(r, k('KeyD') - k('KeyA') + stick.x); d.y += stick.up + k('Space') - Math.max(k('ShiftLeft'), k('ShiftRight'), k('KeyC')); return d.lengthSq() > 1 ? d.normalize() : d;
}
function bump(meshes, R) { let hit = false; for (const k of meshes) { const n = pushOut(fly.pos, k, R); if (!n) continue; hit = true; const v = fly.vel.dot(n); if (v < 0) fly.vel.addScaledVector(n, -v); } return hit; }
function stepFly(dt) {
  const F = CFG.fly; fly.time += dt; fly.cool = Math.max(0, fly.cool - dt); if (fly.safe) fly.safe = Math.max(0, fly.safe - dt);
  if (fly.dead) { fly.vel.y -= 40 * dt; fly.pos.y = Math.max(.1, fly.pos.y + fly.vel.y * dt); fly.respawn -= dt; if (fly.respawn <= 0) { if (G.lives <= 0) return finish(); spawnFly(); G.hunger = Math.max(G.hunger, 60); } return; }
  if (fly.landed && stick.up > 0) takeoff();
  if (!locked && !isTouch()) yaw += edge * 2.2 * dt;
  if (fly.landed) {
    const h = fly.landed;
    if (h.it) { if (h.it.dead || h.it.body.velocity.length() > 9) { fly.normal.set(0, 1, 0); takeoff(); return; } h.p.copy(h.lp).applyQuaternion(h.it.mesh.quaternion).add(h.it.mesh.position); fly.normal.copy(h.ln).applyQuaternion(h.it.mesh.quaternion); }
    fly.pos.copy(h.p).addScaledVector(fly.normal, .3); if (here.some((p) => near(p) && p.state !== 'busy' && bump(p.core, .3))) { takeoff(); return; } fly.eating = h.it?.k.food ? h.it : null;
    if (fly.eating) { G.hunger = Math.min(100, G.hunger + F.eat * dt); if (Math.random() < dt * 7) sfx.munch(); }
  } else {
    fly.eating = null; const w = wish();
    if (fly.dash > 0) { fly.dash -= dt; fly.vel.copy(fly.dir).multiplyScalar(F.dash); if (fly.dash <= 0) fly.vel.multiplyScalar(.4); }
    else fly.vel.lerp(w.multiplyScalar(F.speed), 1 - Math.exp(-(w.lengthSq() ? F.accel : F.drag) * dt));
    const n = Math.max(1, Math.ceil(fly.vel.length() * dt / .2)); for (let i = 0; i < n; i++) { fly.pos.addScaledVector(fly.vel, dt / n); collide(); }
  }
  G.hunger -= F.hungerLoss * dt; if (G.hunger <= 0) { G.hunger = 0; fly.safe = 0; killed('hunger'); }
}
const near = (p) => Math.hypot(fly.pos.x - p.pos.x, fly.pos.z - p.pos.z) < 9;
function collide() { // 每飛一小步都檢查，衝刺都唔會穿過
    const R = .55;
    for (const it of items) if (!it.dead && it.mesh.position.distanceTo(fly.pos) < it.rad + R) { const h = pushItem(it, fly.pos, R); if (h) { const v = fly.vel.dot(h); if (v < 0) fly.vel.addScaledVector(h, -v * 1.1); } }
    if (fly.pos.distanceTo(fan.position) < 9) bump(fan.children, R);
    for (const p of here) if (near(p)) { bump(p.core, R); if (p.state !== 'swing') bump(p.limbs, R); }
    for (const list of [bumps, boxes]) for (const b of list) { // 推返出傢俬外面
      const p = [fly.pos.x, fly.pos.y, fly.pos.z]; if (p.some((v, i) => v < b.min[i] - R || v > b.max[i] + R)) continue; let m = 1e9, ax = 0, s = 1;
      for (let i = 0; i < 3; i++) { const lo = p[i] - b.min[i] + R, hi = b.max[i] + R - p[i]; if (lo < m) { m = lo; ax = i; s = -1; } if (hi < m) { m = hi; ax = i; s = 1; } }
      const c = 'xyz'[ax]; fly.pos[c] += s * m; if (fly.vel[c] * s < 0) fly.vel[c] = 0;
    }
    fly.pos.y = clamp(fly.pos.y, R, ROOM.y - R); if (roomOf(fly.pos.x, fly.pos.z) < 0) fly.pos.copy(fly.safeAt); else fly.safeAt.copy(fly.pos);
}
function tick(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  G.t += dt; if (G.t > 1) sys.live = true; G.time -= dt;
  stepFly(dt); if (state !== 'play') return; for (const p of here) p.step(dt, fly);
  for (const s of shoes) { s.prev.copy(s.body.position); s.was = s.hot; } world.step(dt / 2); world.step(dt / 2);
  for (const s of shoes) if (s.was && s.age < 1.5 && !fly.dead && !fly.safe) { const q = new T.Line3(s.prev, V().copy(s.body.position)).closestPointToPoint(fly.pos, true, V()); if (q.distanceTo(fly.pos) < 1.15) { s.hot = false; killed('shoe'); crew.dad.say('hit', true); } }
  sys.step(dt, G.t);
  if (G.chain && (G.chain.t -= dt) <= 0) flushChain();
  if (G.time <= 0) finish();
}

// ---------- 畫面 ----------
const flyQ = new T.Quaternion(), mtx = new T.Matrix4(), camP = V(0, 14, 10), aimP = V(); let dist = 4;
function drawFly(dt, t) {
  const f = look(); let up = UP; if (fly.landed) { up = fly.normal; f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < .01) f.set(1, 0, 0).addScaledVector(up, -up.x); f.normalize(); }
  if (Math.abs(f.dot(up)) > .98) up = V(Math.sin(yaw), 0, Math.cos(yaw)); mtx.lookAt(V(), f, up); flyQ.setFromRotationMatrix(mtx); flyG.quaternion.slerp(flyQ, 1 - Math.exp(-14 * dt)); flyG.position.copy(fly.pos);
  if (!fly.landed && !fly.dead) flyG.position.y += Math.sin(t * 9) * .04; flyG.visible = !(fly.safe && Math.sin(t * 26) < -.3);
  for (const [w, s] of wings) w.rotation.z = fly.landed || fly.dead ? 0 : s * Math.sin(t * 95) * .8;
  const y = fly.pos.y * (1 - sweep(fly.pos, V(fly.pos.x, 0, fly.pos.z))); spot.position.set(fly.pos.x, y + .06, fly.pos.z); spot.rotation.x = -Math.PI / 2; spot.visible = !fly.landed && !fly.dead; spot.material.opacity = .4 / (1 + (fly.pos.y - y) * .1);
}
function drawCam(dt, t) {
  if (state === 'menu' || state === 'end') { const a = t * .12 + 2.3, m = state === 'menu' ? .55 : .8; cam.position.set(Math.cos(a) * 27 * m + 2, 21, Math.sin(a) * 21 * m); aimP.set(1, 4, 0); cam.lookAt(aimP); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 900 ? (state === 'menu' ? -200 : 180) : 0, 0, innerWidth, innerHeight); return; }
  if (cam.view) cam.clearViewOffset(); const f = look(), top = fly.pos.clone().addScaledVector(fly.landed ? fly.normal : UP, .95), head = fly.pos.clone().lerp(top, sweep(fly.pos, top, .25)), back = head.clone().addScaledVector(f, -CFG.fly.camDist);
  let free = sweep(head, back, .22) * CFG.fly.camDist;
  ray.set(head, f.clone().negate()); ray.far = free + .3; const wall = ray.intersectObjects([...here.filter((p) => p.pos.distanceTo(head) < 24).flatMap((p) => p.core), ...items.filter((i) => !i.dead && i.mesh.position.distanceTo(head) < i.rad + 5).map((i) => i.mesh)], true)[0]; if (wall) free = Math.min(free, Math.max(0, wall.distance - .3));
  dist = free < dist ? free : dist + (free - dist) * Math.min(1, dt * 5); camP.copy(head).addScaledVector(f, -Math.max(.02, dist)); cam.position.copy(camP); if (camP.distanceTo(fly.pos) < .8) flyG.visible = false;
  if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-7 * dt); }
  cam.lookAt(aimP.copy(camP).add(f)); const fv = wide + (fly.dash > 0 ? 12 : 0); cam.fov += (fv - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix();
}
const icon = '<svg viewBox="0 0 34 34"><ellipse cx="9" cy="17" rx="5" ry="9" fill="#fff" opacity=".85" transform="rotate(35 9 17)"/><ellipse cx="25" cy="17" rx="5" ry="9" fill="#fff" opacity=".85" transform="rotate(-35 25 17)"/><ellipse cx="17" cy="19" rx="6" ry="10" fill="#22443f"/><circle cx="12.500" cy="9" r="4" fill="#d8321f"/><circle cx="21.500" cy="9" r="4" fill="#d8321f"/></svg>';
let shown = -1, livesShown = -1;
function hud(force) {
  if (force) shown = livesShown = -1; if (shown !== G.score) { shown = G.score; $('score').textContent = money(G.score); }
  if (livesShown !== G.lives) { livesShown = G.lives; $('lives').innerHTML = Array.from({ length: CFG.lives }, (_, i) => icon.replace('<svg', `<svg class="${i < G.lives ? '' : 'gone'}"`)).join(''); }
  const s = Math.max(0, Math.ceil(G.time)); $('clock').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('clock').className = s <= 20 ? 'low' : '';
  const bar = (i, v) => { $(i).style.transform = `scaleX(${clamp(v, 0, 1)})`; }; bar('hunger', G.hunger / 100); here.forEach((p, i) => { const r = $('who').children[i], hot = p.armed && p.state !== 'home' && p.state !== 'search'; if (!r) return; r.querySelector('u').style.transform = `scaleX(${clamp(p.alert / 100, 0, 1)})`; r.className = hot ? 'hot' : ''; r.lastChild.textContent = p.status + (p.rage > 60 ? '（火滾）' : ''); });  bar('dash', 1 - fly.cool / CFG.fly.dashCool); $('hunger').className = G.hunger < 25 ? 'low' : '';
  $('combo').textContent = G.chain && G.chain.n > 1 ? `連環 ×${G.chain.n}` : '';
  if (isTouch()) { const food = landing?.it?.k.food; $('bland').textContent = fly.landed ? '起飛' : food ? '食' : '降落'; $('bland').classList.toggle('dim', !fly.landed && !landing); $('bdash').classList.toggle('dim', fly.cool > 0); $('tip').textContent = fly.dead ? '' : fly.eating ? `食緊${fly.eating.k.name}……` : !fly.landed && food ? `撳「食」降落食${landing.it.k.name}` : ''; }
  else $('tip').textContent = fly.dead ? '' : fly.eating ? `食緊${fly.eating.k.name}……　E 起飛` : fly.landed ? 'E 起飛　左鍵衝刺走人' : landing ? `E 降落${landing.it ? (landing.it.k.food ? '食' : '喺') + landing.it.k.name : ''}` : '';
  const sp = $('speech'), who = speaker || here[0], p = who.pos.clone().setY(18.5 + who.jump + who.base).project(cam), on = performance.now() < sayUntil && p.z < 1 && roomOf(who.pos.x, who.pos.z) === roomOf(fly.pos.x, fly.pos.z); sp.style.display = on ? 'block' : 'none';
  if (on) sp.style.transform = `translate(${clamp((p.x + 1) / 2 * innerWidth, 130, innerWidth - 130)}px,${clamp((1 - p.y) / 2 * innerHeight, 118, innerHeight - 170)}px) translate(-50%,-100%)`;
}
let last = performance.now(), acc = 0, fps = 60, slow = 0;
function render(dt, t) {
  fan.rotation.y += dt * 5; if (state !== 'pause') tvTick(dt, groups[0].visible); if (groups[1].visible) pcTick(dt);
  { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60; [(d.getHours() % 12 + m / 60) / 12, m / 60, Math.floor(s) / 60].forEach((v, i) => { clockHands[i].rotation.z = -v * Math.PI * 2; }); }
  if (state === 'play') { if ((scan -= dt) <= 0) { scan = LITE ? .16 : .1; landing = fly.landed || fly.dead ? null : findLanding(); } drawFly(dt, t); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t -= dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(.01, p.t * 2.5)); if (p.t <= 0) { scene.remove(p.m); p.m.geometry.dispose(); puffs.splice(i, 1); } }
  drawCam(dt, t); if (state === 'play') { cam.getWorldDirection(aimP); updateAudio({ pos: fly.pos, fwd: aimP, up: V(0, 1, 0).applyQuaternion(cam.quaternion), here, tvOn: items.some((i) => i.kind === 'tv' && !i.dead), pcOn: items.some((i) => i.kind === 'monitor' && !i.dead), fanSpeed: 1 }); hud(); buzz(fly.dead || fly.landed || freeze > 0 ? 0 : .35 + fly.vel.length() / 40, fly.vel.length() / 15); }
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
  const d = lights.dust.geometry.attributes.position; for (let i = t * 60 % 3 | 0; i < d.count; i += 3) { d.array[i * 3] += Math.sin(t * .4 + i) * .004; d.array[i * 3 + 1] += Math.cos(t * .3 + i * 2) * .004; } d.needsUpdate = true;
  if (!lights.tv) return; const T0 = tvState(), tv = find('tv'), lamp = find('lamp'), pc = find('monitor');
  lights.tv.intensity = tv && vis[0] ? 26 + Math.sin(t * 7) * 3 + Math.sin(t * 23) * 3 : 0; lights.tv.color.setHex(T0.noise > 0 ? 0xdfe8ff : TVC[T0.ch]);
  if (lamp) lights.lamp.position.copy(lamp.mesh.position).add(V(0, 4.4, 0).applyQuaternion(lamp.mesh.quaternion)); lights.lamp.intensity = lamp && vis[0] ? 55 : 0; lights.pc.intensity = pc && vis[1] ? 24 + Math.sin(t * 11) * 4 : 0;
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
  const door = (d) => { ds.center.set((d.x0 + d.x1) / 2, 9.7, (d.z0 + d.z1) / 2); ds.radius = 10.4; return frustum.intersectsSphere(ds); }; if (r && door(DOORS[r - 1])) vis[0] = true; if (vis[0]) for (const d of DOORS) if (door(d)) vis[d.to] = true;
  groups.forEach((g, i) => { g.visible = vis[i]; }); const show = (m) => { const k = roomOf(m.position.x, m.position.z); m.visible = k < 0 || vis[k]; }; for (const i of items) if (!i.dead) show(i.mesh); for (const s of shards) show(s.mesh); for (const s of shoes) show(s.mesh); for (const p of here) { const k = roomOf(p.pos.x, p.pos.z); p.rig.visible = k < 0 || vis[k] || p.armed; }
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; fps += (1 / Math.max(dt, .001) - fps) * .05;
  if (state === 'play') { acc = Math.min(acc + dt, 4 / 60); while (acc >= 1 / 60 && state === 'play') { tick(1 / 60); acc -= 1 / 60; } }
  render(dt, now / 1000);
  if (state === 'play') { slow = fps < (LITE ? 26 : 42) ? slow + dt : 0; // 唔夠順：先降解像度，再熄額外光源，最後再降
    if (slow > 3) { slow = 0; const q = Math.min(quality, devicePixelRatio); if (q > 1.15) { quality = Math.max(1.1, q - .3); resize(); } else if (lights.beam?.visible) extras(false); else if (q > .8) { quality = .8; resize(); } } }
  if (debug) $('dbg').textContent = `FPS ${fps.toFixed(0)}\n活動物件 ${world.bodies.filter((b) => b.type === 1 && b.sleepState !== 2).length}\n碎片 ${shards.length}\n${here.map((p) => p.kind + ' ' + p.state).join('\n')}\n畫面 ${gl.info.render.calls}`;
  if (!window.__stop) requestAnimationFrame(frame);
}
function extras(on) { for (const k of ['beam', 'tv', 'lamp', 'pc']) if (lights[k]) lights[k].visible = on; lights.key.intensity = LITE ? 2.3 : on ? 1.35 : 2; }
function setLow(v) { opt.low = v; store.set('opt', opt); $('low').checked = v; quality = v ? 1 : LITE ? 1.5 : 2; extras(!v); resize(); }
$('low').onchange = (e) => setLow(e.target.checked); if (opt.low) setLow(true);
reset(); drawDiff(); gl.shadowMap.needsUpdate = true; roomMirror(); $('start').disabled = false; $('start').textContent = '開始搗亂'; if (debug) window.__fly = { opt, T, C, G: () => G, probe, sfx, stick, view: () => [yaw, pitch], fly, crew, here: () => here, cast, roomOf, blocked, findPath, cull, killed, shoes, items, shards, sys, world, tick, render, keys, play, state: () => state, setLook: (a, b) => { yaw = a; pitch = b; }, toggleLand, dash, findLanding, frame, pushItem, pushOut, tvState, tvTick, cam, scene, gl };
requestAnimationFrame(frame);
