# PiLine DSH Plugin · Implementation Report v0.8

日期：2026-12-06 · 状态：**可安装第一版，待 Geeson 确认后再进入 Gemini 代码审查**

## 1. 已交付

- **可安装 bundle**：`@local/piline`，Host + Client，`engines.dsh ^0.2.3-alpha.2`；已通过 `plugin_manager` 安装，`application: applied`。
- **入口**：DSH 侧栏 `PiLine` 图标 → 主面板 `main#piline`；`sidebar.panellist` 与 `main` 两个 slot 已核实 active。
- **数据隔离**：workspace `<ws>/.dsh/dsh-piline/piline.db`；profile `$DSH_PROFILE_DIR/dsh-piline/global.db`；双 schema、升级、备份轮转（保留 5 份）、单实例锁、`.gitignore *`。
- **Host 能力**：同源 JSON 路由 `state / action / export / import`；任务创建/启动/完成/终止/返工；工作流创建/保存草稿/发布；Agent 头像 seed；自包含工作流导出/导入。
- **面板**：
  - 任务页：工作流 → Task → Node 三级；Focus 独立 Node 筛选；全部展开/全部折叠为批量操作；标题看详情；友好时间 + hover 绝对时间；无版本徽标；工作流视图跳转。
  - 工作流页：列表、竖向节点预览、新建/发布、草稿编辑（名称/描述/节点/连线/Agent 池表单）、导出/导入。
  - Agent 页：抽象 L1/L2/真人卡片、Skills、头像 seed 更换。
- **首次运行**：自动建库并写入一个示例任务 T01；之后新任务从 `workspace_meta.next_task_seq` 排序。
- **视觉规范**：`docs/visual-spec.md` v0.1，全部界面色值走 `--dsw-*` DSH alias token。

## 2. 验证证据

| 项 | 结果 |
|---|---|
| `node --test dsh-plugin/tests/*.test.mjs` | **24 pass / 0 fail** |
| `node dsh-plugin/db/verify.mjs` | **ALL PASS** |
| `plugin_manager install_bundle` | `application: applied`，bundle `@local/piline@0.8.0` |
| Client slot | `main#piline` active；`sidebar.panellist#piline` active |
| Host service | 示例任务 T01 完成到 End；新任务 T02 创建/启动/终止；导出→导入 `dev-2` 草稿；草稿保存→发布→建任务均通过 |

**未完成的验证**：当前无已登录的 DSH 页面控制权，headless 浏览器停在 DSH 登录门；因此**没有实际点开面板做视觉/控制台验收**。安装、slot 注册、Host 服务与 22 条自动化测试已验证，但“用户实际看到的页面”仍需 Geeson 在已登录的 DSH 里确认。

## 3. 明确未达到最初目标的部分

1. **工作流编辑器是表单版**：支持节点/连线/Agent 分配/保存草稿，但**没有 React Flow + Dagre 的画布拖拽**；这是与 v0.7 原型最大的视觉/交互差距。
2. **Agent 实例未接 DSH 运行时**：Agent 页是角色定义；L1/L2 实例、session、send_message、L1-X 还没有真正创建/绑定。
3. **reconcile 已补基础版**：启动时重算 ready 节点、End 自动完成；rework 重置仍只做节点状态复位，没有完整迭代/权限链。
4. **Agent 实例未接 DSH 运行时**：Agent 页是角色定义；L1/L2 实例、session、send_message、L1-X 还没有真正创建/绑定。
5. **工作区选择**：当前绑定 DSH registry 的第一个 workspace；没有从“当前 workspace”精确取值，也没有多工作区切换。
6. **示例数据**：首次运行写入 T01 示例，正式使用前需清理或提供“移除示例”入口。

## 4. 下一步（待 Geeson 确认）

1. Geeson 在 DSH 侧栏点 **PiLine**，确认：入口、任务表、Focus、详情、工作流页、Agent 页。
2. 确认后，我再把代码交给 Gemini subagent 做独立交叉审查；审查范围包括 Host 路径/事务/锁、导出导入、Client 组件与安全边界。
3. 根据确认结果决定：先补画布编辑器，还是先补 Agent 实例运行时。

## 5. 关键提交

- `1b63556f` 双库拆分
- `a83f7f3d` 任务页交互 + Host 路径
- `a00df59d` DB runtime 基础
- `29f5e8aa` 生命周期/锁/备份轮转测试
- `d04af88a` 可安装 bundle + Host API + 三页
- `7edfc0cd` 服务集成测试/UI 状态映射
- `07adbb44` 草稿编辑器 + graph.save
