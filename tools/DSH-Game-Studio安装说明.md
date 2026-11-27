# DSH Game Studio 安装与验证

日期：2026-11-26  
版本：0.1.0-rc.6  
来源：https://github.com/ZSeven-W/dsh-game-studio  
文章：https://x.com/FiniYang/status/2123725927414972793

## 当前结果

运行文件、依赖和配套技能已安装，标准 MCP 协议验活通过。2026-11-26 已按用户要求将配置导入工作区 `.trae/mcp.json`，并使用同一配置的标准 MCP 调用创建、构建修复 Demo。工作区配置导入与当前既有会话的工具列表热更新是不同状态；无需等待热更新即可通过已验证的协议入口继续工作。

| 项目 | 结果 |
| --- | --- |
| 插件源码与构建 | 已完成，位于 `/Users/bytedance/.local/share/dsh-game-studio`。 |
| Node.js | 复用本机 v26.8.2，配置使用绝对路径。 |
| npm | 独立安装 v11.6.0，位于插件工具目录，不修改系统 Node 环境。 |
| 依赖 | 已安装，运行构建后 `npm run doctor` 成功。 |
| MCP 协议 | 实际初始化并取得全部 15 个工具。 |
| 本地网页及微信包导出 | 仓库 MCP 集成测试通过。 |
| 自动试玩 | 实际调用 `game_studio_playtest`，微信模拟模式、390×844 触控环境，模板一局完成，无脚本报错。 |
| 试玩帧率 | 此次模板测试最低 56、平均 59 FPS，不是最终游戏性能结论。 |
| 配套技能 | 已安装到 `/Users/bytedance/.trae-cn/skills/game-studio/SKILL.md`，文件哈希与源文件一致。 |
| TRAE 配置导入 | 已写入 `/Users/bytedance/game/.trae/mcp.json`，与已验活配置一致。 |
| 微信开发者工具 | 未安装，实际微信预览与上传前需要补齐。 |
| 插件生图后端 | 尚无 OpenAI Key 或 Codex CLI，插件自带生图当前不可用。 |

本表中的安装试玩使用的是验证模板，临时项目已清理。修复 Demo 的实现与验收另见 `repair-demo/`。

## 接入当前 TRAE

1. 打开 TRAE 设置，进入 **MCP**。
2. 选择 **添加 → 手动添加**（不同版本可能显示为自定义配置）。
3. 复制同目录 `dsh-game-studio.mcp.json` 的完整内容，确认添加。
4. 确认服务器显示连接成功并列出 15 个工具，在使用的智能体中启用该服务器。

配置文件使用本机已验证的 Node 与插件绝对路径，避免图形界面 PATH 与终端不同导致启动失败。TRAE 的接入方式依据官方 MCP 教程；此插件的现成宿主安装脚本没有直接支持 TRAE，因此未执行会修改其他宿主的 `setup:all`。

配置：[dsh-game-studio.mcp.json](./dsh-game-studio.mcp.json)。

## 已验证的工具

`game_studio_create`、`game_studio_build`、`game_studio_playtest`、`game_studio_generate_asset`、`game_studio_apply_asset`、`game_studio_revert_asset`、`game_studio_list`、`game_studio_export_wall`、`game_studio_export`、`game_studio_export_wechat`、`game_studio_upload_wechat`、`game_studio_versions`、`game_studio_restore_version`、`game_studio_share`、`game_studio_publish`。

列出工具代表服务器暴露了对应能力，不代表需要账号、密钥或额外程序的生图、上传和发布功能已完成端到端验证。

## 用于本项目的边界

- Demo 依据已确认的 PRD 流程制作：获取、清洗、拼接、填缝、抛光、底价拍卖、再次购买。
- 工坊提供创建、构建、试玩与微信导出辅助，修复操作和拍卖逻辑仍需定制。
- 工坊主要维护 `game.js` 与 `game.json`。采用这一工具链时，应先确定与既有 TypeScript／Phaser 偏好的衔接方式，不能宣称已获得 Phaser 原生适配。
- 每次工具调用明确传入 `workspaceDir: "/Users/bytedance/game"`，防止项目误写到插件安装目录。
- 文章中的右侧实时工作台为 DeepSeek Harness 专属界面，标准 MCP 接入不包含该侧栏。
- 微信模拟试玩和静态检查辅助发现问题，不能替代微信开发者工具、手机真机测试及平台审核。
- 文章中的流量主门槛、资质和审核经验不作为本项目已确认基线；上线前以平台后台与官方规则核实。

安装验证原始记录保留在工作区外：`/Users/bytedance/.local/share/dsh-game-studio-tooling/verification.json`。
