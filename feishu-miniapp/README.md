# 拾瓷工坊飞书小程序入口

已按“小程序入口 + 完整游戏网页”制作。`package/` 是标准飞书原生项目，`src/` 是 Taro 维护源码。当前完成本地打包和入口行为检查，尚未完成飞书客户端验收或发布。

## 内容

| 路径 | 用途 |
| --- | --- |
| `package/` | 可交给官方 opdev 处理的原生项目，含 app.json、project.config.json、完整页面资源 |
| `native/` | 原生入口源文件；页面使用官方 web-view、bindload、binderror |
| `src/` | Taro 4.1.9/React/TypeScript 维护源码 |
| `workshop.config.json` | 唯一的游戏地址、应用 ID、版本与配色基线 |
| `scripts/package-native.cjs` | 使用 Node 标准库生成原生项目并检查文件、配置、JS 语法 |
| `package-manifest.json` | 本地项目字节数、文件 SHA-256 与发布状态 |

入口直接加载：
https://test-dg4aji2qdcdb.feishuapp.com/app/app_17jvunmwgbe

游戏界面、素材、存档和规则由该网页管理。小程序没有新增 tabBar、游戏内菜单、云存档或自动账号绑定。首次播放音频仍需要用户手势。访问权限沿用妙搭现有配置。

## 本地生成

在项目目录执行：

```bash
node scripts/package-native.cjs
```

该命令生成 `package/` 和 `package-manifest.json`，不调用 Taro/NPM，不上传、不修改应用。

当前 Taro 模板与官方飞书插件版本存在差异：模板是 4.1.9，飞书插件 1.1.5 声明 Taro 3 依赖。因此此原生包直接使用标准飞书页面文件，不是 Taro 飞书编译结果。已通过指定 Skill 云预览工具的 H5 编译；H5 编译成功不代表飞书客户端登录或游戏运行已通过。

## 发布前需要完成

1. 当前环境安装并配置官方 `opdev` CLI。制作时本机未找到可执行的 `opdev`，未使用其他应用账号代替。
2. 使用指定账号「陈正康」登录，执行 `opdev whoami` 核对身份与企业。此前 Lark CLI 授权不等于 opdev 登录。
3. 核实 Chat Krox（`cli_a90aeddefd399cd5`）已启用小程序能力，且该账号具备上传与发布权限。
4. 在应用安全设置配置 **web-view 可信域名**：`test-dg4aji2qdcdb.feishuapp.com`。跳转涉及的其他域名须按实际访问链路核实；本轮不猜测或自动加入额外域名。
5. 确认妙搭登录能在 web-view 中完成。官方文档说明该组件不支持普通网页应用 JSSDK，现有页面的登录与客户端桥接兼容性必须实测。
6. 通过当前 IDE 的 CLI 操作完成移动端预览、游戏验收，再上传并发布应用版本。

以下是官方 CLI 操作顺序，**本轮未执行**：

```bash
opdev login
opdev whoami
opdev preview ./package --platform=mobile
opdev upload ./package --platform=mobile --version=1.0.0 --description="拾瓷工坊完整网页入口"
```

若后台已有 1.0.0 或更高版本，先读取现有版本，再把 `workshop.config.json` 改为更高的合法版本并重新生成。上传代码不等于应用版本正式发布。

## 客户端验收

在 390×844 附近的竖屏设备检查首页、市场、修复完整工序、旋转拖拽、拍卖、换主题、藏品册和好友册；确认文字不被系统栏遮挡、两种藏品入口呈现一致。检查用户手势后音效、后台返回、同件瓷器道具扣减、重播幂等和同容器重入存档。

入口加载成功事件只代表网页加载，不判定游戏加载成功，也不会把登录页面当作游戏验收通过。

## 参考

- web-view 官方全文：https://open.feishu.cn/document/uYjL24iN/ukzNukzNukzN
- 飞书页面配置：https://open.feishu.cn/document/client-docs/gadget/introduction/global-settings?lang=zh-CN
- opdev CLI：https://open.feishu.cn/document/tools-and-resources/development-tools/ide-with-commands?lang=zh-CN
