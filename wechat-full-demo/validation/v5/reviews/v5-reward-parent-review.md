# V5 奖励预览独立复核

父流程复核生产修改，未参与子代理编写的奖励 renderer 修复。

## 规格复核：PASS

核对冻结 `collection-demo/src/main.mjs` 的 `cabinetPreview`、`openReward` 和 `styles.css`：
SVG viewport 为 `(64,271,262,245)`，容器为 `(45,252,300,283)`。部署 manifest
显式记录 viewport，空 `images` 不再解引用首元素；原 IMG 槽位仍优先。
六主题采用冻结定义中的各自 note，四套系封面采用冻结源通用用途说明。
动态换行、段落删除与返回按钮坐标共同使用测量偏移；滚动裁剪与命中区域一致。

子代理交接指出 35 个缺失字形。父流程新增实际部署字体覆盖测试，RED 日志确认缺字；
生成器纳入六主题 note，保留既有字形顺序，四字体均扩展为 938 字形。
WebP 转换逐像素验证 alpha 与原生成 PNG 相同，字形透明度无损。
审计也纳入主题说明，避免此前只检查顶层脚本导致遗漏。

## 质量复核：PASS

父流程检查新增 import、图片异步加载、非主题文案、动态行高、滚动 clamp、绘制与返回命中区。
复核没有发现本次范围内可证实的额外缺陷。未修改其余页面布局。
节点语法检查及限定文件 `git diff --check` 退出 0。

全量测试运行：

`node --test /tmp/shici-full-work/tests/*.test.mjs wechat-full-demo/open-data-domain/friends.test.mjs wechat-full-demo/reference/repair-module/src/clean-surface.test.mjs`

400 tests / 400 pass / 0 fail / 0 skipped，退出 0，全文见 `unit-v5-release.log`。
包含实际 renderer、字体、图片还原、冻结 DOM 几何与新增字形覆盖测试。
本报告不将测试夹具视为真实解锁，也不将单元结果视为微信好友成功接通。
实际触摸补测、微信启动和最终包体证据由 release 汇总文件单独记录。
