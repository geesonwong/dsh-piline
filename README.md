# PiLine DSH Plugin

## v0.9 可用骨架

PiLine 是 DSH 里的一套「任务 + 工作流 + Agent」本地插件。数据都在本机，不连远程服务。

### 安装

- 包目录：`dsh-plugin/`（`@local/piline`），包含 Host 与 Client。
- DSH 里从 **插件 → 添加插件 → 本地目录** 选择这个文件夹；或在 DSH 里用 `plugin_manager install_bundle` 指向这个目录的绝对路径。
- 要求：DSH `^0.2.3-alpha.2`。
- 安装后如果入口没有出现，重新打开 PiLine 或重载 DSH 页面。

### 三个入口

- **左侧边栏 PiLine**：全局管理。查看全局共享的工作流与 Agent 概览、实例信息和工作区列表（只读；全局定义的编辑入口待接入）。
- **对话顶部 PiLine 标签**：工作区视图，和「对话 / 轨迹 / 编队」并列；显示当前对话所属工作区的任务、工作流和 Agent。
- **对话右侧 Sidebar 的 PiLine**：同一个工作区视图的紧凑版；由对话顶部 PiLine 按钮打开。

### 全局共享与工作区定义

- 全局工作流 / Agent 存在 DSH profile 的 `global.db`，所有工作区都能看到。
- 工作区自己的工作流 / Agent 存在 `<workspace>/.dsh/dsh-piline/piline.db`，只属于这个工作区。
- 工作区里对全局定义是**只读**的；想改就复制到工作区，再编辑。
- 工作区可以直接用全局工作流建任务。建任务时会把全局版本复制成本地快照并钉住；全局以后改版，不会改动已经创建的任务。
- 工作区的工作流也可以引用全局 Agent；任务运行时会使用工作区里的本地副本，避免跨库引用。

### 当前能做什么

- 任务：新建、开始、完成、终止（二次确认）、任务详情抽屉、Focus 聚焦、展开/折叠。
- 工作流：新建、草稿编辑、保存、发布、发布版开新草稿；工作区复制全局工作流；JSON 导出/导入。
- Agent：换头像、工作区复制全局 Agent（新建/改名/角色/tier/模型/提示词/Skills 的编辑能力在服务层已具备，UI 入口待接入）。
- 任务从工作区工作流或全局共享工作流创建。

### 数据位置

- 全局库：`$DSH_PROFILE_DIR/dsh-piline/global.db`（profile 级，含全局共享定义和设置）
- 工作区库：`<workspace>/.dsh/dsh-piline/piline.db`（每个工作区一个，互不共享任务数据）
- 备份：工作区库同目录 `backup/`，最多保留 5 份。

### UI 基线

- 交互原型：`design/interaction-prototype.html`
- 插件页面：React 组件直接注册在 DSH 宿主页面的 slot 里（`main#piline`、`sidebar.panellist`、`conversation.view`、`conversation.session.header.utilities`、`sidebar.right.pane.tab` / `title`），无 iframe；主题令牌 `--dsw-alias-*` 随宿主深浅色即时生效。
- 视觉规范草稿：`docs/visual-spec.md`

当前阶段是「先可用、再美化」。真实 DSH Agent 运行时（L1/L2 实际收消息、`send_message`、会话绑定）还没接，Agent 实例目前是本地记录。

### 实时更新

Host → Client 真推送：`GET /api/piline/events`（SSE，`ctx.webServer` exact 路由，auth required）。Host 在每次写事务提交后递增 revision 并向所有已连接页面广播；客户端 EventSource 收到未应用过的 revision 后对每个视图拉一次最新 state。任何写入方（本页 UI、同浏览器其它页签、未来的 Agent 工具、外部 HTTP action）触发提交后，打开中的页面都会自动更新；断线由 EventSource 内置重连恢复，空闲期 15s heartbeat 防中间层断流。写动作的 HTTP 响应携带提交后 revision，写发起页据此跳过自己那条 SSE 回声；BroadcastChannel 保留为同浏览器页签的加速路径。无轮询、无 WebSocket。

### 验证

```bash
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test dsh-plugin/tests/*.test.mjs
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" dsh-plugin/db/verify.mjs
```

当前结果：`53 tests pass / 0 fail`；`db/verify.mjs` ALL PASS。

Gemini 独立审查（3 P0 + 9 P1 + 5 P2）与修复记录：[docs/code-review-gemini-v0.9.md](docs/code-review-gemini-v0.9.md)。

双向通信与 Agent 工作流控制协议：[docs/automation-protocol.md](docs/automation-protocol.md)。
