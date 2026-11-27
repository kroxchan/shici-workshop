# 拾瓷工坊：首页微信小场景

此工程只适配完整 Demo 展开后的首页，独立于原网页及此前的 Canvas 重绘工程。

这是适配验证版，尚未按“最终画面完全一致”验收通过。布局坐标及人物原算法已对齐；合成仍有像素细节差异，详见 `验证结果.md`。

浏览器查看：<http://127.0.0.1:8770/wechat-home-scene/>

冻结基线对照：<http://127.0.0.1:8770/design/baselines/shici-home-reference.html>

## 本轮内容

保留原来的 390×844 坐标系、背景、牌匾、按钮、人物、桌面与前后遮挡。人物使用原 `scene-motion.js` 的三角网格变形和 24Hz 更新条件；盘片与扫光按 60Hz 时间采样生成局部素材，飞鸟按原路径及翼动周期合成。各元素没有重新排版，屏幕尺寸变化时整套场景共同等比缩放、居中。

藏品册、旧物市场、钱袋、设置、开始修复均可验证原坐标触摸和 140ms 按压反馈。点击输出 `[home:route]` 场景路由事件。本轮没有接入材料夹、交易、图鉴、修复工序，也不包括画卷展开过程。

## 微信开发者工具

项目根目录就是本目录，项目类型是「小游戏」，入口是 `game.js`。`game.json` 声明本地首页分包；先加载分包及图片，再创建首页。启动成功日志为 `[home:ready]`，失败日志分别为 `[home:failed]` 和 `[home:subpackage-failed]`。

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project /Users/bytedance/game/wechat-home-scene
```

使用工作区已提供的 AppID，仅打开本地调试工程；没有上传、发布或请求新权限。

原生宿主使用一个上屏 Canvas，其他 Canvas 只做离屏人物变形和按钮反馈。主入口不使用浏览器 DOM、HTML 或外部请求。支持触摸取消、后台暂停恢复及窗口变化。

## 复现与证据

```bash
npm test
npm run capture
npm run build
npm run verify
node tools/native-check.mjs
node tools/package-report.mjs
```

捕获、构建和浏览器验证脚本使用当前机器已安装的 game-studio 中的 Playwright、PNG 与 esbuild 依赖。DOM-free 宿主验证使用本目录的 `@napi-rs/canvas` 开发依赖。微信运行时不依赖这些工具包。

`packages/home/manifest.json` 记录原网页哈希、按钮实测矩形与局部时间轴；`validation.json` 记录同步截图差异；`native-validation.json` 记录独立宿主的启动、触摸、生命周期与包体检查。原始截图及差分保存在 `/tmp/shici-home-validation/`，最终对照图另放在工程的 `validation/` 目录。原网页在其他工作中发生更新，因此比较采用工作区 `design/baselines/shici-home-reference.html` 的冻结副本；`reference/scene-motion.js` 是该副本内的原人物脚本。

## 平台边界

微信胶囊由平台绘制，可能盖住原位置的设置按钮。本工程按用户要求保留设置坐标，没有移动控件避让。

浏览器同步比对、独立无 DOM 宿主验证、CLI 打开与手机真机验证是不同证据。CLI 打开成功不代表真机画面已验证；像素相同程度以实测报告为准，不将近似差异称为零差异。
