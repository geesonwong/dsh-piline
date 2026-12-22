# 任务（页面卡）

- 页面标识：`tasks`
- 路由：工作区面板 `tab=tasks`
- 入口文件：`src/client/features/tasks/TasksView.tsx`
- 最后更新：2026-12-22

## 定位

为任务负责人与协作者解决「哪些任务在跑、卡在哪个环节、轮到我做什么」。

## 准入与出入

- 谁能进：DSH 宿主内可见；依赖当前会话所属工作区。
- 从哪来：宿主侧栏的 PiLine 面板；`/piline-tasks` 命令的提示。
- 离开去：任务详情抽屉（看环节、文件、Task Note）；工作流页（点任务所属工作流）；环节卡片上的 Agent 头像或名字直达对应会话。
- 不包含：人工裁决的提交入口（在 06 待决策）。

## 长期不变量

- 耗时口径：一个环节的耗时＝从开始到结束总共消耗的时间；未完成算到现在，没开工不显示。（v0.5 调整轮 4 拍板 D7、调整轮 9）
- 耗时用复合单位显示。（`docs/specs/DESIGN.md` §7）
- 同一时间只展开一个任务；任务列表底部预留固定空白，保证最后一行展开后显示完整。（v0.5 调整 4.2a、调整轮 25 第 3 条）
- 查询类刷新不触发整页重载。（`AGENTS.md` §5-R2）
- 任务列表默认按工作流分组、分组模式与筛选按工作区记住：缺省按工作流正序；分组模式、组间方向与状态／版本／模块／优先级四项筛选按工作区记住（偏好键 `piline.wt.<工作区 id>`），不影响其他工作区。从没切换过的用户打开任务页，看到的样子与引入筛选分组前一致。（T020，2026-12-22 Geeson 定稿）
- 筛选先于分组：四项筛选与搜索词在所有分组模式下生效。（T020）
- 筛选或搜索生效时组一律展开，命中筛选的任务不因组折叠而隐藏；仅当「状态、版本、模块、优先级任一有选中值，或搜索词非空」时生效，全部清空后回到用户原有折叠偏好。（T020 施工期实现；连带改变既有状态筛选与搜索下的表现，**待 Geeson 确认**，否决即撤）
- 分组为「无」时不显示组标题、任务平铺；倒序只反转组的先后，「未填写」组恒排最后；看板视图不显示「分组」按钮，也不受分组模式影响。（T020）
- 测试锚点（验收契约 `.piline/tasks/261222-T020/验收/T020.md` §0.3）：`tasks-filter-{cycle,module,priority}` 及 `-menu`、`tasks-filter-option`、`tasks-group-button`、`tasks-group-menu`、`tasks-group-sort`、`tasks-group-option`、`tasks-group-head`、`tasks-task-row`、`tasks-empty-clear`、`tasks-view-board`、`tasks-view-list`。（T020）

## 跨页关系

- Markdown 区域（任务描述、Task Note 等）里的网址与文件链接点击直接打开：网址用系统浏览器；文件在工作区内走宿主编辑器，否则用系统默认程序。可执行或会再打开任意地址的类型（`command`、`tool`、`inetloc`、`url`、`webloc`、`fileloc`、`terminal`、`workflow`、`action`、`jar`、`pkg`、`mpkg`、`scpt`，不分大小写）不走系统默认程序，改为提示「不支持打开此类文件」。（T020 C-30，2026-12-22 Geeson 确认）

- 待决策（06）挂在本页顶部与底部。
- 环节卡片承载打开会话的能力，Agent 树已取消。（v0.5 调整轮 2）

## 相关代码与测试

- `tests/client/task-list-page.test.mjs`、`tests/unit/task-filter.test.mjs`、`tests/unit/task-groups.test.mjs`、`tests/unit/pipeline-layout.test.mjs`、`tests/unit/node-track.test.mjs`、`tests/unit/runner-clips-assets.test.mjs`
- 门禁：`npm run gate`
