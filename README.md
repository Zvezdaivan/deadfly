# 死烏蠅！

你係一隻烏蠅，喺香港公屋單位入面引屋企人出手，等佢哋自己打爛成間屋。打爛嘅嘢愈貴，分數愈高。

**玩：**

- 最新試玩版，有立體聲效同新光影，手機、平板、電腦都得（v0.4.1）：https://zvezdaivan.github.io/deadfly/v0.4.1/
- 上一個試玩版（v0.4）：https://zvezdaivan.github.io/deadfly/v0.4/
- 手機、平板、電腦都得（v0.3.1）：https://zvezdaivan.github.io/deadfly/mobile/
- 只限電腦（v0.2.1，手機開會自動轉去上面嗰版）：https://zvezdaivan.github.io/deadfly/

**下一關《東蟑西望》：** 今次你係隻曱甴，夜晚衝出嚟嚇人，飛中人會暈低。拖鞋級別一至五隻，五隻就全屋人殺到。

- 最新電腦版（v1.1.1）：https://zvezdaivan.github.io/deadfly/roach/v1.1/pc/
- 最新手機、平板版（v1.1.1）：https://zvezdaivan.github.io/deadfly/roach/v1.1/mobile/

v1.1 新增：裝死（等人攞掃把埋嚟先彈起身）、生蛋（爆一竇細曱甴幫手攞分）、每局三個任務，同埋完場自動出版嘅《東蟑日報》。四張地圖：公屋、茶餐廳、中環寫字樓、酒樓婚宴，主頁自己揀。後面三張各有一批 gimmick，做齊任何三個就解鎖重頭戲。素材來源同授權見每個版本入面嘅 `CREDITS.md`。

- 上一版電腦版（v1.0.2）：https://zvezdaivan.github.io/deadfly/roach/v1.0/pc/
- 上一版手機、平板版（v1.0.2）：https://zvezdaivan.github.io/deadfly/roach/v1.0/mobile/
- 舊版電腦版（v0.5.2）：https://zvezdaivan.github.io/deadfly/roach/v0.5.2/pc/
- 舊版手機、平板版（v0.5.2）：https://zvezdaivan.github.io/deadfly/roach/v0.5.2/mobile/
- 更舊電腦版（v0.5）：https://zvezdaivan.github.io/deadfly/roach/v0.5/pc/
- 更舊手機、平板版（v0.5）：https://zvezdaivan.github.io/deadfly/roach/v0.5/mobile/
- 最初原型（v0.2）：https://zvezdaivan.github.io/deadfly/roach/v0.2/

**另一隻遊戲《上山》（試玩版）：** 第一身睇香港監獄獨立囚室嘅一日。「上山」係監獄術語，即係俾人送上去獨立囚禁。人物、信件、電台、牌子全部虛構，同懲教署無關。

- 最新版（v1.3）：https://zvezdaivan.github.io/deadfly/prison/v1.3/
- 固定入口，永遠去最新版：https://zvezdaivan.github.io/deadfly/prison/
- 舊版（v1.2）：https://zvezdaivan.github.io/deadfly/prison/v1.2/
- 舊版（v0.9）：https://zvezdaivan.github.io/deadfly/prison/v0.9/
- 舊版（v0.7）：https://zvezdaivan.github.io/deadfly/prison/v0.7/

v1.3 新增：收音機多咗健身台，跟住做掌上壓同 Burpee；有筆有紙可以畫畫，貼上牆或者存做 JPEG，不過職員見到會叫你拆；書架加到三十九本，多咗世界文學同自由民主嘅書；天花吊扇按玩家指正換成床上方嘅不鏽鋼滾筒風機；囚室鐵閘同隔籬倉統一。

之前已經有：朝早十點有職員開閘帶你去放風，可以行圈、拉筋、望天；身上口袋用格仔砌位，書、收音機、煙同零食都帶得出去。走廊有職員巡房傾偈、囚友派飯同推三文治報紙車。可以食煙、刷牙、鋪床、搣零食、拆信、聽自創電台、爬上洗手盆望海。操作方法入到遊戲會見到，下面嗰個按鍵表只係《死烏蠅！》用。素材來源見 `prison/v1.3/CREDITS.md`。

唔使安裝，唔使登入。手機用畫面上嘅搖桿同掣，建議打橫玩。電腦按鍵如下：

| 按鍵 | 動作 |
|---|---|
| 滑鼠 | 轉向 |
| W A S D | 飛行 |
| Space | 上升 |
| Shift 或 C | 下降 |
| 滑鼠左鍵 | 衝刺閃避 |
| E | 降落／起飛（停喺食物上會自動食） |
| Esc | 暫停 |

最高分同設定只會存喺你自己個瀏覽器，遊戲唔會收集或者傳送任何資料。

## 開發

純 HTML、CSS、JavaScript，冇 build step。本機試玩：

```
python3 -m http.server 8000
```

難度、價錢同手感都喺 `js/config.js`。

用咗 [Three.js](https://threejs.org) 同 [cannon-es](https://github.com/pmndrs/cannon-es)，兩者都係 MIT 授權，授權文件喺 `vendor/`。
