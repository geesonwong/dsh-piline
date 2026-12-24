# dsh-piline

PiLine 是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的一个插件：把一件事拆成带负责人和验收节点的**工作流**，由 Agent 分环节推进，人只在需要拍板的节点出现。数据全部保存在本机，不连接任何远程服务。

![PiLine 任务面板](https://raw.githubusercontent.com/geesonwong/dsh-piline/main/docs/screenshots/tasks.png)

## 它解决什么

让多个 Agent 按一条定好的流程接力做事，而不是在一个长对话里靠自己记住做到哪了：

- **任务**是协作单元。每个任务钉住一份工作流版本，改模板不影响已经在跑的任务。
- **环节**（节点）有明确的负责人、提示词，可以挂上要加载的 Skill。上游完成，下游自动就绪。
- **人工节点**把控制权交回给人：通过、打回或终止都由人点。
- **打回边**带次数上限。超限时任务阻塞并通知人，不会无限返工。

## 安装

要求：DSH `>=0.2.2-rc.5`（已验证：`0.2.3-alpha.2`、`0.3.0-alpha.1`、`0.3.0-rc.4`），带图形界面的 Desktop 或 Web 形态。

从 npm 安装：

```sh
dsh plugin add dsh-piline
```

也可以在 DSH 里打开 **插件 → 添加插件**，选择本目录；或先打包再安装：

```sh
pnpm pack
dsh plugin add ./dsh-piline-<版本>.tgz
```

安装后左侧边栏会出现 **PiLine** 入口（全局共享模板库），右侧边栏的插件列表里会出现 **PiLine** 面板（当前工作区）。两者都没有出现时，重载一次页面。

## 开箱自带

首次打开时，插件会向**全局库**导入一条已发布的入门模板「入门示例：把一件事做完」：

```text
开始 → 理清需求（助手）→ 动手实现（助手）→ 人工验收（你）→ 完成
                     ↑            │
                     └── 不通过 ───┘
```

在左侧全局 **PiLine** 面板点「复制到工作区」即可将其复制到当前工作区，修改并发布后就能发起任务。它只够你看懂一次任务是怎么走的，真正用的时候照它改出你自己的工作流。另自带通用 Agent「PiLine 助手」和一个真人 **Boss**——所有需要人拍板的节点都指向真人，在工作区里把 Boss 改成你自己的名字即可。

## 用法

- 在对话里输入 `/piline-run <工作流名> <一句话需求>` 发起任务；`/piline-tasks` 查看运行中与待决策任务；`/piline-workflows` 列出可用工作流；`/piline-pause`、`/piline-resume`、`/piline-stop`（60 秒内二次确认）用于暂停、恢复或终止任务。
- 或在右侧 **PiLine** 面板里从当前工作区已发布的工作流新建任务。
- 轮到人的节点与待答提问会同时出现在对话和面板收件箱里，点通过、打回或终止。

![待决策抽屉](https://raw.githubusercontent.com/geesonwong/dsh-piline/main/docs/screenshots/decision.png)

## 搭第一条自己的工作流

1. 在左侧全局 **PiLine** 面板找到入门示例，点「复制到工作区」生成本工作区的可编辑草稿（或在右侧面板直接新建工作流）。已发布的版本不可变，后续修改会开启新草稿。
2. 按你的流程改节点：每个节点写清三件事——**谁做**（具体 Agent、任务负责人，还是真人）、**做什么**（提示词）、**靠什么做**（要加载的 Skill，可留空）。节点名字就是环节名。
3. 连线。实线是流程边，上游完成后自动往下走；虚线是打回边，要写明触发条件与最大返工次数。
4. 人工节点只有确认这一个动作，不要给它连多条流程边。
5. 保存草稿，校验通过后发布。之后在本工作区新建的任务就会走这条工作流。

提示词写得好不好，决定环节做得好不好。两个经验：写「出口条件」而不是写过程（「需求说明落盘并列出待确认项」比「认真分析需求」有用）；每个节点只管一个环节的事。

Agent 在 **PiLine** 面板的 Agent 页维护：显示名、角色、提示词、模型、头像，以及要加载或归属的 Skill。插件自带 4 个协议 Skill（`piline`、`piline-l1`、`piline-node`、`piline-lifecycle`），讲的是怎么在流程里交接；业务怎么做，由你自己写进项目提示词、节点提示词或你自己的 Skill。

## 全局与工作区

- 左侧边栏 **PiLine** 管理全局共享的模板（工作流与 Agent），所有工作区可见，但**模板不能直接用来建任务或指派**。
- 右侧边栏 **PiLine** 管理当前工作区的任务、工作流、Agent、Skill 与设置。将全局模板「复制到工作区」后，插件会一并复制关联 Agent、写入模板血缘记录，并把归属 Skill 落盘到 `<项目根>/.agents/skills/`。
- 工作流是自包含的 `piline.workflow` JSON，可以导出后分享给别人导入；工作区配置也会同步镜像到 `.piline/config/` 便于随 Git 版本管理。

## 数据在哪

| 位置 | 内容 |
|---|---|
| `<DSH profile>/.piline/db/global.db` | 全局 SQLite v25 库（13 表）：全局工作流模板、全局 Agent、规范化 Skill 包 |
| `<工作区>/.piline/db/piline.db` | 工作区 SQLite v33 库（22 表）：工作区设计、任务运行图、正交交互与控制面 |
| `<工作区>/.piline/config/` | Git 可追踪的工作区 Agent / 工作流 JSON 配置镜像 |
| `<工作区>/.piline/tasks/` | 任务协作临时目录（按 `<YYMMDD>-T<三位编号>` 组织，自动加入 `.gitignore`） |

数据库都是本机 SQLite 文件，随 DSH profile 和工作区目录走。卸载插件不会删除它们。

## 配置

- **Agent 预设（DSH preset）**：PiLine 为任务新建的负责人会话与执行者会话默认沿用宿主的 Agent 预设，插件不内置任何具体预设。需要统一指定时，二选一：全局库 `global_settings` 表写键 `agent_preset`（值＝预设 id，优先），或在 DSH 子进程环境里设置 `PILINE_AGENT_PRESET`。两者都为空即不指定。
- **Task Note 键名**：键名由各工作流的环节提示词自己约定，插件不作规定（中英文等任意文字均可，1–64 个字符，不含空白与控制字符）。界面只按「键 → 值」原样展示，不会按某个键名改变行为。

## 边界

- 插件只提供编排与面板，不自带模型。Agent 的模型留空时跟随会话默认。
- 发布工作流与启动任务前会向宿主核验所需 Skill 是否存在；运行时若仍有缺失，协议要求执行者按节点提示词完成并在证据里写明缺了哪个 Skill。
- 人工节点只能由人在界面或对话里确认，Agent 不能代点。

## 架构与开发

完整分层架构、双库 v33 / v25 数据模型、Client 组件体系与「改什么去哪里」二次开发速查表见 **[docs/engineering/architecture.md](docs/engineering/architecture.md)**。

每次合入前必须通过**开发门禁**全量检查（提交时钩子自动跑秒级门禁，含 `lib-fresh` 产物新鲜度；构建、全量测试与双库校验在合入前跑；依赖 Node.js 22.5+ 内置 `node:sqlite`）：

```sh
npm run gate   # 类型检查 → 构建 → 全量测试 → 双库不变量，按序执行，失败即停
```

门禁登记在 `gates/gates.yaml`；定向跑法、提交钩子与读数口径见 [docs/engineering/gates.md](docs/engineering/gates.md)。

更多规格与协议文档：

- 架构正典与二次开发指南：[docs/engineering/architecture.md](docs/engineering/architecture.md)
- 归属 Skill、模板复制与四来源统计：[docs/product/detail.md](docs/product/detail.md)
- 自动化控制面与派发协议：[docs/engineering/automation-protocol.md](docs/engineering/automation-protocol.md)
- 运行时协作协议（RP v1）：[docs/engineering/runtime-protocol-v1.md](docs/engineering/runtime-protocol-v1.md)

## 许可

[MIT](LICENSE)
