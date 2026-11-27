# 拾瓷工坊 · PNG／JPG 兼容试玩版

微信开发者工具用 CLI 打开 `wechat-png-playable` 文件夹；手机使用 `validation/微信试玩二维码-v5.png` 新码。浏览器入口：`http://127.0.0.1:8770/wechat-png-release/`。

主游戏 259 个 WebP 已转换为 139 个无损 PNG 和 120 个 JPG；好友域另有 7 个 WebP 改为 PNG／JPG。四套字体使用透明 PNG。所有清单、别名与依赖路径已同步。

本包使用已验收 v5 的冻结运行代码，未混入其他会话正在修改的盲包与经济规则。原 Demo 和同期开发代码保持独立。

这是预构建的可运行交付物。`src/image-loader.mjs` 仅供资源验证；不包含整套可重新构建源码。
