# dsh-piline 门禁全表

> 唯一登记源：`gates/gates.yaml`；唯一运行器：`node gates/run.mjs`。改门禁先改登记源并重新生成 `gates/README.md`，再同步本文件。
> 分档、登记表、运行方式、钩子装法与存量守卫盘点在 T017 P3 补全；本文件当前为骨架，登记表与 `gates.yaml` 一致。

## 1. 分档

| 档 | 何时跑 | 包含 | 耗时 |
|---|---|---|---|
| commit | 每次提交前（钩子自动 `--staged`；R5 设置前手动 `--tier commit`） | `typecheck` → `build` → `tests` → `db-verify` → `gates-selftest` | 四道合计约 5.5 秒；时间盒 30 秒 |
| push | 合入集成分支前 | 与 commit 档同一批全量 | 同上 |
| release | 发布预检 | 与 commit 档同一批全量 | 同上 |

## 2. 门禁登记表

| ID | 标题 | 触发面 | 命令 | 自测 | 判据 |
|---|---|---|---|---|---|
| `typecheck` | strict 类型检查 | `**` | `npx tsc --noEmit` | 同命令 | 退出 0，0 error |
| `build` | 重建 `lib/` | `**` | `node scripts/build.mjs` | 同命令 | 退出 0 |
| `tests` | 全量测试（读 `lib/`） | `**` | `node --test tests/*/*.test.mjs` | 同命令 | 退出 0；0 fail |
| `db-verify` | 双库五维不变量 | `**` | `node db/verify.mjs` | 同命令 | 退出 0；`ALL PASS` |
| `gates-selftest` | 运行器与检查器自测 | `gates/**` | `node --test gates/node/tests/*.test.mjs` | 同命令 | 退出 0；0 fail |

- 前四条的 `test` 字段与 `check` 相同：它们本身就是可复跑的检查，没有更底层的自测层。
- 脚本入口 `npm run gate` ＝ `node gates/run.mjs --tier commit`（`package.json` 只保留这一个门禁脚本）。

## 3. 运行方式

```sh
node gates/run.mjs --tier commit      # 全量（commit 档）
node gates/run.mjs --gate tests       # 定向：只跑一条
node gates/run.mjs --staged           # 按暂存路径选路（提交钩子用）
node gates/run.mjs --validate         # 校验登记文件
node gates/run.mjs --generate-readme  # 由登记源生成 gates/README.md
```

退出码：0 全绿；1 有门禁失败；2 用法错误或登记不可读。每条门禁的完整输出写入 `<仓根>/.piline/gate-logs/<时间>-<id>.log`，终端只打末尾读数。失败即停，不跑后续门禁；失败的门禁全量打印输出，通过的只打末尾读数。

## 4. 豁免 / 白名单

无。豁免只登记在 `gates/gates.yaml` 的 `waivers`，每条带 `gate`／`path`／`rule`／`reason`。

## 5. 反向探针要求

改守卫或门禁体系时，按 `kit-gate` 六步留证：注入最小违规 → 先证触发 → 红且点名 → 还原复绿 → 零残留 → 证据落任务目录。证据落点：`.piline/tasks/<任务号>/R3/probes/`。

## 6. 新增 / 修改门禁步骤

1. 先有成文依据（`AGENTS.md` 红线或成文规范），没有先补规矩。
2. 在 `gates/gates.yaml` 登记或修改 7 字段条目。
3. 检查器放 `gates/node/`，自测放 `gates/node/tests/`（正例、反例、空过各 ≥1）。
4. 做反向探针（能红＋没漏）。
5. `--generate-readme` → `--validate` → 同步本文件与 `AGENTS.md`。
