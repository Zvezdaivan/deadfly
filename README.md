# 死烏蠅！

你係一隻烏蠅，喺香港公屋單位入面引屋企人出手，等佢哋自己打爛成間屋。打爛嘅嘢愈貴，分數愈高。

**玩：**

- 最新試玩版，有立體聲效同新光影，手機、平板、電腦都得（v0.4.1）：https://zvezdaivan.github.io/deadfly/v0.4.1/
- 上一個試玩版（v0.4）：https://zvezdaivan.github.io/deadfly/v0.4/
- 手機、平板、電腦都得（v0.3.1）：https://zvezdaivan.github.io/deadfly/mobile/
- 只限電腦（v0.2.1，手機開會自動轉去上面嗰版）：https://zvezdaivan.github.io/deadfly/

**下一關《東蟑西望》（原型）：** 今次你係隻曱甴，夜晚衝出嚟嚇人，飛中人會暈低。拖鞋級別一至五隻，五隻就全屋人殺到。

- 測試中（v0.6.1 高畫質，手機版一齊升級，只喺 `roach-v0.6` 呢個 branch）：`roach/v0.6.1/pc/`、`roach/v0.6.1/mobile/`；網址加 `?bench=1` 會自動比較各級畫質嘅流暢度，加 `?q=0` 會用標準畫質。素材來源見 `CREDITS.md`
- 最新電腦版（v0.5.2）：https://zvezdaivan.github.io/deadfly/roach/v0.5.2/pc/
- 最新手機、平板版（v0.5.2）：https://zvezdaivan.github.io/deadfly/roach/v0.5.2/mobile/
- 上一版電腦版（v0.5）：https://zvezdaivan.github.io/deadfly/roach/v0.5/pc/
- 上一版手機、平板版（v0.5）：https://zvezdaivan.github.io/deadfly/roach/v0.5/mobile/
- 最初原型（v0.2）：https://zvezdaivan.github.io/deadfly/roach/v0.2/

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
