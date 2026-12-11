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

## 边界

- 插件不自带模型；Agent 的模型留空时跟随会话默认。
- 节点上挂的 Skill 加载不到时，按节点提示词做并在证据里写明，不会静默跳过。
- 人工节点只能由人确认，Agent 不能代点。

## 归属技能与模板复制

### 数据形状

Agent（`agents` / `global_agents`）与工作流节点（`graph_nodes` / `global_graph_nodes`）各有一列 `owned_skills_json`（v17 新增，默认 `'[]'`）：

```json
[{ "name": "my-skill", "files": { "SKILL.md": "---\nname: my-skill\ndescription: …\n---\n…", "references/x.md": "…" } }]
```

- `files` 必须含 `SKILL.md`；其余键是相对路径（用 `/` 分隔）。
- **技能名以 `SKILL.md` 文件头的 `name` 为准，目录名不参与**；写入磁盘时目录名也用文件头声明的 name。
- 模板（全局库）里存全文；复制到工作区后只记名字 `[{ "name": "my-skill" }]`，内容以 `<项目根>/.agents/skills/<name>/` 为准。

### 校验规则

保存 Agent / 工作流草稿、`piline_workflow_validate`、`piline_workflow_publish` 都走同一套校验（`src/host/owned-skills.ts`）：

1. 文件头 `name` 必须是 `^[a-z0-9]+(-[a-z0-9]+)*$`；文件头还必须有非空 `description`。
2. `files` 必须有 `SKILL.md`，文件键不得含 `..`、不得以 `/` 开头、不得含反斜杠或空字节、不得是目录。
3. 同一个主人内技能名不重复。
4. 技能名不得与宿主已有技能同名。经工具与异步路径（Agent/工作流保存、发布、复制到工作区、启动前校验）优先用 `ctx.skills.list({ cwd })` 里 `source` 为 `user-agents` / `user-dsh` / `bundled` / `runtime` 的条目比对；面板同步 action 等拿不到异步清单的路径退回扫 `~/.agents/skills`、`~/.dsh/skills`（跳过 `.system`）、`$DSH_BUNDLED_SKILL_DIR`，外加四个协议技能名 `piline`、`piline-l1`、`piline-node`、`piline-lifecycle`。
5. 同一次复制里两个主人声明同名技能：内容相同可合并；内容不同直接报错并点名两个主人，不静默二选一。

### 两个新工具

- `piline_workflow_instantiate { graphId }`：取全局工作流模板的最新已发布版本，在当前工作区克隆成一条可编辑草稿；被节点指派的全局 Agent（含默认 L1）复制成工作区 Agent（名字、显示名、角色、头像、提示词、技能照搬，同名同类型复用）；节点的指派改指向副本；模板的归属技能写到 `<项目根>/.agents/skills/<name>/`（项目根＝从工作区路径向上第一个含 `.git` 的目录，找不到就用工作区路径并给警告）。已存在同名目录跳过不覆盖。返回新 `graphId`/`versionId`、模板 Agent 与副本的对应、写入目录、跳过的技能、警告。
- `piline_agent_instantiate { agentId }`：只做单个 Agent 的复制与技能落盘，返回同样的清单。

### 启动前存在性校验

`piline_run` 派生 L1 会话之前，用 `ctx.skills.list({ cwd })` 核对本次任务要用的技能（节点引用的 ∪ 所指派 Agent 引用的 ∪ 任务负责人自己的）。缺失时任务不进入 `running`，错误里点名缺哪几个；拿不到宿主清单时跳过该校验。

### 配置技能弹框（阶段 2）

Agent 编辑页与工作流节点属性的「配置技能」打开同一个弹框，分两栏：

- **引用底座技能**：来自宿主技能清单里 `source` 为 `user-agents` / `user-dsh` / `bundled` 的技能；勾选结果写进原有的 `skills` 字段。不列运行时协议技能，也不列本项目的归属技能。
- **本主人的技能**：模板（全局）随主人保存 `ownedSkills` 全文；工作区把内容写到 `<项目根>/.agents/skills/<name>/` 目录，主人只记名字，并把名字并进 `skills`。支持上传整个技能目录（`SKILL.md` 的文件头 `name` 为准）、逐文件编辑、删除。每条都标「引用」或「自己的」。

工作区的保存与删除由两个 L0 工具承担，面板走对应的主机 action（`skill.save` / `skill.delete`；读编辑内容走 `skill.get`，清单走 `skill.list`）：

- `piline_skill_save { name?, files }`：原子写（临时目录 + 整体改名），同名覆盖；写前跑与模板相同的校验（文件头 name、必须含 `SKILL.md`、路径不得穿越、不得与系统技能或协议技能同名）。
- `piline_skill_delete { name }`：删目录前检查本工作区所有 Agent（`ownedSkills` 与 `skills`）与未归档工作流各版本节点是否仍引用；有引用则拒绝并点名来源。

客户端在上传与保存前用 `src/shared/owned-skills.ts` 的同一套纯函数做预校验（宿主与浏览器共用，不另抄规则）；复制模板时的 `writeOwnedSkills` 也改为原子写。

### 迁移

`db/global/017_owned_skills.sql` 与 `db/workspace/017_owned_skills.sql` 各加两列，`SCHEMA_VERSION` 升到 17；老库升级时既有行取默认 `'[]'`。
