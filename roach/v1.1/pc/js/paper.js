// 《東蟑日報》：完場即刻出版。頭條跟嗰局發生過嘅事寫，相係嗰局影低嘅畫面
import { SCENE, MAPS } from './scene.js';
import { artURL } from './art.js';
import { store } from './store.js';
const F = '"Noto Serif HK","Noto Serif CJK HK","Songti TC","PMingLiU",serif', U = '"PingFang HK","Microsoft JhengHei","Noto Sans HK","Noto Sans CJK HK",sans-serif', money = (n) => 'HK$' + n.toLocaleString('en-HK');
const W = 1080, H = 1440, INK = '#1d130b', bugs = {}; for (const k of ['rich', 'ko', 'boo']) { const i = new Image(); i.src = artURL(k); bugs[k] = i; }
// id：[大標題, 內文]
const NEWS = {
  tea: ['奶茶滲怪味　原來有料到', '水吧師傅拉茶途中，一隻曱甴由茶袋跌出。全場即時放低杯，得阿伯照飲，話「大滾水，冇嘢嘅」。'], news: ['阿伯睇報紙　揭到活曱甴', '阿伯揭到馬經版，見有嘢喺度郁，以為老花。望真之後，連份報紙帶人一齊彈起身。'], wok: ['大廚拋鑊拋出黑影　乾炒加料', '廚師拋鑊一刻，鑊入面多咗一位。師傅堅稱係豆豉，豆豉其後自行離開。'],
  till: ['收銀櫃彈開　跳出嘅唔係散紙', '老闆娘撳開收銀櫃找數，一隻曱甴衝出嚟。佢表示做咗三十年，未見過咁大張嘅紙幣。'], stack: ['伙計疊碟成高塔　一腳清袋', '侍應一手托住成疊碗碟，膊頭突然多咗位乘客，之後就再冇碗碟。'], photo: ['相機食先　曱甴搶鏡', '女食客影靚下午茶，相入面多咗隻曱甴。相已經出咗街，仲有人讚擺盤有創意。'],
  rider: ['外賣到府　仲送多一隻', '外賣員執單出發，袋入面載住一位冇俾錢嘅客人。預計十五分鐘內送到府上。'], bag: ['手袋搭客　補妝嚇到走音', '女客伸手入手袋攞唇膏，攞咗第二樣嘢出嚟。唇膏同尖叫聲一齊飛走。'],
  rise: ['業績急升　升嗰條係曱甴', '會議室張圖表節節上升，老細拍手叫好，直至條線行咗落嚟。'], copy: ['影印機印足成疊曱甴', '同事本來印會議紀錄，最後印咗幾十張曱甴正面照，仲要係雙面。'], dark: ['全公司熄燈　OT 終於停手', '一隻曱甴搞到總掣跳咗，寫字樓全黑。有員工承認，嗰刻其實幾感動。'], sign: ['簽名作實　合約多咗六隻腳印', '合約已經蓋印，不過個印識行。律師表示，暫時搵唔到條例話唔得。'],
  zoom: ['視像會議　有人未熄鏡頭', '全體與會者見到一塊好大嘅面，之後會議提早結束，效率創新高。'], dream: ['經理發夢　醒來更加恐怖', '經理瞌眼瞓，夢見升職。打開眼，面前嗰位唔係老細。'], pat: ['拍膊頭鼓勵　拍錯隻曱甴', '老細話「辛苦晒」，伸手拍落膊頭，感覺有啲脆。'], calm: ['清潔姐姐唔驚　反問佢食咗飯未', '全公司嘈晒，得清潔姐姐企定定，仲叫佢行開啲，阻住吸塵。'],
  cut: ['婚宴蛋糕離奇倒塌　新人原來有三位', '新郎新娘切蛋糕一刻，頂層公仔隔籬多咗一位。蛋糕隨即冧晒，兩位新人暫時未離婚。'], lucky: ['大妗姐：好意頭！', '全場驚叫，得大妗姐即刻執生，話「曱甴到，意頭好，百子千孫」。冇人反駁到。'], hu: ['麻雀枱爆冷　曱甴食咗糊', '四圈未打完，枱面多咗隻活牌。姑婆堅持嗰隻係發財，照計番數。'], champ: ['香檳塔有人游水　仲要係蝶式', '香檳倒到一半，塔頂出現泳客。賓客紛紛改飲汽水。'], toss: ['搶花球　接到嘅唔止係花', '新娘拋出花球，姊妹團撲埋去搶。接到嗰位即時放手，成個花球再拋多次。'], roast: ['乳豬出場　上面企住位騎師', '燈光一轉，乳豬閃令令出場，背脊仲有位騎師揮手。乳豬個價冇減。'], mic: ['司儀開咪　全場聽到嘶嘶聲', '司儀清一清喉嚨，發現支咪已經有人用緊。'], slide: ['成長片段　新郎細個有六隻腳', '大銀幕播到新郎 BB 相，突然有隻曱甴行過塊面。新娘考慮緊。'],
  show: ['深夜照鏡　望到第二張面', '少女刷牙期間，同鏡上一位訪客四目交投。據講全條邨都聽到嗰聲尖叫。']
};
const FINAL = { cafe: ['全場企上凳　茶記變雜技團', '午市期間，全場食客同伙計一齊企上凳，單車、奶茶、菠蘿油飛滿天。老闆娘話今日嗰張單照計。'], office: ['中環奇景　全公司準時放工', '一隻曱甴企上接待處，全公司即時收工，連老細都冇講嘢。人事部研究緊請唔請佢返嚟。'], banquet: ['婚宴散水　未開席就散席', '曱甴飛上龍鳳牆，全場走清。酒樓表示，人情照收，剩低嗰隻乳豬可以打包。'] };
const PLACE = { home: '屋邨單位', cafe: '茶餐廳', office: '中環寫字樓', banquet: '酒樓婚宴' };
export function story(G, P) { // P：{ dead, par, grade }
  const L = [], ids = G.st.ids, at = PLACE[SCENE]; const add = (h, b) => L.push([h, b]);
  if (ids.includes('final') && FINAL[SCENE]) add(...FINAL[SCENE]);
  for (const k of [...ids].reverse()) if (NEWS[k]) add(...NEWS[k]);
  if (G.st.brood >= 8) add('一粒蛋爆出全場　細曱甴接管現場', `一粒卵鞘喺${at}爆開，${G.st.baby}隻細曱甴四圍走，合共整爛${G.st.brood}件嘢。牠們嘅阿媽話，好欣慰。`);
  if (G.st.nick) add('詐屍！執到一半先彈起', `有人攞住掃把準備清場，「屍體」突然起身。目擊者話：「佢明明反咗肚㗎。」`); else if (G.st.sham) add('以為執到死曱甴　點知係活嘅', '裝死騙案又有新手法。警覺啲：反肚唔等於死，郁腳就更加唔係。');
  if (G.bill.has('statue')) add('神枱失守　街坊齊聲有怪莫怪', '混亂期間神枱遭殃，在場人士即時合十。曱甴冇表態。');
  if (G.top >= 5) add('五隻拖鞋追一隻　追唔到', `拖鞋級別升到最高，全場出動，結果${P.dead ? '終於打中' : '俾佢走甩'}。事後有七隻拖鞋未搵返另一邊。`);
  if (G.downs >= 3) add(`一晚暈咗${G.downs}次　原來識飛`, '多名目擊者表示本來唔驚，直至佢打開對翼。');
  if (P.dead) add('曱甴陣亡　街坊開香檳', `肇事曱甴喺${at}被當場擊斃。專家提醒：見到一隻，即係有一竇。`);
  if (G.score > 0) add(`${at}一片狼藉　損失${money(G.score)}`, '現場滿地碎片。被問到邊個整爛，眾人一齊指住隻曱甴。'); else add('曱甴入屋一晚　乜都冇發生', '住戶表示完全冇留意，仲問記者係咪搞錯地址。');
  if (G.st.eggs && G.st.brood < 8) add('床底發現不明卵鞘', '住戶以為係紅豆，準備煲糖水。'); L.push(['天文台：今晚有曱甴', '濕度九成五，最啱出街。市民記得冚好個飯煲。'], ['讀者來信', '「佢望住我，我望住佢，大家都冇郁。」——失眠嘅人']); return L;
}
export function draw(G, P, photo) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), n = store.get('plays', 0) + 1; store.set('plays', n); const S = story(G, P), lead = S[0], d = new Date();
  const T = (s, x, y, font, col = INK, al = 'left') => { g.font = font; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  // 中文逐字斷行；標點唔會企行頭
  const wrap = (s, w, font) => { g.font = font; const o = []; let l = ''; for (const ch of s.match(/[A-Za-z0-9$,.%]+|[^]/gu) || []) { if (g.measureText(l + ch).width > w && !'，。、！？」：；'.includes(ch)) { o.push(l); l = ch.trim(); } else l += ch; } if (l) o.push(l); return o; };
  const para = (s, x, y, w, size, lh, max, font = `500 ${size}px ${U}`) => { const A = wrap(s, w - size * .7, font), L = A.slice(0, max); if (A.length > max) L[max - 1] = L[max - 1].replace(/.[，。、！？」：；]*$/u, '…'); L.forEach((l, i) => T(l, x, y + i * lh, font)); return y + L.length * lh; };
  g.fillStyle = '#efe2c4'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${i % 2 ? '90,60,20' : '255,250,235'},.07)`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  // 報頭
  g.fillStyle = INK; g.fillRect(40, 36, 700, 168); T('東蟑日報', 72, 170, `900 146px ${F}`, '#f2c25a'); const b = P.dead ? bugs.ko : bugs.rich; if (b.complete && b.naturalWidth) g.drawImage(b, 748, 34, 130, 171); T(`第 ${n} 號`, 1040, 78, `700 28px ${U}`, INK, 'right'); T(MAPS.find((m) => m.id === SCENE).name + '版', 1040, 120, `900 29px ${F}`, INK, 'right'); T('零售：一粒飯', 1040, 162, `500 24px ${U}`, INK, 'right'); T('曱甴報曱甴事', 1040, 198, `500 24px ${U}`, INK, 'right');
  g.fillRect(40, 220, 1000, 4); T(`${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日　星期${'日一二三四五六'[d.getDay()]}`, 40, 256, `500 24px ${U}`); T(P.dead ? '突發：肇事者當場死亡' : '突發：肇事者在逃', 1040, 256, `700 24px ${U}`, '#a3341a', 'right'); g.fillStyle = INK; g.fillRect(40, 270, 1000, 2);
  // 頭條：分開兩截就一截一行
  const hs = lead[0].split('　'); let size = hs.length > 1 ? 98 : 104; const fit = () => Math.max(...hs.map((s) => { g.font = `900 ${size}px ${F}`; return g.measureText(s).width; })); while (fit() > 1000 && size > 54) size -= 2; let y = 270 + size * 1.08; hs.forEach((s) => { T(s, 40, y, `900 ${size}px ${F}`); y += size * 1.14; }); y -= size * .72;
  // 相
  const ph = Math.round(H - 58 - 16 - 176 - 252 - 54 - y); g.fillStyle = '#cbb98f'; g.fillRect(40, y, 1000, ph); if (photo) { const r = Math.max(1000 / photo.width, ph / photo.height), w = 1000 / r, h = ph / r; g.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, 40, y, 1000, ph); } g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(40, y, 1000, ph); y += ph + 32; T(`▲ ${PLACE[SCENE]}現場。本報記者匿喺雪櫃底攝`, 40, y, `500 23px ${U}`, '#5b4630'); y += 22;
  // 內文同數字
  g.fillStyle = INK; g.fillRect(40, y, 1000, 2); const top = y + 44; const sm = lead[1].length > 48, q = para(lead[1], 40, top + (sm ? 0 : 6), 600, sm ? 30 : 37, sm ? 45 : 55, sm ? 5 : 4);
  g.fillStyle = INK; g.fillRect(676, y + 18, 364, 222); const R = [['破壞總值', money(G.score)], ['嚇親', `${G.st.who.size} 人`], ['嚇暈', `${G.downs} 次`], ['任務', `${G.jobs.filter((j) => j.done).length} / 3`]]; R.forEach(([a, v], i) => { T(a, 698, y + 62 + i * 48, `500 26px ${U}`, '#f0dcb0'); T(v, i ? 900 : 1020, y + 62 + i * 48, `800 ${i ? 28 : 30}px ${U}`, '#f2c25a', 'right'); }); T(P.grade, 972, y + 216, `900 116px ${F}`, '#f2c25a', 'center');
  y = Math.max(q + 4, y + 252); g.fillStyle = INK; g.fillRect(40, y, 1000, 2); y += 44; const foot = H - 74;
  [S[1], S[2]].forEach((s, i) => { if (!s) return; const x = 40 + i * 516, hf = `900 32px ${F}`; let k = y; for (const l of wrap(s[0].replace('　', ' '), 484, hf).slice(0, 2)) { T(l, x, k, hf); k += 42; } para(s[1], x, k + 2, 484, 24, 35, Math.max(1, Math.floor((foot - k - 6) / 35))); }); g.fillRect(539, y - 28, 1, foot - y + 20);
  g.fillStyle = INK; g.fillRect(0, H - 58, W, 58); const site = /github\.io$/.test(location.host) ? location.host + location.pathname.replace(/(pc|mobile)\/.*$/, 'pc/') : ''; T('《東蟑西望》　你都嚟做隻曱甴', 40, H - 20, `800 27px ${F}`, '#f2c25a'); if (site) T(site, 1040, H - 21, `600 21px ${U}`, '#f0dcb0', 'right');
  return c;
}
// 由遊戲畫面影一張，變返報紙嗰種黑白網點
export function snapshot(src) {
  const w = 720, h = 405, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }), r = Math.max(w / src.width, h / src.height); g.drawImage(src, (w - src.width * r) / 2, (h - src.height * r) / 2, src.width * r, src.height * r);
  const d = g.getImageData(0, 0, w, h), p = d.data; let lo = 255, hi = 0; for (let i = 0; i < p.length; i += 64) { const l = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; lo = Math.min(lo, l); hi = Math.max(hi, l); } if (hi - lo < 12) return null; /* 影到黑鏡，唔要 */ const k = 255 / Math.max(60, hi - lo);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; let l = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11 - lo) * k; l = 255 * Math.pow(Math.max(0, Math.min(1, l / 255)), .8); l += (Math.sin((x + y) * 1.57) * Math.sin((x - y) * 1.57)) * 20; p[i] = 22 + l * .88; p[i + 1] = 16 + l * .84; p[i + 2] = 10 + l * .72; }
  g.putImageData(d, 0, 0); return c;
}
