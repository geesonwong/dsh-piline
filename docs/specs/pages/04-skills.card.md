# Skill（页面卡）

- 页面标识：`skills`
- 路由：工作区面板 `tab=skills`；全局面板 `tab=skills`
- 入口文件：`src/client/features/skills/SkillsPage.tsx`
- 最后更新：2026-12-22

## 定位

为流程搭建者解决「有哪些 Skill、各自从哪来、被谁引用」。

## 准入与出入

- 谁能进：DSH 宿主内可见；按面板所属作用域（工作区／全局）展示。
- 从哪来：面板页签。
- 离开去：工作流页（在环节上引用 Skill）。
- 不包含：Skill 包的编辑与安装（由工作流的归属 Skill 机制处理）。

## 长期不变量

- 界面统一写 `Skill`／`Skills`，不写中文「技能」。（`AGENTS.md` §5-R9）
- 工作流发布与任务启动前校验所引用的 Skill 是否存在，缺失即拒绝并点名。（`tests/integration/global-template-start-checks.test.mjs`）
- 归属 Skill 随工作流复制与统计口径见 `docs/product/detail.md`。

## 跨页关系

- 为工作流页提供可用 Skill 清单。

## 相关代码与测试

- `tests/unit/skills-page-logic.test.mjs`
- 门禁：`npm run gate`
- 待证：页面各分区的长期约束读代码读不出，本卡未写；下次改本页时补。
