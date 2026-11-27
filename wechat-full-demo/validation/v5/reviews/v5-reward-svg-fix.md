# V5 Reward SVG 修复交接

状态：所拥有源码修复完成；19 项奖励专项测试、30 项相邻回归测试通过。主线可开始独立审核与集成验证。没有构建浏览器或微信包、重打包、修改素材、提交 commit。

## 修改范围

- `/Users/bytedance/game/wechat-full-demo/src/ui-renderer.mjs`：仅新增已有柜体主题定义的 import，以及奖励 drawer 分支的图片矩形、文案、测量布局与滚动处理。保留此前父流程的所有修改。
- `/Users/bytedance/game/wechat-full-demo/packages/ui/manifest.json`：仅增加 `templates["reward-preview"].previewBounds`。`images: []`、面板、slot、action、素材路径均不变。
- `/tmp/shici-full-work/tests/v5-reward-preview.test.mjs`：新增实际 renderer / 实际字体 atlas / 实际图片解码测试及冻结 DOM 几何测试。
- 本报告。没有修改其他测试或业务文件。

manifest 临时格式化用于定点 patch，完成后恢复原来的紧凑 JSON。删除新增 previewBounds 后，其余 JSON 的 SHA256 与修改前一致：
`92fb2b50e793792fd8deb75789a3394f6874717f80e3a49cf5668c9346ce0ff4`。

## 冻结源几何

依据 `/tmp/shici-full-work/source-v5/collection-demo/src/main.mjs` 的 `cabinetPreview`（26–32 行）和 `openReward`（98–108 行），以及冻结 `index.html`、`styles.css`：

- 面板：`(25,125,340,639)`，未改。
- `.reward-large`：`(45,252,300,283)`；border-box、1px 边框、18px padding，未改。
- SVG viewport：`previewBounds = {x:64,y:271,w:262,h:245}`；源码明确 `height:245px;width:100%;display:block`。
- SVG viewBox：`12 205 366 510`。实际已存在柜体预览解码尺寸为 `732 × 1020`；contain 绘制为 `175.8235294117647 × 245`，居中于 viewport，X 为 `107.08823529411765`。
- 有 IMG slot 时仍优先使用原 slot 几何；没有 IMG 时使用显式 previewBounds，不再无条件解引用 `source.images[0]`。

专项 headless Chrome 测试使用冻结 index.html/styles.css 和从冻结 main.mjs 提取的原 `cabinetPreview`、奖励 innerHTML 模板，测得容器和 SVG 矩形与上述值完全一致。冻结 assets/demo.js 与该源码不一致，故几何夹具只执行提取的奖励模板，不运行该旧 bundle 或 WebGL。无 GUI、鼠标、截图文件或构建。

## 文案与布局

- R001/shapes、R003/ceramic、R005/pottery、R007/jade、R009/bronze、R010/legacy 分别使用自己的 `THEMES[].note`，不再复用 captured shapes 文案。
- renderer 直接引用已有 `reference/collection-demo/src/cabinet-skins.mjs` 中的主题定义；该文件与冻结源逐字 `cmp` 一致，未修改。
- 四种非主题套系封面 R002/R004/R006/R008 只绘制冻结源的单个通用用途段落：
  > 这是已修复套系的图鉴封面纪念，图片展示实际奖励外观。封面不占六个文物格子，也不增加铜钱收益或器物品质。
- 非主题分支不输出 themeLabel，不输出任何主题 note、换装介绍或皮肤免责声明。领取状态、条件仍使用实际 rewardPreview 值。
- 每个保留的 body slot 使用原字体、字号、颜色、letterSpacing 和 lineHeight。用实际 font.draw 返回高度计算行数，再以 CSS 1/64px 截断后的 lineHeight 修正后续位置。
- 删除非主题 p3/p4 时，各扣除原段落行高及 12px 段落间距：`76.78125 + 55.1875 = 131.96875px`。保留 p2 的新增换行高度另行加回，因此不是仅跳过绘制后留下空白，也不会将按钮挤入文案。
- 原 shapes 文案每个 body slot 的 Y 与捕获值完全一致；既有 panel、背景、按钮绘制样式未改。
- 在绘制前计算新的 backY 与 scrollMax，再将 app.scroll clamp 到 `[0,scrollMax]`；绘制和返回命中区共用同一个 scroll 值。
- 原 drawer clip `(28,238,334,523)` 保留。六主题最大滚动时返回按钮启用，按钮底部为 `741`，距 clip 底部 `761` 保留 20px；额外长条件/长标签亦不重叠。切换到较短封面后的过大滚动和负滚动均正确 clamp。

## TDD 与验证

首次新增测试运行：10 失败、1 通过。空 images 实际 drawers 复现 `Cannot read properties of undefined (reading 'x')`，manifest 缺 previewBounds，IMG 封面分支缺通用用途文案。

修复后，最终运行：

```bash
/Users/bytedance/.local/node-v22/bin/node --test \
  /tmp/shici-full-work/tests/v5-reward-preview.test.mjs \
  /tmp/shici-full-work/tests/v3-ui-real-layout.test.mjs \
  /tmp/shici-full-work/tests/font.test.mjs \
  /tmp/shici-full-work/tests/image-loader.test.mjs
```

结果：49 tests，49 pass，0 fail，0 skipped。

奖励专项 19 项包含：冻结 DOM 精确矩形、部署 manifest 几何、六主题实际解码图片的 draw 参数及内区像素比对、六个独立 note、字体样式与原 shapes Y、上下滚动裁剪、四种封面分别在 SVG-template/IMG-slot 两条路径的通用文案和段落删除 offset、长文字不重叠与可达返回按钮、IMG slot 优先、滚动上下界 clamp。

`node --check wechat-full-demo/src/ui-renderer.mjs` 通过。未运行主线全量测试、重建后的浏览器触控复测、原生设备或真实微信云验证。

## 父流程必须处理的字体依赖

当前 `packages/ui/fonts.json` 的 Kai atlas 缺少新主题 note 中 35 个字：

`暖米黄灰顶鱼刀感艳堆浅嵌钴淡团叶疏透筋磨而铆钉甲雷端斑驳脏厚纵暗芯安静`

本修复已传入正确 note，但现有 font.draw 对缺字不绘制字形，因此现有包还不能完整显示这些新主题说明。专项测试验证实际传入文案及布局，不代表缺失字形已解决。父流程生成字体 atlas 时须纳入全部六个 THEMES.note 与通用封面用途文案，再执行全量测试、六主题触控复测和最终打包。本次按权限未修改 fonts.json、字体图片或生成脚本。
