// 調校手感、難度同價錢，全部喺呢個檔案。長度單位：1 = 10 厘米。
export const CFG = {
  scoreVersion: 1,
  round: 180, lives: 3,
  statue: 'guanyin',            // 'guanyin' 觀音 | 'cat' 招財貓
  gravity: 60,
  roach: { speed: 12.5, dash: 34, dashTime: .2, dashCool: 1.1, air: 13, jump: 33, fly: 19, flyTime: 5, camDist: 5.2, sens: .0023,
           scare: [0, 10, 25, 40], needJump: 100, needFly: 250, refill: 25 },
  show: { at: 40, wait: 40, bonus: 150 }, // 阿女入廁所：開局幾耐、畀幾耐你、嚇親加幾多
  fly: { speed: 15, accel: 7, drag: 4, dash: 46, dashTime: .16, dashCool: 1.1, sens: .0023, camDist: 4.4,
         hungerLoss: 1.5, eat: 16 },
  // notice：幾近先會留意到你；patience：追幾多秒就放棄；cool：返去做嘢之後幾耐唔理你
  people: {
    mum:  { speed: 9, rageSpeed: 3, notice: 8.5, patience: 8, cool: 6, windup: .75, rageWindup: .25, swing: .13, recover: 1, rageRecover: .35, aimLag: .1, error: .15, rageError: 1.6, head: 1.25 },
    dad:  { speed: 7.5, rageSpeed: 2.5, notice: 9.5, patience: 8, cool: 6, windup: .85, rageWindup: .25, swing: .14, recover: 1.2, rageRecover: .4, aimLag: .1, error: .3, rageError: 2, range: 15, power: 38, head: 1 },
    girl: { speed: 9, rageSpeed: 0, notice: 9, patience: 8, cool: 6, windup: .8, rageWindup: .2, swing: .14, recover: 1, rageRecover: .3, aimLag: .1, error: .5, rageError: 1, head: 1 },
    gran: { speed: 5.5, rageSpeed: 2, notice: 8, patience: 9, cool: 7, windup: 1, rageWindup: .3, swing: .18, recover: 1.3, rageRecover: .4, aimLag: .12, error: .2, rageError: 1.6, head: 1.6 }
  },
  // 難易度只改「幾主動」，出手速度同準繩度三級一樣
  // notice／gain：留意到你嘅距離同速度；patience：追幾耐；cool：放低你幾耐；hunt：0 唔搵、1 間中巡屋、2 一路搵到你為止
  diff: {
    easy: { name: '低', tip: '要行得近先見到你，嚇完好快冇事', notice: 1, gain: 1, patience: 1, cool: 1, hunt: 0 },
    mid:  { name: '中', tip: '隔遠啲都見到你，間中會起身巡屋', notice: 1.6, gain: 1.5, patience: 1.7, cool: .5, hunt: 1, rest: [9, 16] },
    hard: { name: '高', tip: '一開局就周圍搵你出嚟打', notice: 2.3, gain: 2.4, patience: 2.6, cool: .2, hunt: 2, rest: [2, 4] }
  },
  dropShare: .1, comboWindow: 3, comboCount: 3, comboBonus: .2, maxShards: 70
};
// price：遊戲港幣；brk：幾快嘅撞擊先會爛（冇就係打唔爛）；hp：要重擊幾多次
export const KINDS = {
  apple:   { name: '蘋果', price: 5, mass: .5 },
  orange:  { name: '橙', price: 5, mass: .5 },
  glass:   { name: '玻璃杯', price: 20, mass: .4, brk: 14, col: 0xbfe6ea },
  bowl:    { name: '公雞碗', price: 30, mass: .5, brk: 14, col: 0xf4f1e6 },
  remote:  { name: '遙控器', price: 120, mass: .4 },
  tile:    { name: '麻雀', price: 10, mass: .15 },
  stool:   { name: '膠凳', price: 40, mass: 1.2 },
  clock:   { name: '鬧鐘', price: 90, mass: .5, brk: 17, col: 0xd8412f },
  frame:   { name: '全家福相架', price: 150, mass: .5, brk: 15, col: 0x8a5a33 },
  pig:     { name: '豬仔錢罌', price: 250, mass: .8, brk: 15, col: 0xf08a9b },
  incense: { name: '香爐', price: 200, mass: .9, brk: 17, col: 0xb98a2e },
  vase:    { name: '花樽', price: 300, mass: .9, brk: 14, col: 0x2f62b5 },
  lamp:    { name: '座地燈', price: 800, mass: 2.2, brk: 15, col: 0xf3e2b3 },
  statue:  { name: '觀音像', price: 1500, mass: 1.2, brk: 15, col: 0xf7f4ee },
  tv:      { name: '電視', price: 5000, mass: 7, brk: 15, hp: 3, col: 0x16181c },
  rice:    { name: '叉燒飯', price: 48, mass: .8, food: 1 },
  bun:     { name: '菠蘿包', price: 8, mass: .4, food: 1 },
  melon:   { name: '西瓜', price: 35, mass: 1.5, food: 1 },
  // 廚房
  plate:   { name: '碟', price: 25, mass: .5, brk: 13, col: 0xf4f1e6 },
  soy:     { name: '豉油樽', price: 18, mass: .6, brk: 15, col: 0x3a1a10 },
  thermos: { name: '暖水壺', price: 160, mass: 1, brk: 15, col: 0xd8412f },
  cooker:  { name: '電飯煲', price: 380, mass: 2.4, brk: 16, hp: 2, col: 0xf4f1ea },
  wok:     { name: '鑊', price: 220, mass: 2 },
  fish:    { name: '蒸魚', price: 88, mass: .9, food: 1 },
  banana:  { name: '香蕉', price: 12, mass: .5, food: 1 },
  // 睡房
  monitor: { name: '電競螢幕', price: 1800, mass: 3, brk: 15, hp: 2, col: 0x16181c },
  robot:   { name: '限量機械人模型', price: 680, mass: .6, brk: 14, col: 0x3c7fc0 },
  desklamp:{ name: '枱燈', price: 180, mass: .8, brk: 15, col: 0xf0c23c },
  chips:   { name: '薯片', price: 15, mass: .3, food: 1 },
  // 廁所
  cup:     { name: '漱口杯', price: 22, mass: .4, brk: 14, col: 0xa8dbe3 },
  cream:   { name: '貴價面霜', price: 980, mass: .4, brk: 14, col: 0xf3e6ea },
  shampoo: { name: '洗頭水', price: 45, mass: .7 },
  duck:    { name: '膠鴨仔', price: 25, mass: .25 },
  dryer:   { name: '風筒', price: 260, mass: .7, brk: 16, col: 0xe56a9b },
  roll:    { name: '廁紙', price: 5, mass: .2 }
};
