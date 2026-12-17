# PiLine

把一件事拆成带负责人和验收节点的工作流，由 Agent 分环节推进，人只在需要拍板的节点出现。数据全部保存在本机。

## 入口

- 左侧边栏 **PiLine**：管理全局共享的工作流和 Agent，所有工作区可用。
- 右侧边栏 **PiLine**：当前工作区的任务、工作流和 Agent。
- 对话里可用 `/piline-run`、`/piline-tasks`、`/piline-workflows`。

## 开箱自带

首次打开时导入一条已发布的入门示例「把一件事做完」：理清需求 → 动手实现 → 人工验收，不通过可以打回。它只够看懂一次任务怎么走；照它改出你自己的工作流即可。附带一个通用 Agent「PiLine 助手」和真人 **Boss**，把 Boss 改成你自己的名字。

## 一次任务是怎么走的

1. 从一条已发布的工作流创建任务，任务钉住当时的版本。
2. 每个环节由指定负责人执行：Agent 节点自动就绪，人工节点等人点通过、打回或终止。
3. 上游完成，下游自动就绪；打回按画好的打回边走，每条边有次数上限，超限时任务阻塞并通知人。

## 数据

全局库在 `<DSH profile>/.piline/db/global.db`，工作区库在 `<工作区>/.piline/db/piline.db`，都是本机 SQLite 文件。卸载插件不会删除它们。

下文「项目根」一律指当前工作区路径（显式绑定，不按 `.git` 探测）。

## 边界

- 插件不自带模型；Agent 的模型留空时跟随会话默认。
- 节点上挂的 Skill 加载不到时，按节点提示词做并在证据里写明，不会静默跳过。
- 人工节点只能由人确认，Agent 不能代点。

## 归属 Skill 与模板复制

### 数据形状

Agent（`agents` / `global_agents`）与工作流节点（`graph_nodes` / `global_graph_nodes`）各有一列 `owned_skills_json`（v17 新增，默认 `'[]'`）：

```json
[{ "name": "my-skill", "files": { "SKILL.md": "---\nname: my-skill\ndescription: …\n---\n…", "references/x.md": "…" } }]
```

- `files` 必须含 `SKILL.md`；其余键是相对路径（用 `/` 分隔）。
- **Skill 名以 `SKILL.md` 文件头的 `name` 为准，目录名不参与**；写入磁盘时目录名也用文件头声明的 name。
- 模板（全局库）里存全文；复制到工作区后只记名字 `[{ "name": "my-skill" }]`，内容以 `<项目根>/.agents/skills/<name>/` 为准。

### 校验规则

保存 Agent / 工作流草稿、`piline_workflow_validate`、`piline_workflow_publish` 都走同一套校验（`src/host/owned-skills.ts`）：

1. 文件头 `name` 必须是 `^[a-z0-9]+(-[a-z0-9]+)*$`；文件头还必须有非空 `description`。
2. `files` 必须有 `SKILL.md`，文件键不得含 `..`、不得以 `/` 开头、不得含反斜杠或空字节、不得是目录。
3. 同一个主人内 Skill 名不重复。
4. Skill 名不得与宿主已有 Skill 同名。经工具与异步路径（Agent/工作流保存、发布、复制到工作区、启动前校验）优先用 `ctx.skills.list({ cwd })` 里 `source` 为 `user-agents` / `user-dsh` / `bundled` / `runtime` 的条目比对；面板同步 action 等拿不到异步清单的路径退回扫 `~/.agents/skills`、`~/.dsh/skills`（跳过 `.system`）、`$DSH_BUNDLED_SKILL_DIR`，外加四个协议 Skill 名 `piline`、`piline-l1`、`piline-node`、`piline-lifecycle`。
5. 同一次复制里两个主人声明同名 Skill：内容相同可合并；内容不同直接报错并点名两个主人，不静默二选一。

### 两个新工具

- `piline_workflow_instantiate { graphId }`：取全局工作流模板的最新已发布版本，在当前工作区克隆成一条可编辑草稿；被节点指派的全局 Agent（含默认 L1）复制成工作区 Agent（名字、显示名、角色、头像、提示词、Skill 照搬，同名同类型复用）；节点的指派改指向副本；模板的归属 Skill 写到 `<项目根>/.agents/skills/<name>/`（项目根＝工作区路径本身，不探测 `.git`）。已存在同名目录跳过不覆盖。返回新 `graphId`/`versionId`、模板 Agent 与副本的对应、写入目录、跳过的 Skill、警告。
- `piline_agent_instantiate { agentId }`：只做单个 Agent 的复制与 Skill 落盘，返回同样的清单。

### 启动前与发布时的存在性校验

**发布时**（工作区 `graph.publish` 与全局模板发布同口径）：汇总该版本要用的 Skill 名——节点引用的、节点与默认负责人的归属 Skill、节点指派 Agent 与默认 L1 引用的 Skill——对照宿主 Skill 清单；缺了就拒绝发布并点名；**主人自带且内容已嵌入（`ownedSkills` 带 `files`）的 Skill 豁免清单核验**：本版本任一节点或参与 Agent（默认负责人、节点指派）嵌入全文的 Skill 名整体视为已存在——即使同一个名字同时出现在节点 `skills` 引用列表、负责人 `skills` 字段里也不核验；只记名字、内容在磁盘上的（工作区副本形态）照旧核验；**清单拿不到也拒绝发布**（不静默放行）。引用的 Skill 为空、或全是保留 Skill（插件协议 Skill＋系统 Skill 目录）时不查清单，发布保持同步。

**启动前**（`piline_run` 与面板「启动任务」两条入口共用同一处校验）：用 `ctx.skills.list({ cwd })` 核对本次任务要用的 Skill（节点引用的 ∪ 所指派 Agent 引用的 ∪ 任务负责人自己的）。缺失时任务不进入 `running`，错误里点名缺哪几个；**Skill 服务缺失或清单读取抛错时任务同样不能启动**（错误码 `skills/catalog-unavailable`，原始原因保留在消息里）。引用的 Skill 为空或全是保留 Skill 时不查清单。

### 配置 Skill 弹框（阶段 2）

Agent 编辑页与工作流节点属性的「配置 Skill」打开同一个弹框，分两栏：

- **引用底座 Skill**：来自宿主 Skill 清单里 `source` 为 `user-agents` / `user-dsh` / `bundled` 的 Skill；勾选结果写进原有的 `skills` 字段。不列运行时协议 Skill，也不列本项目的归属 Skill。
- **本主人的 Skill**：模板（全局）随主人保存 `ownedSkills` 全文；工作区把内容写到 `<项目根>/.agents/skills/<name>/` 目录，主人只记名字，并把名字并进 `skills`。支持上传整个 Skill 目录（`SKILL.md` 的文件头 `name` 为准）、逐文件编辑、删除。每条都标「引用」或「自己的」。

工作区的保存与删除由两个 L0 工具承担，面板走对应的主机 action（`skill.save` / `skill.delete`；读编辑内容走 `skill.get`，清单走 `skill.list`）：

- `piline_skill_save { name?, files }`：原子写（临时目录 + 整体改名），同名覆盖；写前跑与模板相同的校验（文件头 name、必须含 `SKILL.md`、路径不得穿越、不得与系统 Skill 或协议 Skill 同名）。
- `piline_skill_delete { name }`：删目录前检查本工作区所有 Agent（`ownedSkills` 与 `skills`）与未归档工作流各版本节点是否仍引用；有引用则拒绝并点名来源。

弹框里对「本主人的 Skill」另有两个动作：

- **取消归属**：只把 Skill 从当前主人的归属清单里摘掉（点「确定」保存主人后与其它改动同一批次生效），磁盘上的目录不动；之后该 Skill 在 WS 统计页里显示为无主。
- **删除**：删除时带上当前主人标识（`owner`）。引用者**只有当前主人自己**时允许删除，并在同一次删除里把主人身上的归属与 Skill 字段一并摘掉（`detachAgentOwnedSkill` / `detachNodeOwnedSkill`），确认文案为「确认删除（同时从本主人移除）」；还有别的引用者（或主人标识对不上）照旧拦下并点名来源。

客户端在上传与保存前用 `src/shared/owned-skills.ts` 的同一套纯函数做预校验（宿主与浏览器共用，不另抄规则）；复制模板时的 `writeOwnedSkills` 也改为原子写。

### 迁移

`db/global/017_owned_skills.sql` 与 `db/workspace/017_owned_skills.sql` 各加两列，`SCHEMA_VERSION` 升到 17；老库升级时既有行取默认 `'[]'`。

### Skill 统计页（四来源模型；只读）

「 Skill」页签在全局面板（SS）与工作区面板（WS）各有一页，均只读：不提供上传、编辑、删除。两页共用一个组件，布局为「左侧卡片网格 ＋ 右侧固定预览窗」：页签栏与工具条固定在页面顶部，只有左侧卡片一列随滚动，右侧预览窗始终停在原位、内容过长时在预览窗内部滚动；来源合并、筛选、搜索、排序、计数、引用剔除主人是 `src/shared/owned-skills.ts` 里的纯函数（`normalizeSkillSources` / `skillMatchesSource` / `filterSkillEntriesBySource` / `searchSkillEntries` / `sortSkillEntries` / `skillRefsExceptOwners` / `countSkillSources`），客户端只负责渲染。

**四种来源（只有这四种）**：

| 代号 | 名称 | 是什么 | SS 页 | WS 页 |
|---|---|---|---|---|
| A | 系统 Skills | `~/.agents/skills`、`~/.dsh/skills` 目录里的 Skill（宿主清单里来源为 `user-agents`、`user-dsh` 的；随包 Skill 同样算 A，不做特殊标注） | 列 | 列（与 SS 同一份，不按是否被引用过滤） |
| B | 工作区 Skills | `<项目根>/.agents/skills`、`<项目根>/.dsh/skills` 目录里的 Skill（项目根＝工作区路径，不探测 `.git`） | 不列 | 列 |
| C | Pi 节点 Skills | 归工作流节点所有的 Skill（节点的 `ownedSkills`） | 全局模板各节点的 | 本项目各工作流节点的（未归档工作流） |
| D | Pi Agent Skills | 归 Agent 所有的 Skill（Agent 的 `ownedSkills`） | 全局 Agent 的 | 本项目 Agent 的 |

四个 PiLine 协议 Skill（`piline`、`piline-l1`、`piline-node`、`piline-lifecycle`）照旧不列。

**多来源标签与合并规则**：

- 归属落在已有目录条目上：WS 页里归节点或 Agent 所有的 Skill，文件实体在 `<项目根>/.agents/skills/` 下，同名目录存在就把 C／D 标签加到那条 B 条目上（一个条目可同时是 B＋C、B＋D 或 B＋C＋D），不另起一条。
- 全局模板里的归属 Skill 内容嵌在定义里、不在磁盘上，SS 页作为独立的 C／D 条目列出（`skills.stats` 的 `globalOwned`）。
- 同名同时存在于 A 与 B（工作区会静默盖掉系统 Skill）：**两条都列**，各带「同名覆盖」提示——A 条目 `shadowed:'by-workspace'`（被工作区同名 Skill 覆盖），B 条目 `shadowed:'by-system'`（覆盖了系统同名 Skill）。
- 认领了但文件不在：WS 页里归节点或 Agent 所有、但 `.agents/skills/<名字>/` 与 `.dsh/skills/<名字>/` 都没有的，仍是 C／D 条目，标 `missing:true` 并给应有路径。这不是来源、不是筛选项，只是条目警示。

**数据路由**：`skills.stats` 有绑定会话走工作区路由（回 A ＋ B ＋ 本工作区 C/D ＋ 全局模板 C/D，SS 与 WS 两页各取所需）；宿主拒绝（如会话未挂工作区）时全局面板自动退回全局路由（只回 A ＋ 全局模板 C/D）并提示「仅显示全局引用」。工作区路由失败不退回。

**顶栏**：搜索框（按名字与简介）、来源筛选（分段按钮，单选：全部／A 系统 Skills／B 工作区 Skills 仅 WS 页／C Pi 节点 Skills／D Pi Agent Skills，每项带数量）、排序切换（按名字／按引用数多到少）、右侧「共 N 项」。页面任何地方不显示创建时间，也不提供按时间排序。

**清单与预览**（2026-12-11 Geeson 反馈改版定稿）：左侧正文面板标题固定「Skills」（不随来源筛选变化），页签名同为 Skills。左侧卡片网格每张卡显示 Skill 名（等宽字体、不截断）、来源标签（标题行右侧；缺失带「目录不在」、覆盖带「同名覆盖」角标）、**Description 固定两行省略**（没有简介写「无」，选中不改变高度）与底部一行**纯文本归属**（小字弱化、无背景无边框）：有主人写第一个并加「等 N 处」（如「来自 迭代工作流 · S3 里程碑施工」「来自 Agent Mike 等 2 处」），无主人时按目录来源写「来自 系统 Skill 目录」／「来自 项目 .agents/skills」。

右侧「预览」标题在预览窗体**外层上方**，与左侧「Skills」标题同样式同层级（`.pl-agent-section-head`）；预览窗本身不带标题条，未选中时显示「选择一个 Skill 查看预览」。选中后预览窗固定为同一套小节、顺序固定、每节都在，没有内容的写「无」：

1. **名称**（等宽大字）＋ 来源标签；
2. **Description**（全文，无则「无」）；
3. **来自**：逐行列出 Skill 在哪里——A 写「系统目录 <实际路径>」，B 写「项目目录 <实际路径>」，C/D 逐行列主人（「迭代 · 节点名」「Agent X」）；同一 Skill 带多种来源标签时逐行并列；目录不在的写「目录不在：<应有路径>」；同名覆盖的加一行提示；
4. **引用**：平铺清单，每行以范围词开头（「全局 · 迭代 · 节点名」「工作区 · Agent Mike」），**不再有「全局／工作区」分组标题**；清单已剔除主人（D1 A：主人只在「来自」列出，`refs` 里与 `owners` scope＋kind＋名字相同的条目不算引用），没有其它使用者写「没有其它引用」；
5. **文件**：文件清单 ＋ `SKILL.md` 正文（只读 markdown 渲染），所有来源都显示这一节；读取失败只在这一节写明原因，预览整块不报错。

**预览读取**：只读 action `skill.read`，入参 `{ name, source: 'A'|'B'|'C'|'D', owner? }`，返回 `{ name, description, path?, owners?, files: { 相对路径: 内容 }, binaries?: [名字], missing? }`：

- A：只允许从系统 Skill 目录（`~/.agents/skills`、`~/.dsh/skills`、随包目录）之下读；B：只允许从 `<项目根>/.agents/skills`、`<项目根>/.dsh/skills` 之下读。Skill 名必须是合法 Skill 名（含 `..` 等穿越段的名字一律拒绝），读到的路径必须落在对应根目录之内。
- C/D：全局模板的从库里的 `owned_skills_json` 取文件内容（`owner` 参数用于同一 Skill 多个主人时定位；不给取第一个主人）；工作区的磁盘有目录就从磁盘读，没有则 `missing: true` 并给应有路径。
- 二进制文件不读进内容，`binaries` 只列名字。

### 全局即模板（阶段 4）

全局工作流与全局 Agent 自此只是模板：**建任务不能选全局工作流，指派（任务负责人、节点指派、默认任务负责人）不能选全局 Agent**；只能把模板整套复制到工作区后使用。三处限制：

1. 建任务：候选只列本工作区的已发布工作流；`piline_run` 收到 `shared:graph:` 前缀或裸全局 id 时明确拒绝并提示先复制（旧的「传全局 id 自动克隆」已删）。`/piline-run <全局工作流名>` 同样提示先复制。
2. 指派：候选只列本工作区的 Agent 与真人；`shared:agent:` 与 `clone:agent:` 一律拒绝并提示先复制。「第一个可用 Agent」的兜底也只在工作区里找，找不到就报错，不再克隆全局的。
3. 全局面板（SW／SA）：分组标题与卡片标「模板」，页内说明写明「模板不能直接用，复制到工作区后使用」。

**真人不是模板**：真人（如 Boss）本来就在工作区里直接可用，人工环节继续指向真人；SA 页的真人卡没有「复制到工作区」按钮，对真人调复制会被拒绝。

**复制到工作区**：SW／SA 的每张模板卡都有「复制到工作区」按钮，走 `workflow.instantiate` / `agent.instantiate`（工具同名 `piline_workflow_instantiate` / `piline_agent_instantiate`，同一实现）。目标工作区＝全局面板当前绑定的会话所在工作区；没有绑定会话时按钮置灰，提示「先在一个项目工作区里打开 PiLine」。复制完成后出结果提示：新建（或复用）了哪条工作流／哪些 Agent、写入了哪些 Skill 目录、跳过了哪些（同名已存在）、警告；并提供「打开工作区」入口跳到该工作区的 WW／WA。复制出的工作流是可编辑草稿，发布后即可建任务。
