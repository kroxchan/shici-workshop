# 拾瓷工坊 · 清晰度修正版与新版同步

独立微信小游戏工程与浏览器试玩，沿用冻结原 Demo 的 390×844 布局、人物动效、曲面修复与业务规则。已同步 14 种器物／40 个品级、市场随机工具、好友示例藏品册、多包裹、拍卖、柜体主题与新音效。验收范围和证据见《交付与验证说明》。

本机试玩：http://127.0.0.1:8770/wechat-full-demo/

浏览器 ZIP 解压后运行 `python3 -m http.server 8773 --bind 127.0.0.1`，打开 http://127.0.0.1:8773/ 。全部素材随包，首次音乐播放受浏览器限制时需轻点页面。

微信开发者工具选择“小游戏模式”，导入本目录，现用 AppID `wxfc0fd783a299d869`。本机另有只含构建后代码和资源的 `/Users/bytedance/game/wechat-full-playable`，用于直接试玩。本机命令：

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project /Users/bytedance/game/wechat-full-playable
```

`game.js` 适配微信宿主并加载 `runtime.js`；`game.json` 注册资源分包。已构建工程可直接运行。修改源码后在项目目录运行 `npm install`、`npm run build:browser`、`npm run build:native`。图片逻辑路径和无损还原配方由 `packages/art/manifest.json` 提供，不能直接删除映射。

没有上传／发布。真机与真实好友数据仍未验收；需要 WebGL2。微信包体 29.75 MiB，源码与验证目录不计入运行包。视觉对照位于 `validation/`。
