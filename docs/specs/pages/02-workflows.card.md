# 工作流（页面卡）

- 页面标识：`workflows`
- 路由：工作区面板 `tab=workflows`；全局面板 `tab=workflows`
- 入口文件：`src/client/features/workflows/WorkflowWorkspace.tsx`
- 最后更新：2026-12-22

## 定位

为流程搭建者解决「画流程、配环节与会话、发布成可启动的版本」。

## 准入与出入

- 谁能进：DSH 宿主内可见。全局面板操作共享模板；工作区面板操作本工作区的实例。
- 从哪来：面板页签；任务页点击任务所属工作流。
- 离开去：发布后经 `/piline-run` 或任务页「新建任务」启动。
- 不包含：任务的运行与裁决。

## 长期不变量

- 节点绑定的是**会话**，不是 Agent；保存必须带会话配置。（`AGENTS.md` §5-R14）
- 模型属于会话；Agent 与节点上没有模型字段。（`AGENTS.md` §5-R15）
- 全局模板只读，实例化到工作区后才可编辑。（`docs/engineering/architecture.md` §1.2）
- 发布后的版本行、节点、边与指派不可变。（`docs/engineering/architecture.md` §3）
- 校验规则双端同源。（`AGENTS.md` §3「改工作流校验」）

## 跨页关系

- 提供发布版本给任务页与 `/piline-run`；引用 Agent 与 Skill 页的定义。

## 相关代码与测试

- `tests/client/workflow-agent-pages.test.mjs`、`tests/integration/global-template-copy.test.mjs`、`tests/integration/node-order.test.mjs`
- 门禁：`npm run gate`
