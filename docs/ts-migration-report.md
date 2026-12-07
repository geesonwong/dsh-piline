# dsh-plugin TS 迁移报告（JS 直出 → TS 源码 + lib/ 构建产物）

日期：2026-12-07 · 执行：ts-migrator（L2，向 Lead 汇报）

## 一句话

dsh-plugin 已迁移为「TypeScript 源码 + esbuild 构建产物 lib/」形态，运行时行为零变化（53/53 测试通过、db verify ALL PASS、宿主加载行为不变）；浏览器现网仍由宿主缓存中的旧 client 服务，需 Lead 执行 set_plugin（或重启宿主）后新产物才会上页面。

## 目录结构对照

| 迁移前 | 迁移后 |
|---|---|
| `index.js`（一行 re-export） | `src/entry.ts` → 构建 `lib/index.js` |
| `client.js`（约 2200 行，`window.__ModuleLoader__.load` 直出） | `src/client/index.ts`（factory 体，`export function pilineClientFactory(require)`）→ 构建 `lib/client.js` |
| `src/host/*.mjs`（12 个文件） | `src/host/*.ts`（同名 12 个 + 新增 `env.d.ts`）→ 构建 `lib/host/*.js`（逐文件转译，保留模块边界） |
| — | `scripts/build.mjs`（esbuild 构建脚本）、`tsconfig.json` |

静态资源未动：`db/`、`locale/`、`icon.svg`、`docs/`、`design/`、`cordis.patch.yml`（按包名加载，不需要改）。旧 `client.js` / `index.js` 已在验证通过后删除（git rm）。

## 构建命令

```bash
pnpm --dir dsh-plugin build      # esbuild：host 逐文件 ESM 转译 + client CJS bundle
pnpm --dir dsh-plugin typecheck  # tsc --noEmit（0 error 门禁）
```

从零可复跑全链：

```bash
pnpm --dir dsh-plugin build && ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test dsh-plugin/tests/*.test.mjs
```

- devDependencies（装在本插件包内，未装宿主）：`esbuild ^0.28.2`、`typescript ~5.9.3`。
- Client 产物包装：esbuild `banner` 输出 `window.__ModuleLoader__.load({ id:'@local/piline', factory(require){ var module={exports:{}}; var exports=module.exports; ... })` + `footer` 输出 `return pilineClientFactory(require); } });`，与 dsh-better-sidebar 产物同形。
- 注意：包 `package.json` 为 `"type": "module"`，而 client factory 体使用顶层 `return`（合法 CJS）。esbuild 会按 ESM 解析 src，故构建脚本把 `src/client/index.ts` 复制到 `.build-client/`（临时目录内放 `{"type":"commonjs"}` 的 package.json）再构建，输出字节一致、只差解析模式。临时目录用完即删。
- `package.json`：`exports` `.`→`./lib/index.js`、`./client`→`./lib/client.js`，locale/icon 子路径不变；`files` 加 `lib`（保留 db、locale、docs、icon.svg）；scripts 加 `build`/`typecheck`/`test`/`verify`。

## 产物清单（构建后，均非空）

```
lib/index.js        80B     （re-export ./host/plugin.js）
lib/client.js       ~185KB  （CJS bundle + ModuleLoader 包装，react external）
lib/host/*.js       12 个    （db/demo/dispatch/lifecycle/lock/paths/plugin/routes/service/tasks/tools/tree）
```

## 类型化范围与遗留

- Host：`PilineService` 19 个实例字段、`PilineError.code/status` 用 `declare` 声明；`ensureDatabase/openGlobal/openWorkspaceLifecycle` 的 opts 放宽为 `any`；来自 `node:sqlite`/DSH ctx 的动态行、routes/tools 入参出参暂为 any（`src/host/env.d.ts` 用 ambient module 把 `node:*` 模块声明为 any，未引入 @types/node，避免严格化引爆 300+ 处 DB 行访问）。
- Client：state/props 未建完整接口（本轮目标是「可编译可类型检查」）；修复集中在：Date 算术改 `Number(a)-Number(b)`（运行时等价）、`window.__plCrash/__pilineSse/__pilineActionCards` 加 `(window as any)`、少量 Map/对象字面量加 `: any`、`load/call/postAction/usePiline/taskMoreMenu` 参数补默认值。
- 遗留 any：主要在 DB 行访问、tool handler args、client 组件 props。收紧需后续分卡（建议先给 `db.prepare(...).all()` 引入行类型别名）。

## 防回归审计

对旧 `client.js` factory 体与新 `lib/client.js` 体做归一化语义 diff（去空白/引号差异/`require2→require`/esbuild helper 后 token 级 SequenceMatcher）：差异全部为机械形——注释剥离、箭头参数加括号、数字字面量 `60000→6e4`、`undefined→void 0`、局部名重命名（`runTask→runTask2`、内层 `h→h2`）、`@__PURE__` 注解、以及我方 `Number()` 等价改写。无语句增删、无样式/文案/逻辑改动。`lib/index.js` 与 `lib/host/*.js` 为逐文件转译，导出名与 `.mjs` 时代完全一致。

## 自检读数（原始关键行）

1. `pnpm build`：`lib/client.js 185.5kb ⚡ Done`；`lib/`、`lib/host/` 全部产物存在非空。
2. `tsc --noEmit`：0 error（exit 0）。
3. 测试：`ℹ tests 53 / ℹ pass 53 / ℹ fail 0`（import 已改指 `../lib/host/*.js`，断言一条未改）。
4. `db/verify.mjs`：`ALL PASS`（含 control-plane tables、dispatch/lease 约束反向探针）。
5. 浏览器（ego，Space `piline-tmp8`，http://127.0.0.1:54400）：右栏 PiLine 面板正常渲染；任务表「任务/环节 · 负责人 · 更新时间 · 状态」四列数据齐全（T01/auditor L1/5h/进行中…）；切「工作流」「Agent」标签正常（`tabsOn` 正确切换，`__plCrash` 为 null）；完整 reload 后 Console error 数 = 0（CDP Runtime/Log 事件过滤）；SSE 徽标在走字（「实时 · 35 秒前更新」→「38 秒前更新」，`__pilineSse.phase === 'open'`）。截图：`design/verify-ts-main.png`、`verify-ts-workflows.png`、`verify-ts-agents.png`。收工已 `finish({keep:[]})` 销毁 Space。

## ⚠️ 未完成/降级项（需 Lead 处理）

- **浏览器现网仍在跑旧 client**：宿主 combo 请求（`/plugins/??...@local/piline/client.js&rev=3e1d0fc31064`）实际返回的内容仍是旧版直出形态（含 `const React = require('react')`，不含 `pilineClientFactory`）——宿主在 link 安装时缓存了 client 内容。我没有重启宿主（按指令停下）。**需要 Lead 执行一次 set_plugin（或重启宿主）让 `lib/client.js` 上页面**，然后刷新复验一次。
- `lib/` 目前未入 git（构建产物）；`files` 已含。是否提交 lib 由 Lead 拍板（不提交则每个检出需先 build）。
- `dsh-plugin/pnpm-lock.yaml`、`pnpm-workspace.yaml` 为本次 devDependency 安装产生（pnpm 12 项目级），已保留。

## 回滚方式

本次全部改动在工作区未提交（git rm 的旧文件可用 `git checkout -- dsh-plugin/client.js dsh-plugin/index.js` 还原，`.ts/.tsconfig/lib` 等为新增可直接删除；`src/host/*.mjs → .ts` 为 rename，`git revert` 或手动换回扩展名即可）。`package.json` exports/files/scripts 改动可整体还原到迁移前版本。宿主侧不需要任何改动（按包名加载，契约未变）。
