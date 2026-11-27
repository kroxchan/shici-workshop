# 拾瓷工坊 · 修复 Demo

玩法依据：[已确认的 PRD 流程](../design/碎片修复小游戏-PRD-v0.1.md)。本次参数：[Demo 开发基线](../design/修复Demo开发基线.md)。暂用名，模拟买家与游戏币，不含真实支付、真实广告或线上交易。

## 试玩

离线网页入口：`dist/index.html`。打开后点击“拾起第一批碎片”。

可分享的同版单文件位于 `export/拾瓷工坊-demo.html`；微信本地测试包位于 `export/拾瓷工坊-微信测试包.zip`，解压后用微信开发者工具打开 `wx-minigame/`。测试结果见 [验收记录](./验收记录.md)。

1. 点一下拾起碎片，或拖入下方托盘，捡齐六片。
2. 在放大的碎片上来回擦洗。洗好一片后放开手指，碎片收进托盘，下一片自动移入。
3. 拖动清洗后的碎片，按纹样拼回轮廓。靠近目标时自动转正，放开吸合；已拼好的部分可整体拖动。
4. 沿接缝填入材料，再刮平；随后在盘面上来回抛光。工具随工序自动接替。
5. 成品可以对照修复前状态，再主动送拍。
6. 查看参考估价，设置最低接受成交价。底价过高会流拍，器物仍归你，可以改价再试。
7. 成交后去市场，观察下一批碎片再购买。资金不足时可免费拾取。

免费提示会标出一处待处理区域，不直接代替操作。右上「···」里有声音、藏品册和市场。浏览器会在本机保存进度；「···→藏品册→重新体验→确认重开」清除当前试玩记录。

本轮反馈迭代依据：[动效与交互基线](../design/修复Demo动效迭代基线.md)。加入归位、换片、吸合、扫光、报价脉冲、落槌及金币入账效果；系统设置减少动态效果时显示最终状态。

鼠标与触控均可操作。空格可拾取或处理下一处污区／接缝；拼接时支持键盘 `R` 右转、`Shift+R` 左转、方向键移动选中碎片，拼好自动选下一片；底价界面支持数字键及退格。金额也可通过游戏内数字键盘输入，微信包不依赖 DOM 输入框。

## 工程

| 文件 | 职责 |
| --- | --- |
| `src/model.js` | 工序、局部覆盖、拼接容差、拍卖、购买及存档校验。 |
| `src/motion.js` | 与帧率无关的缓动、连续重新定向及减少动态效果支持。 |
| `src/artwork.js` | 瓷盘、碎片、污层、修复材料、工具与桌面绘制。 |
| `src/main.js` | 单 Canvas 界面、鼠标／触控、声音、存档及自动试玩接口。 |
| `game.json` | 游戏标题、工坊配置及可调操作参数。 |
| `game.js` | 从源文件拼接得到的工坊单源运行文件。 |
| `tests/model.test.mjs` | 业务规则测试。 |
| `tests/motion.test.mjs` | 动画中间态、目标位置、重新定向、减少动态效果。 |
| `tests/ui.e2e.mjs` | 实际指针、多指回归、刷新恢复、流拍改价、再次购买、点选拾取和减少动态效果完整修复。 |
| `scripts/bundle.mjs` | 生成 `game.js`。 |

修改源文件后先重新生成 `game.js`，再调用工坊构建，不能只修改已有 `dist/index.html`。

```bash
node --test tests/model.test.mjs tests/motion.test.mjs
node scripts/bundle.mjs
node --check game.js
node --test tests/ui.e2e.mjs
```

本机 Node 绝对路径为 `/Users/bytedance/.local/node_modules/node/bin/node`；终端未配置 Node PATH 时用此路径替换上述 `node`。

工坊 MCP 工具调用均传入：

```json
{"workspaceDir":"/Users/bytedance/game","path":"repair-demo"}
```

本机已通过 `.trae/mcp.json` 导入工作区 MCP 配置。当前会话也可用工作区外的 `mcp_call.py` 启动同一配置进行标准协议调用：

```bash
python3 /Users/bytedance/.local/share/dsh-game-studio-tooling/mcp_call.py game_studio_build '{"path":"repair-demo","note":"更新修复体验"}'
python3 /Users/bytedance/.local/share/dsh-game-studio-tooling/mcp_call.py game_studio_playtest '{"path":"repair-demo","platform":"wechat","seconds":60}'
```

## 交付边界

这是用于验证修复手感与经营循环的 Demo。清洗、拼接、填缝、刮平和抛光均有实际操作与状态；拍卖价格由固定模拟买家规则决定。

正式上线仍需真实 AppID、微信开发者工具及手机真机测试。工坊微信模拟器的结果不等于真机验收或审核通过。价格、碎片数量与操作阈值均为本轮试玩参数，可继续迭代。
