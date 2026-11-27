# 修复 Demo Implementation Plan

> **For agentic workers:** 使用 executing-plans 按任务实施；本轮用户已授权继续开发。工作区没有 Git 仓库，使用独立 `repair-demo/` 项目目录，不执行提交。

**Goal:** 交付能完成清洗、拼修、抛光、拍卖与再次购买的竖屏游戏 Demo。

**Architecture:** `src/model.js` 管理覆盖、器物状态与交易，`src/artwork.js` 绘制陶瓷与工具，`src/main.js` 管理单 Canvas 界面、触控和恢复；拼接生成 `game.js`，由工坊 MCP 构建与导出。

**Tech Stack:** DSH Game Studio、Canvas 2D、JavaScript、Node 原生测试、标准 MCP。

## Task 1：MCP 接入与工程

- [x] 将已验活配置导入 TRAE 实际支持的工作区 `.trae/mcp.json`，以相同配置的标准 MCP 继续开发。
- [x] 用 `game_studio_create` 创建 `repair-demo/`，传入当前工作区绝对路径。
- [x] 将 `game.json` 标题与规则替换为《修复Demo开发基线》，移除采集游戏角色槽位。

## Task 2：先写业务测试

文件：`repair-demo/tests/model.test.mjs`。

- [x] 建立工序前置、局部覆盖、金额边界、流拍重试、重复结算、余额不足与存档恢复测试，先确认因模型缺失失败。
- [x] 测试接口示例：

```js
const s = M.createState();
assert.equal(s.stage, 'collect');
assert.throws(() => M.startAuction(s, NaN), /价格/);
assert.deepEqual(M.runAuction(80, [100,120,90], 10).bids.map(b => b.price), [80,90,100,110]);
```

## Task 3：业务模型

文件：`repair-demo/src/model.js`。

- [x] 实现 `createState`、`collect`、`brush`、`rotate`、`drop`、`startAuction`、`settleAuction`、`purchase`、`restore`。
- [x] 所有有效性校验置于模型内：覆盖必须命中目标，拍卖必须为成品，购买必须余额足且无活动器物，结算只能执行一次。
- [x] 运行 `node --test repair-demo/tests/model.test.mjs`，14 项通过。

## Task 4：绘制、触控与存档

文件：`repair-demo/src/artwork.js`、`repair-demo/src/main.js`、`repair-demo/scripts/bundle.mjs`。

- [x] 绘制三种器物、共享边缘碎片、污层遮罩、接缝与抛光表现。
- [x] 绑定指针操作、旋转、帮助、主动工序切换、拍卖定价、市场购买和成品记录。
- [x] 实现声音开关、重开确认、存档错误提示、窗口适配与触控取消处理。
- [x] 用脚本按模型→绘制→交互顺序拼接 `game.js`，执行 `node --check game.js`。

## Task 5：试玩、导出与交付

- [x] `game_studio_build` 构建，`game_studio_playtest(platform: "wechat")` 验证完整循环。
- [x] 自动操作复用实际触控和业务规则，没有直接跳工序或伪造完成。
- [x] 检查截图，补充定价流拍、重复点击、多指回归与第二轮购买的端到端断言。
- [x] 用 `game_studio_export` 与 `game_studio_export_wechat` 生成离线网页与微信包，不上传。
- [x] 更新 README 和验收记录，交付实际试玩入口并说明宿主接入、真机及广告的实际状态。
