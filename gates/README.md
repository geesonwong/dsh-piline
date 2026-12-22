# gates/ 门禁表

> 本文件由 `node gates/run.mjs --generate-readme` 从 `gates/gates.yaml` 生成，**勿手改**；不同源由 `--validate` 拦。
> 运行器：`node gates/run.mjs`；说明文档：`docs/engineering/gates.md`。

| ID | 标题 | 档 | 触发面 | 命令 | 自测 | 说明 |
|---|---|---|---|---|---|---|
| `typecheck` | strict 类型检查（AGENTS.md §4 门禁 1） | commit | `**` | `npx tsc --noEmit` | `npx tsc --noEmit` | `docs/engineering/gates.md` |
| `build` | 重建 lib/ 产物（AGENTS.md §4 门禁 2） | push | `**` | `node scripts/build.mjs` | `node scripts/build.mjs` | `docs/engineering/gates.md` |
| `lib-fresh` | lib/ 产物新鲜度（AGENTS.md §5-R11：改源码必须重建） | commit | `src/**`<br>`scripts/build.mjs`<br>`package.json`<br>`tsconfig.json`<br>`docs/i18n-dictionary-v1.json` | `node gates/node/lib-fresh.mjs` | `node --test gates/node/tests/lib-fresh.test.mjs` | `docs/engineering/gates.md` |
| `tests` | 全量测试，读 lib/ 产物（AGENTS.md §4 门禁 3） | push | `**` | `node --test tests/*/*.test.mjs` | `node --test tests/*/*.test.mjs` | `docs/engineering/gates.md` |
| `db-verify` | 双库五维不变量（AGENTS.md §4 门禁 4） | push | `**` | `node db/verify.mjs` | `node db/verify.mjs` | `docs/engineering/gates.md` |
| `gates-selftest` | 门禁运行器与检查器自测（kit-gate §3 第 5 条） | commit | `gates/**` | `node --test gates/node/tests/*.test.mjs` | `node --test gates/node/tests/*.test.mjs` | `docs/engineering/gates.md` |
| `repo-shape` | 仓根一级条目须在目录正典白名单内（docs/engineering/repo-layout.md 红线） | commit | `**` | `node gates/node/repo-shape.mjs` | `node --test gates/node/tests/repo-shape.test.mjs` | `docs/engineering/gates.md` |
| `docs-links` | 入口索引类文档里的仓内路径必须存在（kit-docs 入口索引硬规则） | commit | `docs/README.md`<br>`docs/specs/ia/**` | `node gates/node/docs-links.mjs` | `node --test gates/node/tests/docs-links.test.mjs` | `docs/engineering/gates.md` |
| `css-color-literal` | 非令牌样式表硬编码色值基线（AGENTS.md §5-R10） | commit | `src/client/styles/**`<br>`gates/**` | `node gates/node/css-color-literal.mjs` | `node --test gates/node/tests/css-color-literal.test.mjs` | `docs/engineering/gates.md` |
| `arch-docs-fresh` | 入口文档生成计数区块与源码实测一致（docs/engineering/gates.md 守卫规则索引 · TD-T023-01） | commit | `AGENTS.md`<br>`docs/engineering/architecture.md`<br>`src/**`<br>`db/**` | `node gates/node/arch-docs-fresh.mjs` | `node --test gates/node/tests/arch-docs-fresh.test.mjs` | `docs/engineering/gates.md` |

## 豁免

| 门禁 | 路径 | 规则 | 理由 |
|---|---|---|---|
| `css-color-literal` | `src/client/styles/primitives.css` | 存量基线 12 行 | T024-1 基线冻结（Geeson 2026-12-22）：既有 12 行硬编码色值放行，只减不增，后续按文件清零另立 |
| `css-color-literal` | `src/client/styles/tasks.css` | 存量基线 3 行 | T024-1 基线冻结（Geeson 2026-12-22）：既有 3 行硬编码色值放行，只减不增 |
| `css-color-literal` | `src/client/styles/workflow.css` | 存量基线 2 行 | T024-1 基线冻结（Geeson 2026-12-22）：既有 2 行硬编码色值放行，只减不增 |
| `css-color-literal` | `src/client/styles/agents-skills.css` | 存量基线 1 行 | T024-1 基线冻结（Geeson 2026-12-22）：既有 1 行硬编码色值放行，只减不增 |
| `css-color-literal` | `src/client/styles/settings-gate.css` | 存量基线 1 行 | T024-1 基线冻结（Geeson 2026-12-22）：既有 1 行硬编码色值放行，只减不增 |
