#!/usr/bin/env node
// 架构文档计数段生成器（d2/doc-merge，2026-12-23）。
// 解决什么：多个并行任务往 architecture.md / AGENTS.md 里改同一批手写计数（源文件数、schema 表/索引/触发器、
// action 路由数、工具数、schema 版本、service.ts 行数等），合并必撞。现在这些数字全部由本脚本从源码实测，
// 写进文档里 `<!-- gen:<id>:start -->…<!-- gen:<id>:end -->` 标记包住的区块；--check 比对不一致即非零退出。
// 口径来源（不另写一套）：文件数/schema 计数与 tests/integration/architecture-doc.test.mjs 的旧算法一致，
// action 路由数用其 actions.ts 解析法；工具数为 tools.ts 表驱动条目实测。
// 退出码：0 文档与实测一致（或已写出）；1 --check 检出不一致；2 用法错误/源码不可读。
import { readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DEFAULT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function walkFiles(dir, re, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walkFiles(p, re, acc);
    else if (re.test(name)) acc.push(p);
  }
  return acc;
}

function read(rel, root) {
  return readFileSync(join(root, rel), 'utf8');
}

/** 源码实测全部计数。只读源码与 schema，不依赖 lib/ 产物。 */
export function collectMetrics(root = ROOT_DEFAULT) {
  const srcTs = walkFiles(join(root, 'src'), /\.(ts|tsx)$/);
  const srcCss = walkFiles(join(root, 'src'), /\.css$/);
  const clientTs = walkFiles(join(root, 'src/client'), /\.(ts|tsx)$/);
  const clientCss = walkFiles(join(root, 'src/client'), /\.css$/);

  const schemaCounts = (sql) => ({
    tables: (sql.match(/^CREATE TABLE /gm) || []).length,
    indexes: (sql.match(/^CREATE (?:UNIQUE )?INDEX /gm) || []).length,
    triggers: (sql.match(/^CREATE TRIGGER /gm) || []).length,
  });
  const w = schemaCounts(read('db/workspace/schema.sql', root));
  const g = schemaCounts(read('db/global/schema.sql', root));

  const migrator = read('src/host/core/migrator.ts', root);
  const ver = (name) => {
    const m = migrator.match(new RegExp(`${name}\\s*=\\s*(\\d+)`));
    if (!m) throw new Error(`migrator.ts 里找不到 ${name}`);
    return Number(m[1]);
  };

  const actions = read('src/host/transport/actions.ts', root);
  const actionKeys = (name) => {
    const m = actions.match(new RegExp(`const ${name}: Record<string, Handler> = \\{([\\s\\S]*?)\\n\\};`));
    if (!m) throw new Error(`actions.ts 里找不到 ${name} 表`);
    return [...m[1].matchAll(/'([a-zA-Z0-9_.]+)':/g)].map((x) => x[1]);
  };
  const actionsGlobal = actionKeys('GLOBAL');
  const actionsWorkspace = actionKeys('WORKSPACE');

  const contracts = read('src/shared/action-contracts.ts', root);
  const readonlyCount = (name) => {
    const m = contracts.match(new RegExp(`${name}[^=]*=\\s*new Set\\((\\[[\\s\\S]*?)\\]\\)`));
    if (!m) throw new Error(`action-contracts.ts 里找不到 ${name}`);
    return (m[1].match(/'[^']+'/g) || []).length;
  };

  // 工具数 = tools.ts 表驱动条目（runtimeSpecs 与两个 scopedTools 的 specs 数组，每条一行 ['name', …）实测
  const toolsSrc = read('src/host/transport/tools.ts', root);
  const tools = (toolsSrc.match(/^\s{4,6}\['[a-zA-Z0-9_.]+',/gm) || []).length;

  const lineCount = (rel) => { const t = read(rel, root); return t.split('\n').length - (t.endsWith('\n') ? 1 : 0); };

  return {
    'src-ts': String(srcTs.length),
    'src-css': String(srcCss.length),
    'client-ts': String(clientTs.length),
    'client-css': String(clientCss.length),
    'tools': String(tools),
    'actions-global': String(actionsGlobal.length),
    'actions-workspace': String(actionsWorkspace.length),
    'actions-total': String(actionsGlobal.length + actionsWorkspace.length),
    'readonly-ws': String(readonlyCount('READONLY_WORKSPACE_ACTIONS')),
    'readonly-g': String(readonlyCount('READONLY_GLOBAL_ACTIONS')),
    'ws-counts': `${w.tables} 表 · ${w.indexes} 索引 · ${w.triggers} 触发器`,
    'g-counts': `${g.tables} 表 · ${g.indexes} 索引 · ${g.triggers} 触发器`,
    'versions': `工作区 v${ver('WORKSPACE_SCHEMA_VERSION')} / 全局 v${ver('GLOBAL_SCHEMA_VERSION')}`,
    'service-lines': String(lineCount('src/host/service.ts')),
    'client-entry-lines': String(lineCount('src/client/index.tsx')),
  };
}

/** 生成的文档相对路径（相对仓库根）。 */
export const TARGET_DOCS = ['docs/engineering/architecture.md', 'AGENTS.md'];

const MARK_RE = (id) => new RegExp(`<!-- gen:${id}:start -->([\\s\\S]*?)<!-- gen:${id}:end -->`, 'g');

/** 比对/重写一份文档。返回 { file, mismatches: [{id, doc, measured}] }；write=true 时直接回写。 */
export function processDoc(root, file, metrics, write = false) {
  const text = read(file, root);
  const mismatches = [];
  const out = text.replace(/<!-- gen:([a-zA-Z0-9-]+):start -->([\s\S]*?)<!-- gen:\1:end -->/g, (_, id, cur) => {
    const want = metrics[id];
    if (want === undefined) mismatches.push({ id, doc: cur, measured: null, error: `未知计数 id：${id}` });
    else if (cur !== want) mismatches.push({ id, doc: cur, measured: want });
    return `<!-- gen:${id}:start -->${want ?? cur}<!-- gen:${id}:end -->`;
  });
  if (write) writeFileSync(join(root, file), out);
  return { file, mismatches };
}

function main(argv) {
  const root = ROOT_DEFAULT;
  let check = false;
  for (const a of argv) {
    if (a === '--check') check = true;
    else if (a.startsWith('--root=')) { /* 预留：自测用 GATES_ROOT 风格环境变量代替 */ }
    else { console.error(`[gen-arch-counts] 用法错误：未知参数 ${a}；支持 --check 与环境变量 PILINE_ARCH_ROOT`); return 2; }
  }
  const usedRoot = process.env.PILINE_ARCH_ROOT ? resolve(process.env.PILINE_ARCH_ROOT) : root;
  let metrics;
  try { metrics = collectMetrics(usedRoot); }
  catch (e) { console.error(`[gen-arch-counts] 源码不可读：${e.message}`); return 2; }

  let bad = 0;
  for (const file of TARGET_DOCS) {
    let res;
    try { res = processDoc(usedRoot, file, metrics, !check); }
    catch (e) { console.error(`[gen-arch-counts] 文档不可读：${file}（${e.code || e.message}）`); return 2; }
    if (res.mismatches.length) {
      bad += res.mismatches.length;
      for (const m of res.mismatches) {
        console.error(`[gen-arch-counts] ${file} 计数段不一致：gen:${m.id} 文档「${m.doc}」≠ 实测「${m.measured}」${m.error ? `（${m.error}）` : ''}`);
      }
    }
    console.log(`[gen-arch-counts] ${file}：计数段 ${res.mismatches.length ? '不一致 ' + res.mismatches.length + ' 处' : '与实测一致'}`);
  }
  if (!check) {
    console.log(`[gen-arch-counts] 已按实测重写生成区块（src TS/TSX ${metrics['src-ts']} + CSS ${metrics['src-css']}，schema 工作区 ${metrics['ws-counts']} / 全局 ${metrics['g-counts']}，action ${metrics['actions-total']} = G${metrics['actions-global']}+W${metrics['actions-workspace']}，工具 ${metrics['tools']}，版本 ${metrics['versions']}）`);
  }
  return check && bad ? 1 : 0;
}

// realpath 比较：macOS 的 /var → /private/var 等软链会让 argv[1] 与 import.meta.url 失配（复制到临时目录自测时踩过）
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exit(main(process.argv.slice(2)));
}
