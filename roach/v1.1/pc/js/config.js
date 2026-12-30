// 調校手感、難度同價錢，全部喺呢個檔案。長度單位：1 = 10 厘米。
export const CFG = {
  version: '1.1.1', scoreVersion: 4, // v1.1 加咗任務獎金同細曱甴，紀錄由頭計
  round: 240, lives: 3,
  statue: 'guanyin',            // 'guanyin' 觀音 | 'cat' 招財貓
  gravity: 60,
  roach: { speed: 12.5, dash: 34, dashTime: .2, dashCool: 1.1, air: 13, jump: 33, fly: 19, flyTime: 5, camDist: 5.2, sens: .0023,
           scare: [0, 10, 25, 40], needJump: 100, needFly: 250, needEgg: 400, refill: 25 },
  // 裝死：信幾多隻拖鞋以下、同一個人幾耐後先會再信、彈起嚇幾多（最早 → 最後一刻）；tire = 呃得多就愈嚟愈唔驚
  sham: { heat: 4, again: 40, cool: 2.5, far: 38, min: 40, max: 90, nick: .6, tire: .8 },
  // 生蛋：等幾耐爆、一竇幾多隻（lite = 手機）、行幾耐、每隻撞幾多次、鍾意搵人嘅比例、畀人踩中機會、嚇人幾多；fill = 再嚇幾多先有下一粒
  brood: { wait: 4.5, min: 8, max: 10, lite: 8, life: 20, hits: 3, people: .3, stomp: .3, scare: 7, mass: 1.6, fill: 150 },
  par: { home: 6000, cafe: 4000, office: 16000, banquet: 80000 },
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
  // 拖鞋級別：全屋人幾想打死你。seen 遠見／腳邊／貼面，cost 每幾多錢升一級，watch 俾人望住每秒加，faint 撞暈人，lose 每級要甩開幾多秒
  heat: { seen: [0, .4, .6, .8], cost: 2200, watch: .04, faint: .7, show: 1.2, lose: [0, 6, 7, 8, 9, 11], death: 2, spread: [0, 0, 0, 13, 7, 2] },
  // rate：升得幾快；calm：甩身要幾耐；slots：最多幾多個人同時出手
  diff: {
    easy: { name: '低', tip: '拖鞋升得慢、跌得快，一次得一個人出手', notice: 1, gain: 1, patience: 1, cool: 1, hunt: 0, rate: .7, calm: .75, slots: 1 },
    mid:  { name: '中', tip: '佢哋間中會自己巡屋，兩個人可以一齊打', notice: 1.6, gain: 1.5, patience: 1.4, cool: .5, hunt: 1, rest: [14, 24], rate: 1, calm: 1, slots: 2 },
    hard: { name: '高', tip: '拖鞋升得快又難跌，三個人圍住你打', notice: 2.2, gain: 2, patience: 1.8, cool: .3, hunt: 1, rest: [6, 12], rate: 1.35, calm: 1.35, slots: 3 }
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
  pasta:   { name: '火腿通粉', price: 46, mass: .7, brk: 14, col: 0xf4f1e6 },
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
  roll:    { name: '廁紙', price: 5, mass: .2 },
  // 新單位
  tank:    { name: '魚缸', price: 2800, mass: 4.5, brk: 13, hp: 2, col: 0x9fd8ea },
  globe:   { name: '地球儀', price: 160, mass: .7, brk: 16, col: 0x3c86c0 },
  trophy:  { name: '獎盃', price: 350, mass: .8, brk: 18, col: 0xe0b64e },
  perfume: { name: '法國香水', price: 680, mass: .35, brk: 13, col: 0xe9b9c6 },
  teapot:  { name: '紫砂茶壺', price: 420, mass: .6, brk: 13, col: 0x7a3f28 },
  micro:   { name: '微波爐', price: 780, mass: 3, brk: 16, col: 0x2a2d31 },
  tfan:    { name: '座枱風扇', price: 320, mass: 1, brk: 16, col: 0xe8eef0 },
  plant:   { name: '盆栽', price: 120, mass: .9, brk: 14, col: 0xb8653a },
  teddy:   { name: '熊公仔', price: 180, mass: .4 }
};
