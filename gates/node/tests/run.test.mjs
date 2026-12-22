// 运行器 gates/run.mjs 自测：正例、反例、空过。夹具为临时目录里的假登记表（check 为 exit N）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RUN = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'run.mjs');
const GATE = (id, check, trigger = '**') => [
  `- id: ${id}`,
  `  title: fixture ${id}`,
  '  tier: commit',
  '  trigger:',
  `  - '${trigger}'`,
  `  check: ${check}`,
  `  test: ${check}`,
  '  doc: doc.md',
].join('\n');

function fixture(yaml, { readme = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'gates-fixture-'));
  mkdirSync(join(dir, 'gates'));
  writeFileSync(join(dir, 'gates', 'gates.yaml'), yaml);
  writeFileSync(join(dir, 'doc.md'), '# doc\n');
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 't@t');
  git('config', 'user.name', 't');
  const run = (args) => spawnSync(process.execPath, [RUN, ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, GATES_ROOT: dir, GATES_LOG_DIR: join(dir, 'gate-logs') },
  });
  if (readme) {
    const g = run(['--generate-readme']);
    assert.equal(g.status, 0, `夹具生成 README 失败：${g.stderr}`);
  }
  return { dir, run, git };
}

const OK_YAML = `gates:\n${GATE('ok-a', 'exit 0')}\n${GATE('ok-b', 'exit 0')}\nwaivers: []\n`;

test('正例：全部 exit 0 → 退出 0，逐条 PASS', () => {
  const f = fixture(OK_YAML);
  const r = f.run(['--tier', 'commit']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\[PASS\] ok-a/);
  assert.match(r.stdout, /\[PASS\] ok-b/);
  assert.match(r.stdout, /2\/2 已跑，2 PASS，0 FAIL/);
});

test('选路：--tier 累积——commit 只跑 commit 档，push 包含 commit 档', () => {
  const f = fixture(`gates:\n${GATE('fast', 'exit 0')}\n- id: slow\n  title: fixture slow\n  tier: push\n  trigger:\n  - '**'\n  check: exit 0\n  test: exit 0\n  doc: doc.md\nwaivers: []\n`);
  const c = f.run(['--tier', 'commit']);
  assert.equal(c.status, 0, c.stdout + c.stderr);
  assert.match(c.stdout, /\[PASS\] fast/);
  assert.doesNotMatch(c.stdout, /\[(PASS|FAIL)\] slow/);
  assert.match(c.stdout, /1\/1 已跑/);
  const p = f.run(['--tier', 'push']);
  assert.equal(p.status, 0, p.stdout + p.stderr);
  assert.match(p.stdout, /\[PASS\] fast/);
  assert.match(p.stdout, /\[PASS\] slow/);
  assert.match(p.stdout, /2\/2 已跑/);
});

test('正例：按登记顺序执行，并注入 GATES_ROOT', () => {
  const f = fixture(`gates:\n${GATE('probe-env', 'echo "root=$GATES_ROOT staged=[$GATES_STAGED_FILES]"')}\nwaivers: []\n`);
  const r = f.run(['--gate', 'probe-env']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, new RegExp(`root=${f.dir} staged=\\[\\]`));
});

test('反例：一条 exit 1 → 退出 1，点名 id，失败即停', () => {
  const f = fixture(`gates:\n${GATE('ok-a', 'exit 0')}\n${GATE('bad-gate', 'echo boom; exit 1')}\n${GATE('never-run', 'exit 0')}\nwaivers: []\n`);
  const r = f.run(['--tier', 'commit']);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /\[FAIL\] bad-gate/);
  assert.match(r.stdout, /boom/);
  assert.doesNotMatch(r.stdout, /\[(PASS|FAIL)\] never-run/);
  assert.match(r.stdout, /2\/3 已跑，1 PASS，1 FAIL（bad-gate）/);
});

test('反例：缺字段 → --validate 退出 2，点名 id 与字段', () => {
  const f = fixture(`gates:\n- id: no-test\n  title: x\n  tier: commit\n  trigger:\n  - '**'\n  check: exit 0\n  doc: doc.md\nwaivers: []\n`);
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /门禁 `no-test`：缺字段 `test`/);
});

test('反例：语法不合规（三空格缩进）→ 退出 2 并带行号', () => {
  const f = fixture(`gates:\n- id: bad-indent\n   title: x\nwaivers: []\n`, { readme: false });
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /第 3 行/);
});

test('反例：未知字段与非法 tier → --validate 退出 2', () => {
  const f = fixture(`gates:\n- id: odd\n  title: x\n  tier: daily\n  trigger:\n  - '**'\n  check: exit 0\n  test: exit 0\n  doc: doc.md\n  extra: 1\nwaivers: []\n`, { readme: false });
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /未知字段 `extra`/);
});

test('反例：check 命令不存在 / doc 文件不存在 → --validate 退出 2', () => {
  const f = fixture(`gates:\n- id: dangling\n  title: x\n  tier: commit\n  trigger:\n  - '**'\n  check: no-such-bin-xyz --flag\n  test: exit 0\n  doc: missing.md\nwaivers: []\n`);
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /`check` 命令不可用：no-such-bin-xyz --flag/);
  assert.match(r.stderr, /`doc` 文件不存在：missing\.md/);
});

test('反例：README 与 yaml 不同源 → --validate 退出 2；重新生成后 0', () => {
  const f = fixture(OK_YAML);
  appendFileSync(join(f.dir, 'gates', 'README.md'), '手改一行\n');
  const bad = f.run(['--validate']);
  assert.equal(bad.status, 2, bad.stdout + bad.stderr);
  assert.match(bad.stderr, /不同源/);
  const gen = f.run(['--generate-readme']);
  assert.equal(gen.status, 0, gen.stderr);
  assert.equal(f.run(['--validate']).status, 0);
});

test('反例：豁免缺 reason、指向未登记门禁 → --validate 退出 2', () => {
  const f = fixture(`gates:\n${GATE('ok-a', 'exit 0')}\nwaivers:\n- gate: nope\n  path: src/**\n  rule: something\n`);
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /豁免（第 11 行）：缺字段 `reason`/);
  assert.match(r.stderr, /gate `nope` 未登记/);
});

test('空过：--staged 无暂存路径 → 退出 2，明示「没有可检查的改动」', () => {
  const f = fixture(OK_YAML);
  f.git('add', '-A');
  f.git('commit', '-qm', 'init');
  const r = f.run(['--staged']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /\[空过\].*暂存区没有任何路径/);
});

test('空过：--staged 有暂存但未命中触发面 → 非 0，明示未命中', () => {
  const f = fixture(`gates:\n${GATE('docs-only', 'exit 0', 'docs/**')}\nwaivers: []\n`);
  f.git('add', '-A');
  f.git('commit', '-qm', 'init');
  writeFileSync(join(f.dir, 'src.ts'), 'export const a = 1;\n');
  f.git('add', 'src.ts');
  const r = f.run(['--staged']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /未命中任何门禁触发面：src\.ts/);
});

test('空过：--gate 指向不存在的 id → 退出 2，列出已登记 id', () => {
  const f = fixture(OK_YAML);
  const r = f.run(['--gate', 'ghost']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /未登记的门禁 id：`ghost`（已登记：ok-a, ok-b）/);
});

test('选路：trigger 匹配——`**` 全命中、`dir/**` 只命中目录下、`*.ext` 命中后缀', () => {
  const f = fixture(`gates:\n${GATE('all', 'exit 0')}\n${GATE('docs', 'exit 0', 'docs/**')}\n${GATE('css', 'exit 0', '*.css')}\nwaivers: []\n`);
  f.git('add', '-A');
  f.git('commit', '-qm', 'init');
  mkdirSync(join(f.dir, "docs"));
  writeFileSync(join(f.dir, "docs", "x.md"), "x\n");
  f.git("add", "docs/x.md");
  const r = f.run(['--staged']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /暂存 1 个路径，命中 2\/3 条/);
  assert.match(r.stdout, /\[PASS\] all/);
  assert.match(r.stdout, /\[PASS\] docs/);
  assert.doesNotMatch(r.stdout, /\[(PASS|FAIL)\] css/);
});

test('用法错误：无选路、多选路、未知参数、非法 tier → 退出 2', () => {
  const f = fixture(OK_YAML);
  for (const args of [[], ['--staged', '--tier', 'commit'], ['--bogus'], ['--tier', 'daily'], ['--tier'], ['--gate']]) {
    const r = f.run(args);
    assert.equal(r.status, 2, `${args.join(' ')}\n${r.stdout}${r.stderr}`);
    assert.match(r.stderr, /\[用法错误\]/);
  }
});

test('登记不可读：文件缺失 → 退出 2', () => {
  const f = fixture(OK_YAML);
  writeFileSync(join(f.dir, 'gates', 'gates.yaml'), 'gates:\n- id: x\n  title: a: b\n');
  const r = f.run(['--validate']);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /\[登记不可读\]/);
});

test('generate-readme：输出含全部 id 与豁免表', () => {
  const f = fixture(OK_YAML, { readme: false });
  const r = f.run(['--generate-readme']);
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(join(f.dir, 'gates', 'README.md'), 'utf8');
  assert.match(text, /`ok-a`/);
  assert.match(text, /`ok-b`/);
  assert.match(text, /## 豁免\n\n无/);
});
