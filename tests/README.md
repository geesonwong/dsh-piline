# tests · 测试目录约定

跑法：测试由门禁 `tests` 执行（`npm run gate` 会按序先 build 再跑全量；测试导入的是 `lib/` 产物，不是 `src/`）；定向与全量的手动跑法见 `docs/engineering/gates.md`。

| 目录 | 装什么 | 判据 |
|---|---|---|
| `unit/` | 纯函数与规则：diff、时间格式、画布布局、工作流坐标、Skill 纯逻辑 | 不碰 SQLite、不读磁盘、不启服务 |
| `protocol/` | 运行时协议验收（`rp-r1`…`rp-r8`、`rp-n1`） | 真实 `PilineService` ＋ 假 DSH 传输层，逐条对应 `docs/engineering/runtime-protocol-v1.md` |
| `integration/` | Host 服务、双库迁移、路由、工具、任务引擎、模板复制、重构护栏 | 真实 SQLite 临时库，只走公开入口 |
| `client/` | 前端源码结构、构建产物、i18n 字典、排版令牌、页面交互守卫 | 读 `src/client` / `lib/client.js` / 字典，或跑产物沙箱 |
| `fixtures/` | 共享夹具（不是测试，不被 `--test` 匹配） | 只被上面四类 import |

## 约定

- 文件名 `<主题>.test.mjs`。**不用任务号、轮次号、批次号命名**（旧 `wt-round16`、`drawer-b1`、`ws-settings-p3b` 已按主题改名）。
- 断言行为与契约。实现写法只在「该写法本身就是契约」时才断言——例如「全包只 1 次 `require('react')`」「禁裸读 `ctx.root`」「`.pl-overlay-host` 只放行 `.pl-ov-scope`」。
- 一个文件只覆盖一个主题；跨主题共用的准备代码放 `fixtures/`，不要复制。
- 新增或修改守卫必须做反向探针：故意注入违规 → 确认抓红 → 还原后复绿，再提交。
- 删除测试只在「同一行为已被更强的用例覆盖」时做，删前在提交说明写明被谁替代。
