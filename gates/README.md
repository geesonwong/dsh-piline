# gates/ 门禁表

> 本文件由 `node gates/run.mjs --generate-readme` 从 `gates/gates.yaml` 生成，**勿手改**；不同源由 `--validate` 拦。
> 运行器：`node gates/run.mjs`；说明文档：`docs/engineering/gates.md`。

| ID | 标题 | 档 | 触发面 | 命令 | 自测 | 说明 |
|---|---|---|---|---|---|---|
| `typecheck` | strict 类型检查（AGENTS.md §4 门禁 1） | commit | `**` | `npx tsc --noEmit` | `npx tsc --noEmit` | `docs/engineering/gates.md` |
| `build` | 重建 lib/ 产物（AGENTS.md §4 门禁 2） | commit | `**` | `node scripts/build.mjs` | `node scripts/build.mjs` | `docs/engineering/gates.md` |
| `tests` | 全量测试，读 lib/ 产物（AGENTS.md §4 门禁 3） | commit | `**` | `node --test tests/*/*.test.mjs` | `node --test tests/*/*.test.mjs` | `docs/engineering/gates.md` |
| `db-verify` | 双库五维不变量（AGENTS.md §4 门禁 4） | commit | `**` | `node db/verify.mjs` | `node db/verify.mjs` | `docs/engineering/gates.md` |
| `gates-selftest` | 门禁运行器与检查器自测（kit-gate §3 第 5 条） | commit | `gates/**` | `node --test gates/node/tests/*.test.mjs` | `node --test gates/node/tests/*.test.mjs` | `docs/engineering/gates.md` |
| `repo-shape` | 仓根一级条目须在目录正典白名单内（docs/engineering/repo-layout.md 红线） | commit | `**` | `node gates/node/repo-shape.mjs` | `node --test gates/node/tests/repo-shape.test.mjs` | `docs/engineering/gates.md` |
| `docs-links` | 入口索引类文档里的仓内路径必须存在（kit-docs 入口索引硬规则） | commit | `docs/README.md`<br>`docs/specs/ia/**` | `node gates/node/docs-links.mjs` | `node --test gates/node/tests/docs-links.test.mjs` | `docs/engineering/gates.md` |

## 豁免

无
