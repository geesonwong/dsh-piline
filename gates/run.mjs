#!/usr/bin/env node
// 唯一门禁运行器：解析并校验登记文件、选路、按序执行、汇总退出码。不含任何业务规则。
// 退出码：0 全绿；1 有门禁失败；2 用法错误或登记不可读／不合规。
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = `用法：node gates/run.mjs <一种选路>
  --staged                 按暂存路径 × trigger 选 commit 档门禁（提交钩子用）
  --tier <commit|push|release>  跑该档及更低档全部门禁（commit ⊆ push ⊆ release）
  --gate <id>              只跑一条
  --validate               校验登记文件（7 字段、引用存在、README 同源）
  --generate-readme        由 gates.yaml 生成 gates/README.md
退出码：0 全绿 · 1 有失败 · 2 用法错误或登记不可读`;

const FIELDS = ['id', 'title', 'tier', 'check', 'test', 'doc'];
const TIERS = ['commit', 'push', 'release'];
const WAIVER_FIELDS = ['gate', 'path', 'rule', 'reason'];

class RegistryError extends Error {}

function stripQuotes(v) {
  const m = /^(["'])(.*)\1$/.exec(v);
  return m ? m[2] : v;
}

/** 固定子集解析：不合规一律抛 RegistryError 并带行号。 */
export function parseRegistry(text) {
  const gates = [];
  const waivers = [];
  const seen = new Set();
  let section = null; // 'gates' | 'waivers'
  let entry = null;
  let inTrigger = false;
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.replace(/\s+$/, '');
    const no = i + 1;
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    let m;
    if ((m = /^(gates|waivers):\s*(.*)$/.exec(line))) {
      if (m[2] && !(m[1] === 'waivers' && m[2] === '[]')) throw new RegistryError(`第 ${no} 行：顶层 ${m[1]} 必须是列表`);
      if (seen.has(m[1])) throw new RegistryError(`第 ${no} 行：顶层 ${m[1]} 重复出现`);
      seen.add(m[1]);
      section = m[1];
      entry = null;
      inTrigger = false;
      continue;
    }
    if ((m = /^(\S.*)$/.exec(line)) && !/^- /.test(line)) {
      throw new RegistryError(`第 ${no} 行：无法识别的行（只允许顶层 gates:/waivers: 与两空格缩进的条目）`);
    }
    if (!section) throw new RegistryError(`第 ${no} 行：条目必须位于 gates: 或 waivers: 之下`);
    if ((m = /^- ([a-z]+): (.+)$/.exec(line))) {
      entry = { __line: no };
      (section === 'gates' ? gates : waivers).push(entry);
      entry[m[1]] = stripQuotes(m[2]);
      inTrigger = false;
      continue;
    }
    if ((m = /^  ([a-z]+): ?(.*)$/.exec(line))) {
      if (!entry) throw new RegistryError(`第 ${no} 行：字段必须属于某个条目`);
      const key = m[1];
      const val = m[2];
      const allowed = section === 'gates' ? [...FIELDS, 'trigger'] : WAIVER_FIELDS;
      if (!allowed.includes(key)) throw new RegistryError(`第 ${no} 行：未知字段 \`${key}\`（允许：${allowed.join('/')}）`);
      if (key in entry) throw new RegistryError(`第 ${no} 行：字段 \`${key}\` 重复`);
      if (key === 'trigger') {
        if (val !== '') throw new RegistryError(`第 ${no} 行：trigger 必须是列表写法（\`trigger:\` 后接 \`  - 路径\`）`);
        entry.trigger = [];
        inTrigger = true;
        continue;
      }
      if (val === '') throw new RegistryError(`第 ${no} 行：字段 \`${key}\` 为空`);
      entry[key] = stripQuotes(val);
      inTrigger = false;
      continue;
    }
    if ((m = /^  - (.+)$/.exec(line))) {
      if (!inTrigger) throw new RegistryError(`第 ${no} 行：列表项只能出现在 trigger: 之后`);
      entry.trigger.push(stripQuotes(m[1]));
      continue;
    }
    throw new RegistryError(`第 ${no} 行：缩进或格式不合规`);
  }
  for (const k of ['gates', 'waivers']) if (!seen.has(k)) throw new RegistryError(`缺顶层 \`${k}:\``);
  return { gates, waivers };
}

function triggerToRegExp(pattern) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '*') {
      if (pattern[i + 1] === '*') { re += '.*'; i++; } else re += '[^/]*';
    } else re += ch.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function matchTrigger(patterns, path) {
  return patterns.some((p) => triggerToRegExp(p).test(path));
}

/** 校验登记；返回问题列表（空数组＝通过）。 */
export function validateRegistry(reg, { commandExists, fileExists, readmeText }) {
  const problems = [];
  const ids = new Set();
  for (const g of reg.gates) {
    const tag = `门禁 \`${g.id ?? `(第 ${g.__line} 行，缺 id)`}\``;
    for (const f of FIELDS) {
      const missing = f === 'trigger' ? !Array.isArray(g.trigger) || g.trigger.length === 0 : !g[f];
      if (missing) problems.push(`${tag}：缺字段 \`${f}\`${f === 'trigger' ? '（或为空列表）' : ''}`);
    }
    if (g.id) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.id)) problems.push(`${tag}：id 只允许小写连字符`);
      if (ids.has(g.id)) problems.push(`${tag}：id 重复`);
      ids.add(g.id);
    }
    if (g.tier && !TIERS.includes(g.tier)) problems.push(`${tag}：tier 只允许 ${TIERS.join('/')}`);
    for (const f of ['check', 'test']) {
      if (g[f] && !commandExists(g[f])) problems.push(`${tag}：\`${f}\` 命令不可用：${g[f]}`);
    }
    if (g.doc && !fileExists(g.doc)) problems.push(`${tag}：\`doc\` 文件不存在：${g.doc}`);
  }
  for (const w of reg.waivers) {
    const tag = `豁免（第 ${w.__line} 行）`;
    for (const f of WAIVER_FIELDS) if (!w[f]) problems.push(`${tag}：缺字段 \`${f}\``);
    if (w.gate && !ids.has(w.gate)) problems.push(`${tag}：gate \`${w.gate}\` 未登记`);
  }
  if (readmeText !== undefined) {
    const expected = renderReadme(reg);
    if (readmeText !== expected) problems.push('`gates/README.md` 与 `gates/gates.yaml` 不同源：运行 `node gates/run.mjs --generate-readme` 重新生成');
  }
  return problems;
}

export function renderReadme(reg) {
  const rows = reg.gates.map((g) => `| \`${g.id}\` | ${g.title ?? ''} | ${g.tier ?? ''} | ${(g.trigger ?? []).map((t) => `\`${t}\``).join('<br>')} | \`${g.check}\` | \`${g.test}\` | \`${g.doc}\` |`);
  const w = reg.waivers.length === 0
    ? '无'
    : ['| 门禁 | 路径 | 规则 | 理由 |', '|---|---|---|---|', ...reg.waivers.map((x) => `| \`${x.gate}\` | \`${x.path}\` | ${x.rule} | ${x.reason} |`)].join('\n');
  return `# gates/ 门禁表

> 本文件由 \`node gates/run.mjs --generate-readme\` 从 \`gates/gates.yaml\` 生成，**勿手改**；不同源由 \`--validate\` 拦。
> 运行器：\`node gates/run.mjs\`；说明文档：\`docs/engineering/gates.md\`。

| ID | 标题 | 档 | 触发面 | 命令 | 自测 | 说明 |
|---|---|---|---|---|---|---|
${rows.join('\n')}

## 豁免

${w}
`;
}

function findRoot() {
  if (process.env.GATES_ROOT) return resolve(process.env.GATES_ROOT);
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : process.cwd();
}

function commandExists(cmdLine) {
  const tok = cmdLine.trim().split(/\s+/)[0];
  if (tok.includes('/')) return existsSync(isAbsolute(tok) ? tok : resolve(findRoot(), tok));
  const r = spawnSync('sh', ['-c', 'command -v -- "$1" >/dev/null 2>&1', 'sh', tok]);
  return r.status === 0;
}

function fileExists(p) {
  try { return statSync(resolve(findRoot(), p)).isFile(); } catch { return false; }
}

function parseArgs(argv) {
  const sel = { mode: null, tier: null, gate: null };
  const modes = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--validate' || a === '--generate-readme' || a === '--staged') modes.push(a);
    else if (a === '--tier' || a === '--gate') {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new RegistryError(`${a} 缺参数`);
      if (a === '--tier') { sel.tier = v; modes.push(a); } else { sel.gate = v; modes.push(a); }
    } else if (a === '-h' || a === '--help') { console.log(USAGE); process.exit(0); }
    else throw new RegistryError(`未知参数：${a}`);
  }
  if (modes.length !== 1) throw new RegistryError(modes.length === 0 ? '必须指定一种选路' : `选路只能选一种（收到：${modes.join(' ')}）`);
  sel.mode = modes[0];
  if (sel.mode === '--tier' && !TIERS.includes(sel.tier)) throw new RegistryError(`tier 只允许 ${TIERS.join('/')}`);
  return sel;
}

function stagedFiles(root) {
  const r = spawnSync('git', ['diff', '--cached', '--name-only'], { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new RegistryError('读取暂存区失败：' + (r.stderr || '').trim());
  return r.stdout.split('\n').map((s) => s.trim()).filter(Boolean);
}

function tail(text, n) {
  const ls = text.split('\n').filter((l, i, a) => l !== '' || i < a.length - 1);
  return ls.slice(-n).join('\n');
}

function runGate(g, root, staged) {
  const started = Date.now();
  const logDir = process.env.GATES_LOG_DIR || join(root, '.piline', 'gate-logs');
  mkdirSync(logDir, { recursive: true });
  const logFile = join(logDir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${g.id}.log`);
  let out = '';
  let code;
  let spawnErr = null;
  try {
    const r = spawnSync('sh', ['-c', g.check], {
      cwd: root,
      /* 检查器不继承 git 的内部变量：本运行器会被 pre-commit 钩子调用，此时环境里带有 GIT_DIR（链接工作树里指向
         .git/worktrees/<名>）、GIT_INDEX_FILE 等；检查器里的测试若在临时目录 git init 并继承了 GIT_DIR，会把
         工作树管理目录重新初始化，git 随即把 core.bare=true 写进公共配置（2026-12-22 四次事故）。暂存面已在上面算好，
         经 GATES_STAGED_FILES 传入，检查器不需要这些变量。 */
      env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), GATES_ROOT: root, GATES_STAGED_FILES: staged.join('\n') },
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    out = `${r.stdout || ''}${r.stderr || ''}`;
    code = r.status === null ? 2 : r.status;
    if (r.error) { spawnErr = String(r.error); code = 2; }
  } catch (e) { spawnErr = String(e); code = 2; }
  appendFileSync(logFile, `$ ${g.check}\n${out}\n[exit ${code}]\n`);
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`[${code === 0 ? 'PASS' : 'FAIL'}] ${g.id} · ${g.title ?? ''} · rc=${code} · ${secs}s · 日志 ${logFile}`);
  if (spawnErr) console.log(`  启动失败：${spawnErr}`);
  // 失败不截流：点名行常在输出中段（如 esbuild 的 ERROR），全量打印；通过只打末尾读数
  console.log(tail(out, code === 0 ? 3 : Infinity).split('\n').map((l) => `  | ${l}`).join('\n'));
  return code;
}

function main() {
  const root = findRoot();
  const yamlPath = join(root, 'gates', 'gates.yaml');
  let reg;
  try {
    if (!existsSync(yamlPath)) throw new RegistryError(`登记文件不存在：${yamlPath}`);
    reg = parseRegistry(readFileSync(yamlPath, 'utf8'));
  } catch (e) {
    console.error(`[登记不可读] ${e.message}`);
    return 2;
  }
  let sel;
  try { sel = parseArgs(process.argv.slice(2)); } catch (e) {
    console.error(`[用法错误] ${e.message}\n${USAGE}`);
    return 2;
  }

  if (sel.mode === '--generate-readme') {
    writeFileSync(join(root, 'gates', 'README.md'), renderReadme(reg));
    console.log(`已生成 gates/README.md（${reg.gates.length} 条门禁，${reg.waivers.length} 条豁免）`);
    return 0;
  }

  if (sel.mode === '--validate') {
    const readmePath = join(root, 'gates', 'README.md');
    if (!existsSync(readmePath)) { console.error('[validate FAIL] gates/README.md 不存在：先运行 --generate-readme'); return 2; }
    const problems = validateRegistry(reg, {
      commandExists,
      fileExists,
      readmeText: readFileSync(readmePath, 'utf8'),
    });
    if (problems.length) {
      for (const p of problems) console.error(`[validate FAIL] ${p}`);
      console.error(`validate：${problems.length} 个问题`);
      return 2;
    }
    console.log(`validate OK · gates=${reg.gates.length} waivers=${reg.waivers.length}`);
    return 0;
  }

  // 选路
  let selected;
  let staged = [];
  try {
    if (sel.mode === '--staged') {
      staged = stagedFiles(root);
      if (staged.length === 0) { console.error('[空过] 暂存区没有任何路径：没有可检查的改动'); return 2; }
      selected = reg.gates.filter((g) => g.tier === 'commit' && matchTrigger(g.trigger, staged));
      if (selected.length === 0) { console.error(`[空过] 暂存路径未命中任何门禁触发面：${staged.join(', ')}`); return 2; }
      console.log(`选路 --staged：暂存 ${staged.length} 个路径，命中 ${selected.length}/${reg.gates.length} 条`);
    } else if (sel.mode === '--tier') {
      const rank = { commit: 0, push: 1, release: 2 };
      selected = reg.gates.filter((g) => rank[g.tier] <= rank[sel.tier]);
      if (selected.length === 0) { console.error(`[空过] 档 \`${sel.tier}\` 下没有登记任何门禁`); return 2; }
      console.log(`选路 --tier ${sel.tier}（含更低档）：${selected.length}/${reg.gates.length} 条`);
    } else {
      selected = reg.gates.filter((g) => g.id === sel.gate);
      if (selected.length === 0) { console.error(`[空过] 未登记的门禁 id：\`${sel.gate}\`（已登记：${reg.gates.map((g) => g.id).join(', ')}）`); return 2; }
      console.log(`选路 --gate ${sel.gate}：1/${reg.gates.length} 条`);
    }
  } catch (e) { console.error(`[用法错误] ${e.message}`); return 2; }

  const failed = [];
  for (const g of selected) {
    const code = runGate(g, root, staged);
    if (code !== 0) { failed.push(g.id); break; } // 失败即停：后续门禁多数依赖前序产物
  }
  const ran = failed.length ? selected.findIndex((g) => g.id === failed[0]) + 1 : selected.length;
  console.log(`汇总：${ran}/${selected.length} 已跑，${ran - failed.length} PASS，${failed.length} FAIL${failed.length ? `（${failed.join(', ')}）` : ''}`);
  return failed.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
