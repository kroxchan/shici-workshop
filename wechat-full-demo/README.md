# 拾瓷工坊 · 新版全量微信试玩 v5

已接入冻结新版 Demo：一次性工具与首次礼包、五档品相、工作台平移、完成开门亮相、六套真实柜体、按修复记录查看详情、新版竞价节奏和分档音效。保留原布局、人物动作与曲面修复。

本机浏览器试玩：http://127.0.0.1:8770/wechat-full-demo/

微信开发者工具中的运行工程为 `wechat-full-playable`，AppID 为 `wxfc0fd783a299d869`。通过 CLI 打开：

```bash
/Applications/wechatwebdevtools.app/Contents/MacOS/cli open --project /Users/bytedance/game/wechat-full-playable
```

私有微信预览二维码在 `validation/微信试玩二维码-v5.png`。已生成预览，没有提交正式发布。

本轮将主游戏 259 个 WebP 改为 139 个无损 PNG 与 120 个高质量 JPG，额外 7 个好友柜体改为 6 个 PNG 与 1 个 JPG，修复微信上传过滤图片导致的扫码黑屏；请使用重新生成的二维码。转码、JPG 误差、无损图片还原和实际预览包检查见 `validation/png-fix/`，iPhone 18 Pro 尚待新码复测。

真实好友榜已接开放数据域，使用 `screenCanvas`，基础库要求 3.6.6 及以上。当前开发者工具基础库为 3.18.0，但账号尚未授予好友读取权限，探针未发送好友读取请求。扫码进入好友功能后授权，并以两个同 AppID 的微信好友账号验证真实可见性；当前不能宣称已取得真实好友数据。公开分数与藏品册须主动选择，可独立撤回。浏览器中的示例好友有明确演示身份。

完整验收、视觉对照、包体及接口证据见 `交付与验证说明.md`。图片文件可能是透明像素打包或差分编码，必须通过 `packages/art/manifest.json` 的别名与还原配方加载，不能直接读取物理文件代替原图。

本目录包含可继续开发的源码与构建后文件。安装依赖后构建：

```bash
npm install
npm run build:browser
npm run build:native
```

`build:native` 同时构建开放数据域代码，使用随包现有素材。浏览器包解压后运行 `python3 -m http.server 8773 --bind 127.0.0.1`，打开 http://127.0.0.1:8773/ 。首次声音播放需要轻点页面。
