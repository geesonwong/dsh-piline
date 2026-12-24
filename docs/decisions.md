# 全局重要决策记录（dsh-piline）

> 只追加，不改写他人条目：日期 · 决策人 · 决策 · 理由。

- 2026-12-19｜决策人：Geeson｜docs 目录按全局 skill `kit-docs-layout` 收敛：docs 根只留 `README.md` 与 `decisions.md`，架构与协议文档归 `docs/engineering/`，用户说明与版本文档归 `docs/product/`，设计方案归 `docs/engineering/design/`｜理由：跨项目统一长期文档布局，避免路径零散（Geeson 选 B，同时改造 creess 与 dsh-piline）。
- 2026-12-22｜决策人：Geeson｜启用 `docs/specs/`：最小启用，建 `DESIGN.md`、入口索引与 6 张简单页面卡（T017-2）｜理由：本仓有界面却无设计宪法与入口索引，页面卡从简。
- 2026-12-22｜决策人：Geeson｜T017 本轮先放着六类重构类型（数据设计、系统解耦、分层与扩展、性能与伸缩、安全与边界、界面与设计规范），只做可观测与规范＋流程与规程｜理由：当前最紧的是文档与门禁底座，其余六类经 R1 扫描后本轮不动（R1）。
- 2026-12-22｜决策人：Geeson｜T019：任务详情新增「动态」页签，只读群聊式时间线，取代基本信息里的旧「动态」清单｜理由：同一个抽屉不留两条时间线；聊天内不发消息、不作答，回答与裁决仍走提问卡与待决策卡。
- 2026-12-22｜决策人：Geeson｜T019：通知表、提问表、互问表合并为一张「请求表」，事件表保留，迁移时搬历史数据，先合表后做界面｜理由：三表结构高度相似；界面先读三张以后合表还要重写取数，返工成本更高。
- 2026-12-22｜决策人：Geeson｜T019：`piline_consult` 升级为标题、正文都必填；除此之外所有工具的名字、调用方式与返回结果不得变化｜理由：互问在聊天界面需要标题与正文两段展示；其余工具保持不变以保证协作协议零回归。
- 2026-12-22｜决策人：Geeson（T019-4 / T019-5，D11 / D12 / D13）｜请求表字段定案：接收方类型对三种类型都适用、目标三项仅互问填写、正文对三种类型都适用；`piline_consult` 标题与正文都必填；任何消息正文超过 300 字或 8 行即折叠，展开状态不记忆｜理由：合表后三类共用一组字段最省读写；互问在聊天里要标题与正文两段展示；折叠阈值取现网消息长度分布，避免长交付证据淹没对话。
- 2026-12-22｜决策人：Neo（验收契约 §0 补正记录 1，依据 Geeson 的 D7）｜T019 互问表规则补正：目标环节可为空（按 Agent 路由且对方无负责环节时），但目标 Agent 与目标环节不得同时为空｜理由：D7「工具返回不变」优先；需求原文已写目标环节「可为空」，「必须指定目标环节」与之相冲（验收契约 §0 补正记录 1）。
- 2026-12-22｜决策人：Geeson（T020-6、T020-9）｜T020：插件内所有 Markdown 区域（卡片、弹层、抽屉）的网址与文件链接点击直接打开——网址用系统浏览器，文件在工作区内走宿主编辑器、否则用系统默认程序；裸网址与裸绝对路径自动成链（识别到第一个空白、去末尾标点，代码块内不识别）；可执行或会再打开任意地址的 13 类文件只提示不打开｜理由：Agent 给出的路径要能一键打开，不再复制；链接内容来自 Agent 写的 Markdown，一点击就执行的类型必须拦。实现为只读全局 action `link.open`。
- 2026-12-22｜决策人：Geeson（T020-8）｜T020：「本机地址映射」放全局面板设置页，存浏览器本机（`localStorage` 键 `piline.localHostMapping`），打开时只把 `127.0.0.1`／`localhost` 的主机换成配置值，端口与路径不变，留空不替换｜理由：这个值描述「我坐在哪台电脑前」，与工作区无关；进全局库需新增读写接口，收益不足。
- 2026-12-22｜决策人：Geeson（T020-1、T020-4、T020-9）｜T020：任务列表筛选先于分组；默认按工作流分组，分组模式、方向与四项筛选按工作区记住；筛选或搜索生效时所有组一律展开，全部清空回到原折叠偏好；倒序只反转组的先后，「未填写」恒排最后｜理由：不改用户打开页面的默认样子；命中筛选的任务不能因组折叠而看不见（连带改变既有状态筛选与搜索时的展开表现，已知情）。
- 2026-12-22｜决策人：Geeson（T023-1～T023-6）｜T023 技术债重构：链接与文件打开的系统调用下沉到新层 `src/host/platform/`（domain 禁 `node:child_process`、`spawn`/`spawnSync`）；点外关闭只走 `useOutsideClose`（新增默认关闭的 `escape`／`resize` 可选项，指针事件用 `click`）；测试夹具新增 devDependencies `react@18.3.1`、`react-dom@18.3.1`（不进产物）；M5 守卫豁免 `bridge/resource.tsx`（Markdown 链接捕获委托，非点外关闭）；`: any` 棘轮收紧到 148／`as any` 23｜理由：domain 层不应带进程副作用；自挂点外关闭监听违 R16；右键菜单缺行为锁需真实挂载 React；实测 `useState<any>` 不在棘轮统计口径，故 G11 改述为收紧棘轮。
- 2026-12-22｜决策人：Neo（T024 M3 consult，2026-12-22）｜T024：工作区 action「无 sessionId 拒绝」的落点从需求文档 §4 点名的 `src/host/service.ts action()` 改到 `src/host/transport/routes.ts` 的 actionRoute（HTTP 入口）｜理由：判据看的是可观察行为（HTTP 请求得 `workspace/unresolved`），未规定实现文件；仓内 `service.action()` 被测试直调 268 处不带会话号，在 service 层拒绝需机械改 268 个测试调用点、无验证分辨力；「缺必填入参在入口校验」是本仓既有口径（architecture.md §1.2-8）。条件：错误码 `workspace/unresolved`、守卫落 `tests/integration/` 并做反向探针、真实请求取证（S4）；不动 `service.action()` 行为，GET 路由不在本次范围。
- 2026-12-23｜决策人：d2/doc-merge（lead 派工，治理 2026-12-10 以来 8 次合并里文档/台账 25 文件次冲突）｜追加型文档用并集合并、入口文档计数段脚本生成：`.gitattributes` 只对「各任务只追加」的 `docs/decisions.md` 与 `docs/engineering/tech-debt.md` 设 `merge=union`（`backlog-pool.md` 因存在删行编辑不设，`architecture.md`/`AGENTS.md` 会被改写禁设）；union 驱动依赖本机 `git config merge.union.driver union`（新检出跑 `npm run setup`）；`architecture.md` 与 `AGENTS.md` 的实测计数改为 `gen:` 生成区块，由 `scripts/gen-arch-counts.mjs`（`--check` 漂移即红）实测并守卫（新门禁 `arch-docs-fresh`，commit 档）｜理由：追加型文档两边改的行永不相交，union 让合并零冲突；计数类手写数字是同一数字被多个任务改写的高频撞点，改为单一实测正本后无从冲突。
- 2026-12-24｜决策人：Geeson｜dsh-piline v0.7.0 首次对外发布：仓库转公开、推送 `main`、打 `v0.7.0` 标签，以 `0.7.0` 发布到 npm，并向 awesome-dsh-plugin 发收录 PR（同步进入 dsh-market 与 dsh-plugin-catalog 索引）｜理由：版本已开发完成，开始进入插件市场；此前「1.0 前不对外发布」的口径自本版废止（D1 A / D2 A / S1 / S2）。
- 2026-12-24｜决策人：Geeson｜dsh-piline 发布源固定为 `main`：发布前在 `main` 上为版本打 `v<版本>` tag，再从该提交发布；版本分支合入 `main` 后不再作为发布源｜理由：单一发布源，避免从版本分支或临时工作树误发。
- 2026-12-24｜决策人：Geeson｜dsh-piline 发版改用 npm Trusted Publishing（GitHub Actions OIDC）：workflow `.github/workflows/publish.yml`，`v*` tag 触发，允许 `npm publish`；长期 Granular Token 仅作过渡，2027 年 1 月撤销后不再续建｜理由：npm 写权限 token 最长 90 天且免 2FA 直发 token 将于 2027 年 1 月被统一撤销，OIDC 无长期密钥。
- 2026-12-24｜决策人：Geeson｜为验证 npm Trusted Publishing（Pending validation 需 2 天内成功发布一次转正）发布 `v0.7.1` 补丁版（D1 A）：基于 `main`，无功能改动，仅含发布工作流与文档；由 tag 触发 GitHub Actions 自动发布｜理由：`0.7.0` 已发布不可重发，`0.7.1` 走完整自动发布链路验证 OIDC。
