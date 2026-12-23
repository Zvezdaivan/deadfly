# 死烏蠅！

你係一隻烏蠅，喺香港公屋單位入面引屋企人出手，等佢哋自己打爛成間屋。打爛嘅嘢愈貴，分數愈高。

**玩：** https://zvezdaivan.github.io/deadfly/

要用電腦，加鍵盤同滑鼠。唔使安裝，唔使登入。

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
