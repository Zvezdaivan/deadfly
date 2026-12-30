import * as T from '../vendor/three.module.js';
import * as C from '../vendor/cannon-es.js';
import { CFG } from './config.js';
import { store } from './store.js';
import { groups, buildRoom, XE, PIANO, sweep, pushOut, fan, foam, clockHands, lights } from './room.js';
import { buildRoach, crawl, airborne, glide, hiding, onSurface, R as RR } from './roach.js';
import { art, artURL, face } from './art.js';
import { mat, LITE, MODE, PHONE, TIER, HDFAIL } from './kit.js';
import { DEF, SCENE, MAPS, MAPMODE, seen, played, draw, goMap } from './scene.js';
import { buildStage } from './stage.js';
import { makeGims } from './gims.js';
import { makeWreck } from './wreck.js';
import { makeBrood } from './brood.js';
import { deal, newStats, grade } from './jobs.js';
import { draw as printPaper, snapshot } from './paper.js';
import { stick, isTouch, setupTouch } from './touch.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { tvTick, tvNews, tvState, pcTick, pcMat } from './tv.js';
import { ROOMS, DOORS, roomOf, blocked, findPath } from './nav.js';
import { Items, items, shards, shoes, pushItem } from './items.js';
import { Person, NAMES } from './people.js';
import { setSpeech, hkVoice, initAudio, setVolume, buzz, sfx, updateAudio, hushAudio, probe } from './audio.js';

const $ = (i) => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), money = (n) => 'HK$' + n.toLocaleString('en-HK');
const debug = new URLSearchParams(location.search).has('debug');
// 設定同紀錄喺 store.js

let gl;
try { gl = new T.WebGLRenderer({ canvas: $('view'), antialias: true }); } catch { $('lead').textContent = '你個瀏覽器開唔到 3D 畫面（WebGL）。請開啟硬件加速，或者換 Chrome／Edge 再試。'; $('start').hidden = true; throw new Error('no webgl'); }
gl.shadowMap.enabled = true; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
const scene = new T.Scene(); scene.background = new T.Color(0x1a120c); { const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; p.dispose(); }
const cam = new T.PerspectiveCamera(68, 1, .1, DEF ? 260 : 120);
let quality = LITE ? 1.5 : 2, wide = 68; // 流暢度唔夠會自動降低解像度
const resize = () => { gl.setPixelRatio(Math.min(devicePixelRatio, quality)); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; wide = cam.aspect < 1 ? 86 : 68; cam.updateProjectionMatrix(); };
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 350)); resize();
$('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pause(); $('lead').textContent = '部機記憶體唔夠，畫面停咗。閂咗其他分頁，再重新載入呢頁。'; });

// 逐件郁緊嘅物件同其他嘢比對外框。引擎自帶嗰款淨係第一局排一次次序，重開局之後會漏咗枱面
class Pairs extends C.Broadphase {
  collisionPairs(w, p1, p2) {
    const live = [], rest = []; for (const b of w.bodies) { if (!b.boxed) { b.boxed = true; b.updateAABB(); } (b.type === C.Body.STATIC || b.sleepState === C.Body.SLEEPING ? rest : live).push(b); } // 第一次見到就按真正位置計返外框
    live.forEach((a, i) => { for (const b of rest) if (this.needBroadphaseCollision(a, b)) this.intersectionTest(a, b, p1, p2); for (let j = i + 1; j < live.length; j++) if (this.needBroadphaseCollision(a, live[j])) this.intersectionTest(a, live[j], p1, p2); });
  }
}
const world = new C.World({ gravity: new C.Vec3(0, -CFG.gravity, 0), allowSleep: true }); world.broadphase = new Pairs(); world.broadphase.useBoundingBoxes = true; world.solver.iterations = 8;
const ground = new C.Material(), stuff = new C.Material();
world.addContactMaterial(new C.ContactMaterial(ground, stuff, { friction: .45, restitution: .25 })); world.addContactMaterial(new C.ContactMaterial(stuff, stuff, { friction: .35, restitution: .3 }));
const FREE = !!DEF && !DEF.cast; // 未有人物：淨係試場，唔計時、即刻識跳識飛
if (DEF) buildStage(DEF, scene, world, ground); else buildRoom(scene, world, ground); if (DEF?.sky) scene.background = new T.Color(DEF.sky);
const NOBODY = { say() {}, name: '', pos: new T.Vector3(0, -99, 0), jump: 0, base: 0, kind: 'none' };

// ---------- 曱甴 ----------
const flyG = buildRoach(); scene.add(flyG);
const spot = new T.Mesh(new T.CircleGeometry(.4, 18), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .35, depthWrite: false })); scene.add(spot); // 高度影
const HOME = DEF ? V(DEF.spawn[0], RR, DEF.spawn[1]) : V(25.2, RR, -16.4), fly = { pos: V(), vel: V(), normal: V(0, 1, 0), dir: V(0, 0, -1), on: true, landed: true, time: 0, safeAt: HOME.clone(), head: V(-1, 0, 1) };
const puffs = []; const puffM = mat(0xfff5dc);
const puff = (p) => { for (let i = 0; i < 6; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(.22, 0), puffM); m.position.copy(p); scene.add(m); puffs.push({ m, v: V((Math.random() - .5) * 12, Math.random() * 6, (Math.random() - .5) * 12), t: .4 }); } };

// ---------- 局面 ----------
let state = 'menu', yaw = 0, pitch = 0, G = {}, shake = 0, freeze = 0, sayUntil = 0, locked = false, fallback = false, edge = 0, show = null;
const keys = new Set(), opt = store.get('opt', { sens: 1, vol: .6, inv: false }); if (!CFG.diff[opt.diff]) opt.diff = 'easy';
const bestKey = (d) => (DEF ? SCENE + '-' : '') + 'best-v' + CFG.scoreVersion + (d === 'easy' ? '' : '-' + d); // 三級紀錄分開計
const sys = new Items(scene, world, stuff, damage);
let actor = null, speaker = null; // 最近出手嗰個、講緊嘢嗰個
const hooks = { say, killed, shake: (v) => { shake = Math.max(shake, v); }, puff, actor: (p) => { actor = p; }, people: () => here, scared, felled, gone, sham: () => fly.sham > 0 && (G.level || 0) < CFG.sham.heat, swept: () => killed('sweep'), hidden: () => hooks.sham() || fly.hid || gim?.dark > .5 || wreck?.veiled(fly.pos), flying: () => fly.wing > 0, ambush: () => !fly.hid && fly.out < 2.5, area: (p) => ROOMS[Math.random() < .3 ? 0 : Math.max(0, roomOf(p.pos.x, p.pos.z))], diff: () => HD[G.level > 2 ? G.level : 0], heat: () => G.level || 0, spotted, slot, trace: () => G.level >= 3 && G.last ? { p: G.level >= 5 && !fly.dead ? fly.pos : G.last, r: CFG.heat.spread[G.level] } : null };
// 三級以上：全屋放低手頭嘢一齊搵，眼利啲、追耐啲
let HD = {}; const heatDiff = () => { const b = CFG.diff[G.diff] || CFG.diff.easy; HD = { 0: b }; for (const l of [3, 4, 5]) HD[l] = { ...b, hunt: 2, notice: b.notice * (1 + l * .12), patience: b.patience * 1.5, cool: .15 }; };
const CAST = DEF?.cast ? DEF.cast.filter((k) => !LITE || !DEF.lite.includes(k)) : []; // 手機六個人
const crew = Object.fromEntries((DEF ? CAST : ['mum', 'girl', 'dad', 'gran']).map((k) => [k, new Person(k, scene, world, stuff, sys, hooks)])); let here = [];
function cast(extra = Math.random() < .5 ? 'dad' : 'gran') { // 阿媽、阿女必在；阿爸、阿嫲抽一個
  if (FREE) { here = []; actor = NOBODY; return whoHud(); }
  if (DEF) { here = CAST.map((k) => crew[k]); for (const p of here) { p.enter(true); p.dest = null; } actor = here[0]; return whoHud(); }
  here = [crew.mum, crew[extra], crew.girl]; for (const k in crew) { const p = crew[k]; p.enter(here.includes(p), k === 'girl' ? 1 : undefined); p.dest = null; } if (extra === 'gran' && crew.gran.spot.act === 'stir') crew.mum.enter(true, 0); crew.girl.stay = crew.girl.rest0 = 1e9; actor = here[0]; whoHud(); }
const wreck = DEF?.cast ? makeWreck({ blocked, roomOf, scene, fly, items, shards, sys, sfx, world, stuff, top: DEF.ceil, people: () => here, toast, note: feed, busy: () => !!gim?.active, actor: (p) => { actor = p || here.slice().sort((a, b) => a.pos.distanceTo(fly.pos) - b.pos.distanceTo(fly.pos))[0]; }, scare: (p, v) => scared(p, v, 'near'), black: (t) => gim?.blackout(t), shake: (v) => { shake = Math.max(shake, v); }, onBreak: (it) => DEF.onBreak?.(it) }) : null; if (wreck) sys.onReset = () => { wreck.begin(); DEF.renew?.(); };
// ---------- 一竇細曱甴 ----------
const PAR = CFG.par[SCENE], brood = makeBrood({ scene, items, sys, sfx, here: () => here, puff,
  shock: (p, v) => { if (p.cine || p.state === 'faint' || p.state === 'stare') return; p.scare = Math.min(100, p.scare + v); p.eye = p.eye || p.pos; p.flail = 1; scared(p, v, 'baby'); if (['panic', 'crazy', 'cower', 'rise'].includes(p.state)) return; p.woken = true; p.go(p.scare >= 80 ? 'crazy' : 'panic'); p.say('baby', true); sfx.scream(p.voice, p.headAt(), .7); },
  hatched: (n) => { G.st.baby += n; toast(`爆蛋！${n} 隻細曱甴出動`, 1700); shake = Math.max(shake, .35); snap(6, .5); }, squish: (p, who) => { puff(p); sfx.smack(p); feed(`${who.name}踩中一隻細曱甴`); } });
// 掃把：執曱甴嗰陣先攞出嚟
const broom = new T.Group(); { const a = new T.Mesh(new T.CylinderGeometry(.13, .13, 11, 10), mat(0xb98546, { roughness: .6 })); a.position.y = 5; const b = new T.Mesh(new T.BoxGeometry(2.7, .7, .7), mat(0x8c2f22)); const c = new T.Mesh(new T.CylinderGeometry(1.32, 1.75, 1.7, 14), mat(0xd9b25a, { roughness: .95 })); c.scale.z = .3; c.position.y = -1.05; broom.add(a, b, c); for (const m of [a, b, c]) m.castShadow = true; broom.visible = false; scene.add(broom); }
function drawBroom() { const p = here.find((q) => q.state === 'fetch' && q.armed); broom.visible = !!p && !!p.hands[0]; if (!broom.visible) return; const h = p.hands[0].position, v = h.clone().sub(p.tip); if (v.lengthSq() < .01) v.set(0, 1, 0); broom.quaternion.setFromUnitVectors(UP, v.normalize()); broom.position.copy(p.tip).addScaledVector(v, 1.2); }
const cinema = () => show?.phase === 'stare' || !!gim?.active, WORDS = { ...{ all: '全屋', family: '全家', news: '一家人全屋通緝一隻曱甴' }, ...DEF?.words };
let starT = 0, starH = ''; const short = (g) => g.lv === 2 && !(G.scare >= CFG.roach.needFly) ? '識飛先' : g.lv === 1 && !(G.scare >= CFG.roach.needJump) ? '識跳先' : ''; function drawStars() { const e = $('stars'); e.hidden = !G.jobs; if (!G.jobs) return; const [n, m] = gim ? gim.stars() : [0, 0], jd = G.jobs.filter((j) => j.done).length; const h = `<b>${gim ? `★ ${n}/${m}　` : ''}任務 ${jd}/3<i></i></b>` + G.jobs.map((j) => { const v = Math.min(j.need, j.get(G)); return `<span class="job ${j.done ? 'done' : ''}">${j.done ? '☑' : '☐'} ${j.text}${j.done || j.need === 1 ? '' : `<small>${j.need >= 1000 || j.id === 'crawl' ? money(v) : `${v}/${j.need}`}</small>`}</span>`; }).join('') + (gim ? '<em>做齊任何三個，解鎖重頭戲</em>' : '') + (gim?.list || []).map((g) => `<span class="${g.done ? 'done' : g.id === 'final' ? g.open ? 'open' : 'shut' : g.wait || short(g) ? 'wait' : ''}">${g.done ? '★' : '☆'} ${g.name}${g.done || !g.star ? '' : short(g) ? `<small>${short(g)}</small>` : g.wait ? '<small>等人返位</small>' : ''}</span>`).join(''); if (h !== starH) e.innerHTML = starH = h; }
function whoHud() { $('who').hidden = !here.length; $('who').classList.toggle('crowd', !!DEF); $('who').innerHTML = here.map((p) => `<label>${p.name} <i><u></u></i><span></span></label>`).join(''); }

function reset() { document.body.classList.remove('news'); cardQ = []; brood.reset(); broom.visible = false; shot = null; shotQ = null; for (const k in crew) crew[k].fooled = -99;
  G = { diff: opt.diff, score: 0, time: CFG.round, lives: CFG.lives, scare: 0, fuel: 0, downs: 0, level: 0, heat: 0, top: 0, lost: 0, last: null, bill: new Map(), bonus: 0, chain: null, t: 0, st: newStats(), jobs: deal(PAR), jobSum: 0, eggs: 0, eggc: 0 };
  heatDiff(); drawHeat(); sys.reset(); gim?.reset(); cast(); show = { phase: 'wait', t: 0 }; if (foam) foam.visible = false; bathLight(false); if (FREE) { G.scare = CFG.roach.needFly; G.fuel = 1; } spawnFly(); fly.time = 0; freeze = 0; $('feed').textContent = ''; $('toast').className = ''; hud(true);
}
function spawnFly() { fly.pos.copy(HOME); fly.vel.set(0, 0, 0); fly.normal.set(0, 1, 0); yaw = DEF ? DEF.spawn[2] : 2.36; pitch = -.2; Object.assign(fly, { on: true, landed: true, dead: false, safe: 2.5, dash: 0, cool: 0, respawn: 0, wing: 0, hid: false, out: 99, rest: false, sham: 0, shamCool: 0 }); flyG.visible = true; fly.safeAt.copy(fly.pos); flyG.scale.setScalar(1.15); camN.set(0, 1, 0); }
// ---------- 拖鞋級別 ----------
function addHeat(v, least = 0) {
  if (state !== 'play') return; const was = G.level; G.heat = Math.min(5.99, Math.max(G.heat + v * HD[0].rate, least)); G.level = Math.min(5, Math.floor(G.heat)); if (G.level > was) levelUp(was);
}
function levelUp(was) {
  const L = G.level; G.top = Math.max(G.top, L); G.lost = 0; G.last ||= fly.pos.clone(); sfx.level(L, true); drawHeat(true); if (L >= 2) toast(['', '', '有人嗌救兵！', `${WORDS.family}出動搵你！`, '拖鞋雨嚟緊！', `五隻拖鞋！\n${WORDS.all}人殺到！`][L], 1900);
  if (was < 2 && L >= 2) { const free = here.filter((p) => ['busy', 'home', 'sit'].includes(p.state) && !p.sleepy && p.kind !== 'girl').sort((a, b) => a.pos.distanceTo(fly.pos) - b.pos.distanceTo(fly.pos))[0]; if (free) { free.dest = spotNear(G.last); free.go('come'); } }
  if (L >= 3) for (const p of here) if (['search', 'look', 'come'].includes(p.state)) p.begin('search'); // 收到風，即刻改方向
  if (L === 5) { shake = Math.max(shake, .5); tvNews(`最新消息：${WORDS.news}，拖鞋級別升至最高！　　`); }
}
const spotNear = (p) => V(p.x, 0, p.z);
function spotted(p, b) { if (p.state === 'stare') return; G.last = fly.pos.clone(); addHeat(CFG.heat.seen[b], 1); }
// 同一時間最多幾多個人出手，其他人守住先
function slot(p) { let n = 0; for (const o of here) if (o !== p && (o.state === 'windup' || o.state === 'swing')) n++; return n < Math.max(1, HD[0].slots - (G.level < 3 ? 1 : 0)); }
function stepHeat(dt) { if (FREE) { G.fuel = Math.min(1, G.fuel + dt * .35); return; }
  const L = G.level; if (!L) return; if (here.some((p) => p.sees)) { G.last.copy(fly.pos); if (G.lost > .8) drawHeat(); G.lost = 0; addHeat(CFG.heat.watch * dt); }
  else if (!fly.dead) { const was = G.lost; G.lost += dt * (fly.hid ? 1.4 : 1); if (was <= .8 && G.lost > .8) drawHeat(); if (G.lost > CFG.heat.lose[L] * HD[0].calm) { G.heat = L - 1 + .15; G.level = L - 1; G.lost = 0; if (L === 4) G.st.slip++; sfx.level(L, false); drawHeat(); if (L === 1) { G.heat = 0; feed('佢哋放棄咗，唔再搵你'); } else feed(`甩開佢哋：跌返 ${L - 1} 隻拖鞋`); } }
  if (G.level >= 3) { for (const p of here) if ((p.state === 'busy' || p.state === 'home') && !p.sleepy && (p.kind !== 'girl' || G.level >= 5)) p.go('search'); if ((G.beat = (G.beat || 0) - dt) <= 0) { G.beat = 1.15 - G.level * .13; sfx.pulse(G.level); } }
}
const HN = ['', '有人追你', '有人嗌救兵', WORDS.all + '搜你', '個個飛拖鞋', WORDS.all + '殺到']; function drawHeat(pop) { const e = $('heat'), L = G.level || 0; $('heatn').textContent = HN[L]; [...e.querySelectorAll('svg')].forEach((q, i) => { q.classList.toggle('on', i < L); q.classList.toggle('last', i === L - 1); }); e.className = [L >= 5 ? 'max' : '', G.lost > .8 ? 'lose' : ''].join(' '); if (pop) { void e.offsetWidth; e.classList.add('pop'); } e.setAttribute('aria-label', `拖鞋級別 ${L} 隻${L ? '：' + HN[L] : ''}`); }
// ---------- 驚嚇度、能力 ----------
function scared(p, v, why) {
  if (state !== 'play' || v <= 0) return; const C = CFG.roach, was = G.scare; G.scare += v; if (p?.id) G.st.who.add(p.id); const quiet = why === 'baby' && G.t - (G.babyT ?? -9) < 1.4; if (why === 'baby' && !quiet) G.babyT = G.t; if (why !== 'show' && !quiet) sfx.boo(); if (why !== 'gim' && !quiet) feed(`${p.name}${{ far: '見到你', feet: '腳邊有嘢', face: '貼面見到你', pop: '俾你嚇餐死', near: '見到人暈低', show: '同你對望咗', sham: '以為你死咗', baby: '腳邊成竇嘢' }[why] || '嚇親'}　驚嚇 +${v}`);
  if (was < C.needJump && G.scare >= C.needJump) tell('jump', '識跳喇！', isTouch() ? '撳「跳」跳上枱面' : '撳 Space 跳上枱面');
  if (was < C.needFly && G.scare >= C.needFly) { G.fuel = 1; tell('fly', '識飛喇！', isTouch() ? '跳起之後再撳一次就飛，飛中人會暈低' : '跳起之後再撳 Space 就飛，飛中人會暈低'); }
  else if (G.scare >= C.needFly && fly.wing <= 0) G.fuel = Math.min(1, G.fuel + v / C.refill);
  if (was < C.needEgg && G.scare >= C.needEgg) { G.eggs = 1; tell('egg', '識生蛋喇！', isTouch() ? '撳「生蛋」，幾秒後爆出一竇細曱甴幫手' : '撳 F 生蛋，幾秒後爆出一竇細曱甴幫手'); }
  else if (G.scare >= C.needEgg && G.eggs < 1 && (G.eggc += v / CFG.brood.fill) >= 1) { G.eggs = 1; G.eggc = 0; feed('又有得生蛋喇'); }
}
// 學識跳、飛：做緊戲、中間有大字就等一等；兩樣一齊解鎖淨係講飛；重頭戲做完先識嘅，喺側邊講聲就算
let cardQ = []; const tell = (k, h, s) => { if (k === 'fly') cardQ = cardQ.filter((c) => c.k !== 'jump'); cardQ.push({ k, h, s, t: 0 }); };
function stepCard(dt) { const c = cardQ[0]; if (!c || $('card').className) return; c.t += dt; if ($('toast').className && c.t < 6) return; cardQ.shift(); if (gim?.done().final && c.k !== 'egg') { sfx.unlock(); feed(`${c.h}${c.s}`); } else unlock(c.k, c.h, c.s); }
let cardT; function unlock(k, h, s) { sfx.unlock(); $('toast').className = ''; $('card').innerHTML = `${art(k)}<div><b>${h}</b><span>${s}</span></div>`; $('card').className = 'on'; clearTimeout(cardT); cardT = setTimeout(() => { $('card').className = ''; }, 3400); }
function felled(p, seg) { // 有人冧低：旁邊嘅人會俾佢壓埋，見到嘅人會更驚
  G.downs++; snap(5, .3); G.last = fly.pos.clone(); addHeat(CFG.heat.faint, 1); toast(`${p.name}暈咗！`, 1500); const q = V();
  for (const o of here) if (o !== p) { const m = o.pos.clone().setY(6), v = o.pos.clone().sub(p.pos), l = v.length() || 1, on = (e, r) => l < r && v.dot(e) / l > .5; if (seg.closestPointToPoint(m, true, q).distanceTo(m) < 5 || on(p.fall, 11) || on(p.push, 7.5)) { if (o.faint(v.setY(0))) { G.st.domino++; toast('冧骨牌！', 1600); } } else if (roomOf(o.pos.x, o.pos.z) === roomOf(p.pos.x, p.pos.z)) o.shock(25, 'near'); }
}
function gone() {}
// ---------- Gimmick ----------
// 鏡頭畀牆或者傢俬遮住就拉近；搵返附近企得落腳嘅位；拍扁隻曱甴；閃光燈
const clearCam = (f, o) => { const k = sweep(f, o, .35); return k < 1 ? f.clone().lerp(o, Math.max(.25, k * .95)) : o; }, nearClear = (p) => { for (let r = 0; r < 12; r += 1) for (let a = 0; a < 6.28; a += .6) { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (!blocked(x, z) && roomOf(x, z) >= 0) return V(x, 0, z); } return p; };
const gim = DEF?.cast ? makeGims({ moved: () => wish(ahead()).lengthSq() > .04 || fly.wing > 0 || !fly.on && fly.vel.y > 0, unsham, wreck, clearCam, nearClear, squash: (k) => { fly.flat = k; }, flash: () => { const e = $('veil'); e.textContent = ''; e.style.background = '#fff'; e.hidden = false; setTimeout(() => { e.hidden = true; e.style.background = ''; }, 130); }, black: (s) => { const e = $('veil'); e.hidden = s === null; if (s !== null) e.textContent = s; }, scene, fly, crew, items, sys, sfx, blocked, findPath, roomOf, say, toast, note: feed, actor: (p) => { actor = p; }, shake: (v) => { shake = Math.max(shake, v); }, heat: (v) => { G.last ||= fly.pos.clone(); addHeat(v, 1); }, cool: () => { G.heat = Math.max(0, G.level - 1); G.level = Math.floor(G.heat); G.fuel = 1; drawHeat(); }, scare: (p, v, name) => { scared(p, v, 'gim'); feed(`${name}　驚嚇 +${v}`); sfx.unlock(); }, cine: (v) => { $('hud').classList.toggle('cine', v); document.body.classList.toggle('cine', v); if (v) { $('toast').className = ''; sayUntil = 0; } }, drawList: drawStars }) : null;
function bathLight(on) { if (G.bath !== on) { G.bath = on; if (state === 'play') sfx.tap(on); } }
// ---------- 阿女廁所嗰幕 ----------
const MIRROR = { x0: -38.4, x1: -32.6, y0: 10.9, y1: 17.8, z: 20.2 }, BV = (x, y, z) => V(x - 6, y, z + 37.4); // 廁所成組搬咗位
const toDesk = (g) => { g.sleepy = false; if (g.state === 'busy') { g.leaving = true; g.state = 'rise'; } else { g.spot = g.spots[1]; g.sit = 0; } };
function stepShow(dt) { // 回傳 true = 定住其他嘢，淨係做戲
  if (DEF) return false;
  const g = crew.girl, S = show; S.t += dt;
  if (S.phase === 'wait' && G.t > CFG.show.at && g.state === 'busy' && g.scare < 40) { S.phase = 'walk'; S.t = 0; g.sleepy = true; g.leaving = true; g.next = null; g.state = 'rise'; toast('阿女要刷牙瞓覺\n去廁所塊鏡度等佢！', 3200); }
  else if (S.phase === 'walk') { if (roomOf(g.pos.x, g.pos.z) === 3) bathLight(true); if (g.state === 'busy') { S.phase = 'brush'; S.t = 0; S.on = S.peek = 0; g.stay = g.rest0 = 1e9; } else if (!['rise', 'home', 'sit'].includes(g.state)) { S.phase = 'done'; toDesk(g); } }
  else if (S.phase === 'brush') {
    if (g.state !== 'busy') { S.phase = 'done'; toDesk(g); return false; } // 中途俾佢見到
    const p = fly.pos, at0 = !fly.dead && p.z < MIRROR.z + 1 && p.x > MIRROR.x0 && p.x < MIRROR.x1 && p.y > MIRROR.y0 && p.y < MIRROR.y1; S.on = at0 ? S.on + dt : 0;
    // 佢半瞓半醒：喺洗手盆附近流連太耐先會提早發現你
    S.peek = !at0 && !fly.dead && !fly.hid && p.z < g.pos.z - .5 && p.y > 7 && p.distanceTo(g.headAt()) < 6.5 ? S.peek + dt : Math.max(0, S.peek - dt); if (S.peek > 1.6) { S.phase = 'done'; g.sleepy = false; g.begin('panic'); toDesk(g); g.shock(40, 'face'); return false; }
    if (S.on > .25) { S.phase = 'stare'; S.t = 0; g.sleepy = false; g.state = 'stare'; g.hands[0].visible = true; fly.vel.set(0, 0, 0); fly.dash = 0; fly.wing = 0; g.say('stare', true); $('hud').classList.add('cine'); }
    else if (S.t > CFG.show.wait) { S.phase = 'done'; g.say('bye', true); toDesk(g); }
  }
  else if (S.phase === 'stare') {
    fly.safe = Math.max(fly.safe, .1); fly.pos.lerp(V(-35.5, 14.3, MIRROR.z + RR), 1 - Math.exp(-5 * dt)); fly.normal.set(0, 0, 1); fly.on = true; g.gape = S.t > 1.15 ? 1.4 : .3;
    if (S.t > 1.15 && !S.yelled) { S.yelled = true; g.say('scream', true); sfx.scream('girl', g.headAt(), 1.5); shake = .7; g.flail = 1; scared(g, CFG.show.bonus, 'show'); G.last = fly.pos.clone(); addHeat(CFG.heat.show, 2); g.scare = 100; tvNews('最新消息：有女子刷牙期間目擊曱甴，全家震驚！　　'); }
    if (S.yelled) { g.flail = 1; if (S.t < 2.3) for (let i = 0; i < 2; i++) froth(g.headAt().add(V(0, -.7, -1.5))); if (S.t > 1.5) foam.visible = true; if (S.t > 1.45 && !S.swept) { S.swept = true; actor = g; for (const it of items) { const q = it.mesh.position; if (!it.dead && q.x > -39.5 && q.x < -32 && q.z > 19.4 && q.z < 23.8 && q.y > 7) sys.strike(it, V((q.x > -35.5 ? 1 : -1) * (6 + Math.random() * 7), 5 + Math.random() * 5, 9 + Math.random() * 8), 0); } } }
    if (S.t > 2.7) { S.phase = 'after'; S.t = 0; g.gape = 0; toDesk(g); g.begin('crazy'); fly.safe = 1.6; $('hud').classList.remove('cine'); yaw = Math.PI; pitch = -.1; const m = crew.mum; if (here.includes(m) && m.state !== 'faint') { m.dest = V(-27.4, 0, 14.4); m.go('come'); m.say('come', true); } }
    return true;
  }
  else if (S.phase === 'after' && S.t > 25) { S.phase = 'done'; }
  if ((S.phase === 'done' || S.phase === 'after') && G.bath && S.t > 2 && roomOf(g.pos.x, g.pos.z) !== 3) bathLight(false);
  return false;
}
function froth(p) { const m = new T.Mesh(new T.IcosahedronGeometry(.13 + Math.random() * .12, 1), frothM); m.position.copy(p); scene.add(m); puffs.push({ m, v: V((Math.random() - .5) * 9, Math.random() * 5 - 1, -9 - Math.random() * 7), t: .4 }); }
const frothM = mat(0xffffff, { roughness: .3 });
function damage(it, gain, broke) {
  G.score += gain; const kid = it.by !== undefined && G.t - it.by < 4; if (broke) { G.st.broke++; if (kid) G.st.brood++; } if (G.scare < CFG.roach.needFly) G.st.crawl += gain; const id = it.kind + (broke ? '' : '-d'), key = `${it.k.name}${broke ? '' : '（跌親）'}`;
  if (broke && it.paid0) { const o = G.bill.get(it.kind + '-d'); if (o) { o.n--; o.sum -= it.paid0; if (!o.n) G.bill.delete(it.kind + '-d'); } gain += it.paid0; }
  const l = G.bill.get(id) || { name: key, n: 0, sum: 0 }; l.n++; l.sum += gain; G.bill.set(id, l); if (!broke) it.paid0 = gain;
  if (broke || gain >= 10) feed(`${it.k.name} ${broke ? '爛咗' : '跌咗'}　+${money(gain)}`);
  const who = actor || here[0] || NOBODY;
  if (G.level > 0 || here.some((p) => p.sees)) addHeat(Math.min(DEF ? 1.5 : 9, gain / CFG.heat.cost)); if (!broke) return; sfx.cash(); if (it.k.price >= 150 && it.kind !== 'tv') tvNews(`最新消息：${it.k.name}證實打爛，損失 ${money(it.k.price)}！　　${who.name}：唔關我事，係隻曱甴！　　`);
  if (!G.chain) G.chain = { t: CFG.comboWindow, n: 0, sum: 0 }; G.chain.n++; G.chain.sum += gain;
  if (it.kind === 'statue') { freeze = 1; sfx.gong(); toast(CFG.statue === 'cat' ? '招財貓爛咗！' : '有怪莫怪！', 2200); who.say(CFG.statue === 'cat' ? 'cat' : 'statue', true); }
  else if (it.kind === 'guan') { freeze = .8; toast('關二哥，有怪莫怪！', 2200); }
  else if (gim?.active) { /* 做緊戲，唔好搶對白 */ } else if (it.kind === 'tv') { toast('電視冇咗！', 1800); who.say('tv', true); } else who.say('broke', gain >= 200);
}
function flushChain() { const c = G.chain; if (!c) return; G.chain = null; G.st.combo = Math.max(G.st.combo, c.n); if (c.n >= CFG.comboCount) { const b = Math.round(c.sum * CFG.comboBonus); G.score += b; G.bonus += b; toast(`連環破壞 ×${c.n}　+${money(b)}`, 1500); } }
function killed(why) {
  if (fly.dead || fly.safe > 0 || state !== 'play') return; G.heat = Math.max(0, G.level - CFG.heat.death); G.level = Math.floor(G.heat); G.lost = 0; drawHeat(); G.st.calm = 0; fly.sham = 0; fly.dead = true; fly.wing = 0; fly.on = false; G.lives--; fly.respawn = 1.7; sfx.splat(); shake = .8; if (isTouch()) navigator.vibrate?.(90); flyG.scale.set(1.8, .12, 1.8);
  toast({ swat: '啪！', shoe: '拖鞋爆頭！', thing: '俾嘢掟中！', poke: '篤中你！', sweep: '掃咗入垃圾鏟！' }[why] || '啪！', 1300); if (G.lives <= 0) fly.respawn = 1.3;
}
let toastT; function toast(s, ms) { $('toast').textContent = s; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, ms); }
function feed(s) { const d = document.createElement('div'); d.textContent = s; $('feed').append(d); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
function say(s, p) { speaker = p; $('speech').textContent = s; sayUntil = performance.now() + 2400; }

function finish() {
  flushChain(); state = 'end'; letGo(); document.exitPointerLock?.(); buzz(0, 0); hushAudio(); $('hud').hidden = $('touch').hidden = true;
  const k = bestKey(G.diff), old = store.get(k, 0), best = Math.max(old, G.score); store.set(k, best);
  $('hud').classList.remove('cine'); $('card').className = ''; const rows = [...G.bill.values()].sort((a, b) => b.sum - a.sum).map((l) => `<tr><td>${l.name}</td><td>×${l.n}</td><td>${money(l.sum)}</td></tr>`);
  if (G.jobSum) rows.push(`<tr><td>任務獎金</td><td>${G.jobs.filter((j) => j.done).length}/3</td><td>${money(G.jobSum)}</td></tr>`); if (G.bonus) rows.push(`<tr><td>連環破壞獎金</td><td></td><td>${money(G.bonus)}</td></tr>`);
  $('receipt').innerHTML = `<h2>${art(G.lives > 0 ? 'rich' : 'ko', 'mini')}執屋帳單</h2><p>${G.lives > 0 ? '時間到，曱甴全身而退' : '曱甴陣亡，人類慘勝'}　難度：${CFG.diff[G.diff].name}<br>驚嚇 ${G.scare}　嚇暈 ${G.downs} 次　最高 ${G.top} 隻拖鞋</p><div class="rows"><table>${rows.join('') || '<tr><td>乜都冇爛，間屋企理過開局</td></tr>'}</table><div id="more" hidden></div></div><div id="total"><span>破壞總值</span><em>${grade(G.score, PAR)}</em><b>${money(G.score)}</b></div><p>${G.score > old && G.score ? '新紀錄！' : '最高紀錄 ' + money(best)}</p><button id="front">睇今日頭版</button><button id="again">再玩一局${isTouch() ? '' : '（R）'}</button><button id="home">返主頁轉難度</button>`; $('home').onclick = toMenu;
  $('again').onclick = play; $('end').hidden = false; publish(); menuBest(); $('receipt').scrollTop = 0; $('receipt').querySelector('.rows').onscroll = () => moreRows(false); moreRows();
}
// ---------- 《東蟑日報》 ----------
let edition = null; function publish() {
  document.body.classList.remove('news'); edition = null; try { if (!shot) { render(0, performance.now() / 1000); shot = { w: 0, c: snapshot(gl.domElement) }; } } catch { /* 冇相都照出 */ }
  const c = printPaper(G, { dead: G.lives <= 0, par: PAR, grade: grade(G.score, PAR) }, shot?.c); $('sheet').src = c.toDataURL('image/jpeg', .9); c.toBlob((b) => { edition = new File([b], '東蟑日報.jpg', { type: 'image/jpeg' }); $('nshare').hidden = !navigator.canShare?.({ files: [edition] }); }, 'image/jpeg', .9);
  $('front').onclick = () => document.body.classList.add('news');
}
$('nclose').onclick = () => document.body.classList.remove('news'); $('sheet').onclick = () => { if (!isTouch() && innerWidth >= 1000) document.body.classList.toggle('news'); };
$('nshare').onclick = async () => { try { await navigator.share({ files: [edition], text: '《東蟑日報》今日頭條' }); } catch { /* 取消分享 */ } };
$('nsave').onclick = () => { if (!edition) return; const u = URL.createObjectURL(edition), a = document.createElement('a'); a.href = u; a.download = edition.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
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
// 選單未睇晒就提一提下面仲有
const cue = () => { const m = $('menu'); $('cue').hidden = m.hidden || !isTouch() || m.scrollHeight - m.clientHeight - m.scrollTop < 12; };
$('menu').addEventListener('scroll', cue, { passive: true }); new ResizeObserver(cue).observe($('menu')); new MutationObserver(cue).observe($('menu'), { attributes: true, childList: true, subtree: true, characterData: true });
if (DEF?.lead) $('lead').textContent = DEF.lead; if (FREE) $('lead').textContent = `「${DEF.name}」試場：人物未入場，唔計時，一開波就識跳識飛。周圍爬下，睇吓個場順唔順。`; const lead0 = $('lead').textContent;
function toMenu() { document.body.classList.remove('news'); gim?.reset(); if (show) show.phase = 'done'; if (foam) foam.visible = false; cardQ = []; state = 'menu'; $('end').hidden = $('more2').hidden = true; $('menu').hidden = false; document.body.classList.remove('paused'); $('hud').classList.remove('cine'); $('card').className = ''; $('start').textContent = '出嚟嚇人'; $('lead').textContent = lead0; drawDiff(); mapUI(); }
// 暫停時放棄呢局：破咗紀錄照計
function giveUp() { flushChain(); const k = bestKey(G.diff); store.set(k, Math.max(store.get(k, 0), G.score)); toMenu(); }
$('quit').onclick = giveUp; $('redo').onclick = () => { giveUp(); play(); };
function menuBest() { const b = store.get(bestKey(opt.diff), 0); $('best').textContent = b ? `「${CFG.diff[opt.diff].name}」最高紀錄：${money(b)}` : ''; }
function drawDiff() { const lockd = state === 'pause'; for (const r of document.querySelectorAll('[name=diff]')) { r.checked = r.value === (lockd ? G.diff : opt.diff); r.disabled = lockd; } $('difftip').textContent = lockd ? '玩緊唔轉得難度，完咗呢局先。' : CFG.diff[opt.diff].tip; menuBest(); }
for (const r of document.querySelectorAll('[name=diff]')) r.onchange = () => { opt.diff = r.value; store.set('opt', opt); drawDiff(); };

// ---------- 揀地圖 ----------
function mapUI() {
  const box = $('maps'), all = MAPMODE !== 'draw', s = seen(); box.innerHTML = `<legend>地圖</legend>` + MAPS.map((m) => { const lock = !all && m.id !== 'home' && !s.includes(m.id); return `<button type="button" data-map="${m.id}" aria-pressed="${m.id === SCENE}" ${lock ? 'disabled' : ''}><b>${m.name}</b><span>${lock ? '未解鎖' : m.sub}</span></button>`; }).join('') + (all || !s.length ? '' : '<button type="button" data-map="?"><b>抽籤</b><span>去邊度好？</span></button>');
  for (const b of box.querySelectorAll('button')) b.onclick = () => { const k = b.dataset.map === '?' ? draw() : b.dataset.map; if (k === SCENE) return; if (b.dataset.map === '?') { b.firstChild.textContent = MAPS.find((m) => m.id === k).name; b.lastChild.textContent = '出發！'; } for (const q of box.querySelectorAll('button')) q.disabled = true; $('start').disabled = true; $('start').textContent = `去緊${MAPS.find((m) => m.id === k).name}……`; setTimeout(() => goMap(k), b.dataset.map === '?' ? 900 : 60); };
}
// ---------- 輸入 ----------
async function lock() {
  if (isTouch()) { if (PHONE && screen.orientation?.lock && !document.fullscreenElement) try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { /* iPhone 冇全螢幕，照玩 */ } return; }
  if (document.pointerLockElement) return; try { await $('view').requestPointerLock(); } catch { fallback = true; } }
function play() { initAudio(); setVolume(opt.mute ? 0 : opt.vol); const fresh = state !== 'pause'; if (fresh) { played(); reset(); } state = 'play'; if (fresh && DEF) toast(DEF.intro, 3200); else if (fresh) toast(`夜晚，屋企仲開住燈\n${here.map((p) => `${p.name}喺${p.spot.where}`).join('　')}`, 3200); if (fresh) hints(); keys.clear(); for (const k of held) keys.add(k); document.body.classList.remove('paused'); $('menu').hidden = $('end').hidden = $('more2').hidden = true; $('hud').hidden = $('touch').hidden = false; $('start').blur(); lock(); }
function pause() { if (state !== 'play') return; state = 'pause'; document.exitPointerLock?.(); document.body.classList.add('paused'); $('more2').hidden = false; letGo(); buzz(0, 0); hushAudio(); $('menu').hidden = false; $('hud').hidden = $('touch').hidden = true; $('lead').textContent = '暫停咗。佢哋唞緊氣。'; $('start').textContent = '繼續'; drawDiff(); }
$('start').onclick = play;
document.addEventListener('pointerlockchange', () => { const was = locked; locked = !!document.pointerLockElement; if (locked) fallback = false; else if (was) pause(); });
document.addEventListener('pointerlockerror', () => { fallback = true; });
addEventListener('blur', () => { keys.clear(); held.clear(); if (!debug && !isTouch()) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
const turn = (dx, dy, s) => { yaw -= dx * s; pitch = clamp(pitch - dy * s * (opt.inv ? -1 : 1), -1.45, 1.45); };
const letGo = setupTouch({ stars: () => { const e = $('stars'); clearTimeout(starT); if (e.classList.toggle('list')) starT = setTimeout(() => e.classList.remove('list'), 7000); }, playing: () => state === 'play', look: (x, y) => turn(x, y, .0062 * opt.sens), dash, sham: playDead, egg: lay, land: hop, pause, mute: () => setMute(!opt.mute), used: (k) => { if (k === 'rot') { opt.norot = true; store.set('opt', opt); $('brot').hidden = true; } else $('hint' + k).classList.remove('on'); } });
function setMute(m) { opt.mute = m; store.set('opt', opt); setVolume(m ? 0 : opt.vol); $('mute').checked = m; $('bmute').setAttribute('aria-pressed', m); $('muted').hidden = !m; }
let hintT; function hints() { if (!isTouch()) return; $('brot').hidden = !!opt.norot; for (const k of ['l', 'r']) $('hint' + k).classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => { for (const k of ['l', 'r']) $('hint' + k).classList.remove('on'); }, 6000); }
addEventListener('mousemove', (e) => {
  if (state !== 'play' || isTouch()) return; if (!locked) { const u = e.clientX / innerWidth; edge = u < .12 ? 1 - u / .12 : u > .88 ? -(u - .88) / .12 : 0; }
  const s = CFG.roach.sens * opt.sens, m = 160; turn(clamp(e.movementX, -m, m), clamp(e.movementY, -m, m), s);
});
addEventListener('mousedown', (e) => { if (state !== 'play' || e.button || isTouch()) return; if (!locked) lock(); dash(); });
// 暫停期間仲撳住嘅行路掣，繼續嗰陣照計
const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], held = new Set();
addEventListener('keydown', (e) => {
  if (MOVE.includes(e.code)) held.add(e.code);
  if (e.code === 'KeyM' && !e.repeat) return setMute(!opt.mute);
  if (e.code === 'KeyR' && state === 'end') return play(); if (state !== 'play') return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape') return pause(); if (e.repeat) return;
  keys.add(e.code); if (e.code === 'Space' && fly.wing <= 0) hop(); else if (e.code === 'KeyE' && fly.wing > 0) hop(); else if (e.code === 'KeyQ') playDead(); else if (e.code === 'KeyF') lay();
});
addEventListener('keyup', (e) => { keys.delete(e.code); held.delete(e.code); });
$('sens').value = opt.sens; $('vol').value = opt.vol; $('inv').checked = opt.inv; setMute(!!opt.mute); $('mute').onchange = (e) => setMute(e.target.checked);
$('sens').oninput = (e) => { opt.sens = +e.target.value; store.set('opt', opt); }; $('vol').oninput = (e) => { opt.vol = +e.target.value; setMute(false); }; { const on = () => { const y = hkVoice().length > 0; $('spk').hidden = !y; setSpeech(y && (opt.speech ?? !isTouch())); }; $('talk').checked = opt.speech ?? !isTouch(); on(); window.speechSynthesis?.addEventListener?.('voiceschanged', on); $('talk').onchange = (e) => { opt.speech = e.target.checked; store.set('opt', opt); on(); }; } $('follow').checked = opt.follow !== false; $('follow').onchange = (e) => { opt.follow = e.target.checked; store.set('opt', opt); }; $('inv').onchange = (e) => { opt.inv = e.target.checked; store.set('opt', opt); };

// ---------- 爬、跳、飛 ----------
const ray = new T.Raycaster(); ray.layers.enable(7); // 第 7 層：高畫質收埋咗嘅舊公仔，仲要計碰撞
const look = () => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), ahead = () => V(-Math.sin(yaw), 0, -Math.cos(yaw));
function wish(f) { const r = V(Math.cos(yaw), 0, -Math.sin(yaw)), d = V(), k = (a) => keys.has(a) ? 1 : 0; d.addScaledVector(f, k('KeyW') - k('KeyS') + stick.y).addScaledVector(r, k('KeyD') - k('KeyA') + stick.x); return d.lengthSq() > 1 ? d.normalize() : d; }
// 裝死：反肚等人埋嚟執；一郁就彈起身。忍得愈耐嚇得愈勁，太遲就俾人掃走
function playDead() {
  if (state !== 'play' || fly.dead || cinema()) return; if (fly.sham) return rise(); if (fly.shamCool > 0) return; const no = (s) => { if (G.nag !== (G.t | 0)) feed(s); G.nag = G.t | 0; };
  if (!fly.on || fly.normal.y < .5) return no('企喺平地先反到肚'); if (fly.hid) return no('匿埋咗，冇人見到你死'); if (G.level >= CFG.sham.heat) return no('四隻拖鞋，冇人信你死咗');
  fly.sham = .001; fly.free = wish(ahead()).lengthSq() < .04; fly.vel.set(0, 0, 0); fly.dash = 0; G.call = .25; sfx.land();
}
function stepSham(dt) {
  fly.sham += dt; fly.vel.set(0, 0, 0); const w = wish(ahead()).lengthSq() > .2; if (!w) fly.free = true; else if (fly.free) return rise(); if (G.level >= CFG.sham.heat) return rise();
  if ((G.call -= dt) > 0) return; G.call = .4; if (here.some((p) => p.state === 'fetch' || p.after === 'fetch')) return; const S = CFG.sham;
  const L = here.filter((p) => p.active && !p.cine && !p.sleepy && p.kind !== 'girl' && !(p.F?.focus && !p.woken) && ['busy', 'home', 'look', 'chase', 'search', 'recover', 'come'].includes(p.state) && !p.after && !p.leaving && p.clock - p.fooled > S.again && Math.hypot(p.pos.x - fly.pos.x, p.pos.z - fly.pos.z) < S.far && (roomOf(p.pos.x, p.pos.z) === roomOf(fly.pos.x, fly.pos.z) || sweep(p.headAt(), fly.pos, 0) > .97)).sort((a, b) => a.pos.distanceTo(fly.pos) - b.pos.distanceTo(fly.pos)); if (L[0]) L[0].go('fetch');
}
function rise() {
  if (!fly.sham) return; const p = here.find((q) => q.state === 'fetch'), S = CFG.sham, k = p?.sweepT > 0 ? clamp(p.sweepT / p.sweepD, 0, 1) : 0, d = p ? fly.pos.clone().sub(p.pos).setY(0) : V(); fly.sham = 0; fly.shamCool = S.cool;
  fly.on = false; fly.normal.set(0, 1, 0); fly.pos.y += .1; fly.vel.copy(d.lengthSq() > .1 ? d.clone().normalize().multiplyScalar(5) : V()).setY(17); sfx.hop(); if (!p || !(k > 0 || d.length() < 7)) return;
  p.fooled = p.clock; p.ring.visible = false; p.state = 'look'; p.t = .1; p.scare = Math.max(p.scare, 20); p.shock(Math.round((k > 0 ? S.min + (S.max - S.min) * k : S.min * .6) * Math.max(.4, S.tire ** G.st.sham)), 'sham'); p.say('sham', true); fly.safe = Math.max(fly.safe, .7); G.st.sham++; const best = k >= S.nick; if (best) G.st.nick++; toast(best ? '詐屍！！\n最後一刻先彈起' : '詐屍！', 1500); shake = Math.max(shake, .5); if (isTouch()) navigator.vibrate?.(60); snap(best ? 7 : 5.5, .25);
}
// 開場做戲：靜靜雞反返轉身，唔計詐屍、唔彈起
function unsham() { if (!fly.sham) return; fly.sham = 0; fly.shamCool = CFG.sham.cool; for (const p of here) if (p.state === 'fetch' || p.after === 'fetch') { p.ring.visible = false; p.sweepT = 0; if (p.after === 'fetch') p.after = 'look'; else { p.state = 'look'; p.t = .8; } } }
function lay() {
  if (state !== 'play' || fly.dead || cinema() || fly.sham) return; const no = (s) => { if (G.nag !== (G.t | 0)) feed(s); G.nag = G.t | 0; };
  if (G.scare < CFG.roach.needEgg) return no(`驚嚇度夠 ${CFG.roach.needEgg} 先識生蛋`); if (G.eggs < 1) return no('再嚇多啲人先有下一粒蛋'); if (!fly.on) return no('落返地先生到蛋');
  if (brood.lay(fly.pos, fly.normal, fly.head)) { G.eggs = 0; G.eggc = 0; G.st.eggs++; toast('生咗！就快爆', 1300); }
}
// ---------- 任務 ----------
function stepJobs(dt) {
  if (!fly.dead) G.st.calm += dt; if ((G.look2 = (G.look2 || 0) - dt) > 0) return; G.look2 = .25; if (gim) G.st.ids = [...new Set([...G.st.ids, ...Object.keys(gim.done()).filter((k) => gim.done()[k])])]; else if (show.yelled && !G.st.ids.includes('show')) G.st.ids.push('show');
  for (const j of G.jobs) if (!j.done && j.get(G) >= j.need) { j.done = true; G.score += j.pay; G.jobSum += j.pay; sfx.unlock(); feed(`任務完成：${j.text}　+${money(j.pay)}`); const all = G.jobs.every((q) => q.done); if (!$('toast').className || all) toast(all ? '三個任務做齊！' : `任務完成！　+${money(j.pay)}`, all ? 2200 : 1300); drawStars(); }
}
// ---------- 影相，畀報紙用 ----------
let shot = null, shotQ = null; function snap(w, wait) { if ((shot?.w ?? 0) <= w && (shotQ?.w ?? 0) <= w) shotQ = { w, t: wait }; }
function stepSnap(dt) { const a = gim?.now?.(); if (a && a.k > (a.id === 'final' ? .5 : .62)) { const w = a.id === 'final' ? 10 : 8; if (G.shotOf !== a.id) { G.shotOf = a.id; snap(w, 0); } } if (!shotQ || (shotQ.t -= dt) > 0) return; try { const c = snapshot(gl.domElement); if (c) shot = { w: shotQ.w, c }; } catch { /* 影唔到就用舊嗰張 */ } shotQ = null; }
function dash() { if (fly.sham) return rise(); if (fly.dead || fly.cool > 0 || fly.wing > 0 || !fly.on || cinema()) return; const d = wish(ahead()); if (d.lengthSq() < .01) d.copy(ahead()); fly.dir.copy(d.normalize()); fly.dash = CFG.roach.dashTime; fly.cool = CFG.roach.dashCool; sfx.dash(); }
// 一個掣三個用途：企穩 → 跳；半空 → 飛；飛緊 → 落地
function hop() {
  const C = CFG.roach; if (fly.dead || cinema()) return; if (fly.sham) return rise(); if (fly.wing > 0) { fly.wing = 0; fly.vel.multiplyScalar(.4); return; }
  if (G.scare < C.needJump) { if (G.nag !== (G.t | 0)) feed(`驚嚇度夠 ${C.needJump} 先識跳`); G.nag = G.t | 0; return; }
  if (fly.on || fly.rest) { const n = fly.normal, d = wish(ahead()); fly.vel.copy(d.multiplyScalar(C.air)); if (n.y > .5 || !fly.on) fly.vel.y = C.jump; else fly.vel.copy(n).multiplyScalar(13).setY(16); fly.pos.addScaledVector(n, .08); fly.on = false; fly.rest = false; fly.normal.set(0, 1, 0); fly.dash = 0; sfx.hop(); }
  else if (G.fuel >= 1) { G.fuel = 0; fly.wing = C.flyTime; fly.vel.copy(look()).multiplyScalar(C.fly * .8); sfx.dash(); }
  else if (G.scare >= C.needFly) feed('再嚇人先飛得返');
}
function bump(meshes, r) { let hit = false; for (const k of meshes) { const n = pushOut(fly.pos, k, r); if (!n) continue; hit = true; const v = fly.vel.dot(n); if (v < 0) fly.vel.addScaledVector(n, -v); } return hit; }
const near = (p, r = 9) => Math.hypot(fly.pos.x - p.pos.x, fly.pos.z - p.pos.z) < r;
function touch() { // 撞物件同撞人；企喺物件上面就回傳 true
  let top = false; for (const it of items) if (!it.dead && !it.hung && !it.tiers && it.mesh.position.distanceTo(fly.pos) < it.rad + RR) { const h = pushItem(it, fly.pos, RR); if (h) { const v = fly.vel.dot(h); if (v < 0) fly.vel.addScaledVector(h, -v); if (h.y > .6) top = true; } }
  for (const p of here) {
    if (p.state === 'faint') { if (near(p, 20)) bump(p.core, RR); continue; } if (!near(p)) continue;
    if (fly.wing > 0 && near(p, 2.3) && fly.pos.y < 17 + p.base) { const d = fly.vel.clone().setY(0); if (d.lengthSq() < 1) d.copy(ahead()); d.normalize(); const out = p.faint(d); if (out) { G.st.fly++; freeze = .07; shake = .7; sfx.splat(); if (isTouch()) navigator.vibrate?.(60); scared(p, 25, 'face'); p.scare = Math.min(100, p.scare + 25); G.fuel = 1; } else p.shock(5, 'face'); fly.vel.copy(d.multiplyScalar(-13)).setY(9); fly.pos.addScaledVector(fly.vel, .03); }
    bump(p.core, RR);
  }
  for (const f of FANS) if (fly.wing > 0 && fly.pos.distanceTo(f.position) < 9) bump(f.children, .5); return top;
}
let lastKey = -1; function keysUnder() { // 行過琴鍵
  if (DEF) return;
  const p = fly.pos, P = PIANO, n = p.y < P.y + .8 && p.y > P.y - .6 && p.x > P.x0 && p.x < P.x1 && p.z > P.z0 - .5 && p.z < P.z1 ? Math.floor((p.x - P.x0) / (P.x1 - P.x0) * 28) : -1; if (n >= 0 && n !== lastKey) sfx.piano(n); lastKey = n; }
// 手機：淨係用左手拇指都玩得。打側推搖桿，鏡頭會慢慢轉埋去；右手一掂畫面就由返你話事
let lookT = 9; function follow(dt) {
  lookT = stick.look ? 0 : lookT + dt; if (opt.follow === false || lookT < .5 || fly.dead || cinema() || fly.on && fly.normal.y < .5) return;
  const l = Math.hypot(stick.x, stick.y); if (l < .2) return; if (stick.y > -.6) yaw -= stick.x * (fly.wing > 0 ? 2.1 : 1.75) * dt;
  if (fly.on && lookT > 1.5) pitch += (-.2 - pitch) * Math.min(1, dt * .9);
}
// 手機：畫面細，邊個喺視線以外追緊你就用箭嘴指住。上面 = 前面，下面 = 後面
const HUNT = ['chase', 'windup', 'swing', 'poke', 'search', 'come'], arrows = [];
function drawEdge() {
  if (!isTouch()) return; const e = $('edge'), W = innerWidth, H = innerHeight, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) * .92;
  here.forEach((p, i) => {
    const q = arrows[i] ??= e.appendChild(Object.assign(document.createElement('div'), { innerHTML: '<svg viewBox="0 0 30 30"><path d="M15 2l11 22-11-6-11 6z"/></svg><b></b>' })), dx = p.pos.x - fly.pos.x, dz = p.pos.z - fly.pos.z, d = Math.hypot(dx, dz), hit = p.state === 'windup' || p.state === 'swing' || p.state === 'poke';
    let a = Math.atan2(dx, -dz) + yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (p.state === 'windup' && p.was !== 'windup' && d < 16) navigator.vibrate?.(35); p.was = p.state;
    const on = HUNT.includes(p.state) && !fly.dead && !cinema() && (Math.abs(a) > half || roomOf(p.pos.x, p.pos.z) !== roomOf(fly.pos.x, fly.pos.z)) && d < 60; q.className = on ? hit ? 'on hit' : 'on' : ''; if (!on) return;
    const x = W / 2 + Math.sin(a) * Math.min(W * (H > W ? .34 : .24), 240), y = H * (H > W ? .47 : .52) - Math.cos(a) * Math.min(H * .23, 150); q.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; q.firstChild.style.transform = `rotate(${a.toFixed(3)}rad)`; if (q.lastChild.textContent !== p.name) q.lastChild.textContent = p.name;
  });
}
function stepFly(dt) {
  const C = CFG.roach; fly.time += dt; fly.cool = Math.max(0, fly.cool - dt); if (fly.safe) fly.safe = Math.max(0, fly.safe - dt);
  if (fly.dead) { fly.vel.y -= 40 * dt; fly.pos.y = Math.max(.1, fly.pos.y + fly.vel.y * dt); fly.respawn -= dt; if (fly.respawn <= 0) { if (G.lives <= 0) return finish(); spawnFly(); } return; }
  fly.shamCool = Math.max(0, fly.shamCool - dt); if (fly.sham > 0) { if (!locked && !isTouch()) yaw += edge * 2.2 * dt; return stepSham(dt); }
  if (!locked && !isTouch()) yaw += edge * 2.2 * dt; if (isTouch()) follow(dt);
  if (fly.wing > 0) { const w = wish(look()); w.y += stick.up + (keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('KeyC') ? 1 : 0); if (w.lengthSq() > 1) w.normalize(); if (w.lengthSq() < .01) w.copy(look()).multiplyScalar(.45); fly.wing -= dt; glide(fly, look(), w, dt, touch); if (fly.wing <= 0) { fly.wing = 0; fly.vel.multiplyScalar(.5); } }
  else if (fly.on) { crawl(fly, wish(ahead()), dt, touch); const s = fly.vel.length(); if (s > 2) sfx.skitter(Math.min(1, s / 20)); if (s > 1) fly.head.copy(fly.vel); keysUnder(); }
  else { airborne(fly, wish(ahead()), dt, touch); if (fly.landed) sfx.land(); }
  if (!fly.on) fly.head.copy(fly.wing > 0 ? look() : V(fly.vel.x, 0, fly.vel.z).lengthSq() > 1 ? V(fly.vel.x, 0, fly.vel.z) : ahead());
  fly.landed = fly.on; const h = hiding(fly); if (h) fly.out = 0; else fly.out += dt; fly.hid = h;
}
function tick(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  G.t += dt; if (G.t > 1) sys.live = true; if (!FREE) G.time -= dt;
  if (stepShow(dt)) { crew.girl.step(dt, fly); world.step(dt); sys.step(dt, G.t); G.time += dt; return; }
  if (!gim?.active) stepCard(dt); if ((G.look = (G.look || 0) - dt) <= 0) { G.look = .8; drawStars(); }
  if (gim) { const c = gim.step(dt); gim.fx(dt); wreck.fx(dt); if (c || gim.active) { for (const p of [...here]) p.step(dt, fly); world.step(dt / 2); world.step(dt / 2); sys.step(dt, G.t); wreck.step(dt, G.t); G.time += dt; if (G.chain && (G.chain.t -= dt) <= 0) flushChain(); return; } }
  stepFly(dt); if (state !== 'play') return; for (const p of [...here]) p.step(dt, fly); stepHeat(dt); brood.step(dt, G.t); stepJobs(dt);
  for (const it of items) if (it.hot > 0) { it.hot -= dt; if (!it.dead && !fly.dead && !fly.safe && it.body.velocity.length() > 6 && it.mesh.position.distanceTo(fly.pos) < it.r + .55) { it.hot = 0; killed('thing'); } }
  for (const s of shoes) { s.prev.copy(s.body.position); s.was = s.hot; } world.step(dt / 2); world.step(dt / 2);
  for (const s of shoes) if (s.was && s.age < 1.5 && !fly.dead && !fly.safe) { const q = new T.Line3(s.prev, V().copy(s.body.position)).closestPointToPoint(fly.pos, true, V()); if (q.distanceTo(fly.pos) < 1.15) { s.hot = false; killed('shoe'); (actor || here[0]).say('hit', true); } }
  sys.step(dt, G.t); wreck?.step(dt, G.t);
  if (G.chain && (G.chain.t -= dt) <= 0) flushChain();
  if (G.time <= 0) finish();
}

// ---------- 畫面 ----------
const flyQ = new T.Quaternion(), mtx = new T.Matrix4(), camP = V(0, 14, 10), aimP = V(), camN = V(0, 1, 0), upN = V(0, 1, 0); let dist = 4;
function drawFly(dt, t) {
  const flip = fly.sham > 0 && !fly.dead; upN.lerp(flip ? fly.normal.clone().negate().addScaledVector(V(1, 0, 0), upN.y > 0 ? .4 : 0) : fly.normal, 1 - Math.exp(-(flip ? 11 : 16) * dt)).normalize(); const f = fly.head.clone(); f.addScaledVector(upN, -f.dot(upN)); if (f.lengthSq() < .001) f.copy(onSurface(ahead(), fly.normal)); f.normalize();
  mtx.lookAt(V(), f, upN); flyQ.setFromRotationMatrix(mtx); flyG.quaternion.slerp(flyQ, 1 - Math.exp(-18 * dt)); flyG.position.copy(fly.pos).addScaledVector(upN, -.02); if (flip) flyG.position.addScaledVector(fly.normal, .02);
  flyG.visible = !(fly.safe && !cinema() && Math.sin(t * 26) < -.3); if (fly.flat !== undefined && !fly.dead) flyG.scale.set(1.15 * (2 - fly.flat), 1.15 * fly.flat, 1.15 * (2 - fly.flat)); flyG.userData.anim(dt, t, fly.dead ? 0 : flip ? (Math.sin(t * 2.3) > .55 ? 9 : 0) : fly.on ? fly.vel.length() : 6, fly.wing > 0, fly.dead);
  const y = fly.pos.y * (1 - sweep(fly.pos, V(fly.pos.x, 0, fly.pos.z))); spot.position.set(fly.pos.x, y + .06, fly.pos.z); spot.rotation.x = -Math.PI / 2; spot.visible = !fly.on && !fly.dead; spot.material.opacity = .45 / (1 + (fly.pos.y - y) * .1);
}
let tall = 0; // 直屏：鏡頭企高啲、退後啲、望低啲，唔會畀凳腳擋晒
const FANS = DEF ? DEF.fans : [fan];
function drawCam(dt, t) {
  if (state === 'menu' || state === 'end') { const a = t * .1 + 2.3, m = state === 'menu' ? .55 : .8; if (DEF) { const o = DEF.orbit, b = Math.sin(t * .07 + 1) * o.swing; cam.position.set(o.at[0] + Math.cos(t * .05) * o.slide[0], o.at[1], o.at[2] + Math.cos(t * .05) * o.slide[1]); aimP.set(cam.position.x + Math.sin(o.yaw + b) * 10, o.at[1] + o.dip, cam.position.z + Math.cos(o.yaw + b) * 10); } else { cam.position.set(Math.cos(a) * 27 * m + 2, 17, Math.sin(a) * 21 * m); aimP.set(1, 4, 0); } cam.fov = wide; cam.lookAt(aimP); cam.setViewOffset(innerWidth, innerHeight, innerWidth > 900 ? (state === 'menu' ? -200 : 180) : 0, 0, innerWidth, innerHeight); return; }
  if (cam.view) cam.clearViewOffset();
  if (show.phase === 'stare') { // 對望：側面影住兩個，尖叫嗰下推近塊面
    const g = crew.girl.headAt(), k = show.yelled; cam.position.copy(k ? BV(-30.9, 14.6, -16.3) : BV(-34.2, 15.1, -14.8)); if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-3 * dt); } cam.fov = k ? 74 : wide > 70 ? 78 : 62; cam.lookAt(aimP.copy(k ? g.clone().add(V(0, -.2, 0)) : BV(-29.5, 14.4, -14.8))); cam.updateProjectionMatrix(); camP.copy(cam.position); dist = 1; return;
  }
  if (gim?.active) { const c = gim.cam(); cam.position.set(c[0], c[1], c[2]); if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-4 * dt); } cam.fov = wide > 70 ? Math.min(96, c[6] * 1.42) : c[6]; cam.lookAt(aimP.set(c[3], c[4], c[5])); cam.updateProjectionMatrix(); camP.copy(cam.position); dist = 1; return; }
  tall += ((wide > 70 && !fly.hid && fly.wing <= 0 ? 1 : 0) - tall) * Math.min(1, dt * 6); const D = CFG.roach.camDist * (1 + .3 * tall); camN.lerp(fly.on ? fly.normal : UP, 1 - Math.exp(-7 * dt)); const f = look(), top = fly.pos.clone().addScaledVector(camN, (fly.hid ? .35 : 1.05) + 1.5 * tall), head = fly.pos.clone().lerp(top, sweep(fly.pos, top, .2)), back = head.clone().addScaledVector(f, -D);
  let free = sweep(head, back, .2) * D;
  ray.set(head, f.clone().negate()); ray.far = free + .3; const wall = ray.intersectObjects([...here.filter((p) => p.pos.distanceTo(head) < 24).flatMap((p) => p.core), ...items.filter((i) => !i.dead && i.mesh.position.distanceTo(head) < i.rad + 6).map((i) => i.mesh)], true)[0]; if (wall) free = Math.min(free, Math.max(0, wall.distance - .3));
  dist = free < dist ? free : dist + (free - dist) * Math.min(1, dt * 5); camP.copy(head).addScaledVector(f, -Math.max(.02, dist)); cam.position.copy(camP); if (camP.distanceTo(fly.pos) < .75) flyG.visible = false;
  if (shake > .01) { cam.position.add(V((Math.random() - .5) * shake, (Math.random() - .5) * shake, 0)); shake *= Math.exp(-7 * dt); }
  cam.lookAt(aimP.copy(camP).add(f).addScaledVector(camN, -.32 * tall)); const fv = wide + (fly.wing > 0 ? 12 : fly.dash > 0 ? 9 : 0); cam.fov += (fv - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix();
}
const icon = face;
let shown = -1, livesShown = -1;
function hud(force) {
  if (force) shown = livesShown = -1; if (shown !== G.score) { shown = G.score; $('score').textContent = money(G.score); }
  if (livesShown !== G.lives) { livesShown = G.lives; $('lives').innerHTML = Array.from({ length: CFG.lives }, (_, i) => icon.replace('<svg', `<svg class="${i < G.lives ? '' : 'gone'}"`)).join(''); }
  const s = Math.max(0, Math.ceil(G.time)); $('clock').textContent = FREE ? '試場' : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('clock').className = s <= 20 ? 'low' : '';
  const bar = (i, v) => { $(i).style.transform = `scaleX(${clamp(v, 0, 1)})`; }; const C = CFG.roach; bar('scare', G.scare / C.needEgg); $('scaren').textContent = G.scare; $('bars').className = G.scare >= C.needEgg ? 'l2 l3' : G.scare >= C.needFly ? 'l2' : G.scare >= C.needJump ? 'l1' : ''; bar('fuel', fly.wing > 0 ? fly.wing / C.flyTime : G.fuel); $('fuel').className = fly.wing > 0 || G.fuel >= 1 ? 'full' : ''; bar('dash', 1 - fly.cool / C.dashCool);
  here.forEach((p, i) => { const r = $('who').children[i]; if (!r) return; r.querySelector('u').style.transform = `scaleX(${clamp(p.scare / 100, 0, 1)})`; r.className = ['chase', 'windup', 'swing', 'recover', 'poke'].includes(p.state) ? 'hot' : p.scare >= 80 ? 'mad' : ''; if (DEF) r.hidden = p.scare < 2 && ['busy', 'home', 'sit', 'rise'].includes(p.state); r.lastChild.textContent = `${ROOMS[Math.max(0, roomOf(p.pos.x, p.pos.z))].name}　${p.status}`; });
  $('combo').textContent = G.chain && G.chain.n > 1 ? `連環 ×${G.chain.n}` : '';
  const act = fly.wing > 0 ? '落地' : (fly.on || fly.rest) ? '跳' : G.fuel >= 1 ? '飛' : '跳', can = !fly.dead && (fly.wing > 0 || (fly.on || fly.rest ? G.scare >= C.needJump : G.fuel >= 1));
  const canEgg = G.scare >= C.needEgg, dead2 = !fly.dead && fly.wing <= 0; if (!isTouch()) { $('ksham').className = fly.sham > 0 ? 'on' : fly.shamCool > 0 || !fly.on ? 'off' : ''; $('kegg').className = !canEgg ? 'lock' : G.eggs ? 'on' : 'off'; }
  if (isTouch()) { $('bsham').hidden = !dead2; $('bsham').textContent = fly.sham > 0 ? '彈起' : '裝死'; $('bsham').classList.toggle('dim', !fly.sham && (fly.shamCool > 0 || !fly.on)); $('begg').hidden = !dead2 || !canEgg; $('begg').classList.toggle('dim', !G.eggs); $('begg').style.setProperty('--p', G.eggs ? 100 : (G.eggc * 100).toFixed(0)); $('bland').textContent = act; $('bland').classList.toggle('dim', !can); $('bdash').classList.toggle('dim', fly.cool > 0 || !fly.on); $('bup').hidden = $('bdown').hidden = !(fly.wing > 0); // 掣邊個圈：衝刺回氣；跳掣就係儲緊落一招
    $('bdash').style.setProperty('--p', (100 - clamp(fly.cool / C.dashCool, 0, 1) * 100).toFixed(0)); $('bland').style.setProperty('--p', (100 * clamp(fly.wing > 0 ? fly.wing / C.flyTime : G.scare < C.needJump ? G.scare / C.needJump : G.scare < C.needFly ? (G.scare - C.needJump) / (C.needFly - C.needJump) : G.fuel, 0, 1)).toFixed(0)); drawEdge(); }
  const fe = fly.sham > 0 ? here.find((p) => p.state === 'fetch' || p.after === 'fetch') : null, fk = fe?.sweepT > 0 ? fe.sweepT / fe.sweepD : 0; $('tip').classList.toggle('now', fk >= CFG.sham.nick);
  $('tip').textContent = fly.dead || cinema() ? '' : fly.sham > 0 ? (fk >= CFG.sham.nick ? '彈起身！！' : fk > 0 ? '忍多陣……就快掃到' : fe ? `${fe.name}埋緊嚟，唔好郁` : G.level >= 3 ? '冇人埋嚟，不過佢哋跟唔到你' : '裝死中……等人埋嚟執你') : fly.wing <= 0 && !fly.hid && gim?.tip() ? gim.tip() : fly.wing > 0 ? (isTouch() ? '撞佢！' : '撞佢！　Space 升　Shift 降　E 落地') : fly.hid ? (here.some((p) => p.state === 'poke') ? '佢哋篤緊底下，快啲走！' : G.level >= 3 ? '匿埋咗，但佢哋會篤底下' : '匿埋咗，佢哋見你唔到') : !fly.on && !fly.rest && G.fuel >= 1 ? (isTouch() ? '撳「飛」' : '再撳 Space 飛！') : show.phase === 'brush' && roomOf(fly.pos.x, fly.pos.z) === 3 ? '爬上洗手盆塊鏡' : '';
  const sp = $('speech'), who = speaker || here[0] || NOBODY, p = who.pos.clone().setY(18.5 + who.jump + who.base).project(cam), on = performance.now() < sayUntil && p.z < 1 && (cinema() || roomOf(who.pos.x, who.pos.z) === roomOf(fly.pos.x, fly.pos.z)); sp.style.display = on ? 'block' : 'none';
  if (on) sp.style.transform = `translate(${clamp((p.x + 1) / 2 * innerWidth, 130, innerWidth - 130)}px,${clamp((1 - p.y) / 2 * innerHeight, 118, innerHeight - 170)}px) translate(-50%,-100%)`;
}
let last = performance.now(), acc = 0, fps = 60, slow = 0;
function render(dt, t) {
  if (gim) { const d = 1 - .89 * gim.dark, f = 1 + gim.flash() * .5; DEF.dim = d * f; if (DEF.dimWas !== d) { DEF.dimWas = d; DEF.setDim?.(d); pcMat.color.setScalar(d < .5 ? .02 : 1); lights.key.intensity = (LITE ? 2.15 : 1.75) * d; } }
  for (const f of FANS) f.rotation.y += dt * 5; DEF?.tick(dt, t); if (state !== 'pause') tvTick(dt, groups[0].visible); if (groups[1].visible) pcTick(dt);
  { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60; [(d.getHours() % 12 + m / 60) / 12, m / 60, Math.floor(s) / 60].forEach((v, i) => { (clockHands[i] || {rotation: {}}).rotation.z = -v * Math.PI * 2; }); }
  if (state === 'play') { drawFly(dt, t); drawBroom(); } brood.draw(t, cinema() || state === 'menu');
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t -= dt; p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(Math.max(.01, p.t * 2.5)); if (p.t <= 0) { scene.remove(p.m); p.m.geometry.dispose(); puffs.splice(i, 1); } }
  if (!benching) drawCam(dt, t); if (state === 'play') { cam.getWorldDirection(aimP); updateAudio({ pos: fly.pos, fwd: aimP, up: V(0, 1, 0).applyQuaternion(cam.quaternion), here, tvOn: items.some((i) => i.kind === 'tv' && !i.dead), pcOn: items.some((i) => i.kind === 'monitor' && !i.dead), fanSpeed: 1 }); hud(); buzz(fly.wing > 0 && !fly.dead ? 1.5 : 0, -.7 + fly.vel.length() / 40); }
  cull(); glow(t); gl.shadowMap.autoUpdate = false; tickN++;
  // 主光影隔格更新，陽光影每四格更新一次，兩樣唔喺同一格做
  const doBeam = lights.beam?.visible && (tickN < 3 || tickN % 4 === 1), doKey = tickN < 3 || tickN % (LITE ? 3 : 2) === 0; lights.key.shadow.autoUpdate = false;
  if (doBeam) { lights.blind.castShadow = true; lights.beam.shadow.needsUpdate = true; if (tickN >= 3) lights.key.shadow.needsUpdate = false; gl.shadowMap.needsUpdate = true; } else if (doKey) { lights.key.shadow.needsUpdate = true; gl.shadowMap.needsUpdate = true; }
  if (tickN < 3) lights.key.shadow.needsUpdate = true;
  if (hd) hd.render(dt, t); else gl.render(scene, cam); if (lights.blind) lights.blind.castShadow = false;
}
let tickN = 0, hd = null, benching = false;
// 會郁嘅光：電視同電腦跟畫面閃、座地燈俾人打爛就熄、浮塵慢慢飄
const TVC = [0x8fb8ff, 0xffc27a, 0xff9a7a, 0xa8e8ff, 0xffd257]; const find = (k) => items.find((i) => i.kind === k && !i.dead);
function glow(t) {
  if (DEF) { lights.hemi.intensity = (LITE ? 1.15 : .8) * (DEF.dim ?? 1); return; }
  const inB = roomOf(cam.position.x, cam.position.z) === 3, b = G.bath ? 1 : 0; lights.bath.intensity = vis[3] ? b * (LITE ? 60 : 45) : 0; lights.hemi.intensity = (LITE ? 1.15 : .8) * (inB && !b ? .72 : 1);
  const d = lights.dust.geometry.attributes.position; for (let i = t * 60 % 3 | 0; i < d.count; i += 3) { d.array[i * 3] += Math.sin(t * .4 + i) * .004; d.array[i * 3 + 1] += Math.cos(t * .3 + i * 2) * .004; } d.needsUpdate = true;
  if (!lights.tv) return; const T0 = tvState(), tv = find('tv'), lamp = find('lamp'), pc = find('monitor');
  lights.tv.intensity = tv && vis[0] ? 30 + Math.sin(t * 7) * 3 + Math.sin(t * 23) * 3 : 0; lights.tv.color.setHex(T0.noise > 0 ? 0xdfe8ff : TVC[T0.ch]);
  if (lamp) lights.lamp.position.copy(lamp.mesh.position).add(V(0, 4.4, 0).applyQuaternion(lamp.mesh.quaternion)); lights.lamp.intensity = lamp && vis[0] ? 70 : 0; lights.pc.intensity = pc && vis[1] ? 24 + Math.sin(t * 11) * 4 : 0;
}
// 客廳牆上嘅街招
function poster() {
  const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 720; const g = c.getContext('2d'), F = '"Noto Serif HK","Noto Serif CJK HK","PMingLiU",serif'; g.fillStyle = '#e4c98f'; g.fillRect(0, 0, 512, 720); g.strokeStyle = '#3a2212'; g.lineWidth = 14; g.strokeRect(16, 16, 480, 688); g.fillStyle = '#2a1707'; g.textAlign = 'center'; g.font = `900 104px ${F}`; g.fillText('通　緝', 256, 128); g.drawImage(im, 96, 146, 320, 419); g.font = `900 46px ${F}`; g.fillText('識飛　極度危險', 256, 624); g.font = `700 32px ${F}`; g.fillText('見到請即搬屋', 256, 676); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const p = new T.Mesh(new T.PlaneGeometry(4.6, 6.47), mat(0xffffff, { map: t })); p.position.set(XE - .1, 12.4, -8.6); p.rotation.y = -Math.PI / 2; groups[0].add(p); }; im.src = artURL('look').replace('<svg', '<svg');
}
// 反光用返間屋真正嘅樣：喺客廳中間影一次全景做環境貼圖
function roomMirror() {
  const rt = new T.WebGLCubeRenderTarget(LITE ? 128 : 256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(.1, 90, rt), hide = [flyG, spot, ...Object.values(crew).map((p) => p.rig)], was = hide.map((o) => o.visible), old = scene.environment; cc.position.set(...(DEF ? DEF.probe : [4, 12, 11])); hide.forEach((o) => { o.visible = false; });
  groups.forEach((g) => { g.visible = true; }); const tm = gl.toneMapping; gl.toneMapping = T.NoToneMapping; cc.update(gl, scene); gl.toneMapping = tm; hide.forEach((o, i) => { o.visible = was[i]; });
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromCubemap(rt.texture).texture; scene.environmentIntensity = LITE ? .5 : .55; pm.dispose(); rt.dispose(); old?.dispose?.();
}
// 只畫鏡頭望到嘅房：自己間房，加上望到門口嘅隔籬房
const frustum = new T.Frustum(), vp = new T.Matrix4(), ds = new T.Sphere(), vis = ROOMS.map(() => true);
function cull() { // 由鏡頭嗰間房開始，逐道望得到嘅門數落去
  cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const r = Math.max(0, roomOf(cam.position.x, cam.position.z)); vis.fill(!!DEF?.loft && cam.position.y > DEF.loft); vis[r] = true;
  for (const q = [r]; q.length;) { const k = q.pop(); for (const d of DOORS) { const o = d.a === k ? d.b : d.b === k ? d.a : -1; if (o < 0 || vis[o]) continue; ds.center.set((d.x0 + d.x1) / 2, 9.7, (d.z0 + d.z1) / 2); ds.radius = DEF ? Math.max(10.4, Math.hypot(d.x1 - d.x0, d.z1 - d.z0) / 2 + 8) : 10.4; if (frustum.intersectsSphere(ds)) { vis[o] = true; q.push(o); } } }
  groups.forEach((g, i) => { g.visible = vis[i]; }); const show = (m) => { const k = roomOf(m.position.x, m.position.z); m.visible = k < 0 || vis[k]; }; for (const i of items) if (!i.dead) { show(i.mesh); if (LITE && i.mesh.visible && i.rad / i.mesh.position.distanceTo(cam.position) < .015) i.mesh.visible = false; } // 手機：遠到得幾粒像素嘅細嘢唔畫
  for (const s of shards) show(s.mesh); for (const m of brood.meshes()) if (m.visible) show(m); for (const s of shoes) show(s.mesh); for (const p of here) { const k = roomOf(p.pos.x, p.pos.z); p.rig.visible = k < 0 || vis[k]; p.stars.visible = p.state === 'faint' && p.rig.visible; }
}
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; fps += (1 / Math.max(dt, .001) - fps) * .05;
  if (state === 'play') { acc = Math.min(acc + dt, 4 / 60); while (acc >= 1 / 60 && state === 'play') { tick(1 / 60); acc -= 1 / 60; } }
  render(dt, now / 1000); if (state === 'play') stepSnap(dt);
  if (state === 'play') { slow = fps < (hd && LITE ? 45 : LITE ? 26 : 42) ? slow + dt : 0; // 唔夠順：先降解像度，再熄額外光源，最後再降
    if (hd) hd.tune(fps, dt); if (slow > (hd && LITE ? 1.5 : 3)) { slow = 0; if (hd?.degrade(fps)) return void (window.__stop || requestAnimationFrame(frame)); const q = Math.min(quality, devicePixelRatio); if (q > 1.15) { quality = Math.max(1.1, q - .3); resize(); } else if (lights.tv?.visible) extras(false); else if (q > .8) { quality = .8; resize(); } } }
  if (debug) $('dbg').textContent = `FPS ${fps.toFixed(0)}\n活動物件 ${world.bodies.filter((b) => b.type === 1 && b.sleepState !== 2).length}\n碎片 ${shards.length}\n${here.map((p) => p.kind + ' ' + p.state).join('\n')}\n畫面 ${hd?.post.calls ?? gl.info.render.calls}`;
  if (!window.__stop) requestAnimationFrame(frame);
}
function extras(on) { for (const k of ['beam', 'tv', 'lamp', 'pc']) if (lights[k]) lights[k].visible = on; lights.key.intensity = LITE ? 2.15 : on ? 1.75 : 2; }
function setLow(v) { opt.low = v; store.set('opt', opt); $('low').checked = v; quality = v ? 1 : LITE ? 1.5 : 2; extras(!v); resize(); }
$('low').onchange = (e) => setLow(e.target.checked); if (opt.low) setLow(true);
// 兩個版本互通；iPhone 要加去主畫面先有全螢幕
if (MODE !== 'auto') {
  const o = $('other'), m = MODE === 'mobile', ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone; o.hidden = false;
  o.innerHTML = `v${CFG.version} ${m ? '手機版' : '電腦版'}　` + (m && !PHONE ? '用緊電腦？<a href="../pc/">開電腦版</a>' : m ? (ios ? '想全螢幕：撳「分享」，揀「加入主畫面」' : '') : '想用手機玩？<a href="../mobile/">開手機版</a>');
}
if (!DEF) poster(); mapUI(); $('hero').innerHTML = art('look'); $('lineup').innerHTML = [['dead', '裝死', '引人埋嚟再詐屍'], ['jump', '100 識跳', '跳上枱面、梳化'], ['fly', '250 識飛', '飛中人會暈低'], ['egg', '400 識生蛋', '爆出一竇幫手']].map(([k, h, s]) => `<figure>${art(k)}<figcaption><b>${h}</b>${s}</figcaption></figure>`).join(''); reset(); drawDiff(); gl.shadowMap.needsUpdate = true; roomMirror(); const ready = () => { $('start').disabled = false; $('start').textContent = '出嚟嚇人'; }; if (!TIER) ready(); if (debug) window.__fly = { brood, playDead, lay, rise, publish, snap, stepSnap, finish, PAR, gim, DEF, flyG, lights, spot, opt, T, C, G: () => G, probe, sfx, stick, view: () => [yaw, pitch], fly, crew, here: () => here, roomOf, blocked, findPath, cull, killed, shoes, items, shards, sys, world, tick, render, keys, play, state: () => state, setLook: (a, b) => { yaw = a; pitch = b; }, hop, dash, addHeat, spotted, stepHeat, heatDiff, scared, unlock, show: () => show, foam, cast, frame, pushItem, pushOut, tvState, tvTick, cam, scene, gl };
function goBench() { if (!new URLSearchParams(location.search).has('bench')) return; import('./bench.js').then((m) => { benching = true; window.__stop = 1; setTimeout(() => m.bench({ path: DEF?.path, T, gl, cam, crew, world, tier: TIER, hd, frame: (dt, t) => render(dt, t) }), 300); }); }
$('tier').value = TIER; if (LITE) $('tier').lastElementChild.remove(); if (HDFAIL) { $('hdnote').hidden = false; $('hdnote').textContent = '上兩次高畫質載入途中停咗，已自動改用標準畫質。想再試可以揀返「高」。'; } const mark = (n) => { if (LITE) store.set('hdtry', n); };  $('tier').onchange = (e) => { opt.tier = +e.target.value; store.set('opt', opt); mark(0); const u = new URL(location); u.searchParams.delete('q'); location.replace(u); };
requestAnimationFrame(frame);
if (TIER) { mark((store.get?.('hdtry', 0) ?? 0) + 1); let lost = false; addEventListener('pagehide', () => { if (!lost) mark(0); }); /* 自己離開唔算死機 */ gl.domElement.addEventListener('webglcontextlost', () => { mark(2); lost = true; location.reload(); }); } // 載入途中死機會記低，兩次就退返標準
if (TIER) import('../hd/index.js').then((m) => m.install({ T, gl, scene, cam, crew, items, shards, groups, lights, flyG, tier: TIER, find, here: () => here, fly }, (w) => { $('start').textContent = `載入高清素材：${w}…`; })).then((h) => { hd = h; setTimeout(() => mark(0), 12000); if (window.__fly) window.__fly.hd = h; resize(); }).catch((e) => { console.warn('高畫質載入唔到，用返標準', e); $('hdnote').hidden = false; $('hdnote').textContent = '高清素材載入唔到，而家用緊標準畫質。網絡好啲再重新整理就得。'; mark(0); if (window.__fly) window.__fly.hdError = String(e.stack || e); }).finally(ready).finally(goBench); else goBench();
