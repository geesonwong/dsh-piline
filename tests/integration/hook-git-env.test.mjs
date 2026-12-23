// 提交钩子的 git 环境隔离守卫（2026-12-22）：git 调 pre-commit 时导出 GIT_DIR / GIT_INDEX_FILE 等内部变量，
// 链接工作树里 GIT_DIR 指向 .git/worktrees/<名>。钩子里跑的全量测试若在临时目录 git init 且继承了 GIT_DIR，
// 就会重新初始化工作树管理目录，git 随即把 core.bare=true 写进公共配置，主检出变成「裸库」。
// 两层防线各一条断言：① 钩子在执行运行器前清掉 GIT_* 内部变量；② 自建仓库的测试在带 GIT_DIR 的环境下也不改目标库。
// 依据：AGENTS.md §4（钩子）与 docs/engineering/gates.md「提交钩子」。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// 子进程环境：清掉 git 的 GIT_* 内部变量；另清 NODE_TEST_CONTEXT——经 `node --test` 运行本文件时它会被带进子进程，
// 让子进程里的 `node --test` 不执行用例就返回 0，守卫会假绿（2026-12-22 写守卫时实测踩到）。
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && k !== 'NODE_TEST_CONTEXT'));
const poisonedEnv = (admin) => ({ ...cleanEnv, GIT_DIR: admin, GIT_INDEX_FILE: join(admin, 'index'), GIT_PREFIX: '' });
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env: cleanEnv, encoding: 'utf8' }).trim();

test('钩子在执行运行器前清掉 git 导出的内部变量（GIT_DIR 等）', () => {
  const hook = readFileSync(join(ROOT, 'gates', 'githooks', 'pre-commit'), 'utf8');
  const unsetAt = hook.indexOf('unset GIT_DIR');
  assert.ok(unsetAt > 0, 'pre-commit 必须包含 unset GIT_DIR …');
  for (const v of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_PREFIX']) assert.ok(new RegExp(`unset [^\\n]*\\b${v}\\b`).test(hook), `pre-commit 未清掉 ${v}`);
  assert.ok(!/unset [^\n]*\bGIT_INDEX_FILE\b/.test(hook), 'pre-commit 不能清掉 GIT_INDEX_FILE：运行器靠它用 git diff --cached 算暂存面，清了会判「空过」');
  const execAt = hook.search(/^\s*exec node /m);
  assert.ok(execAt > unsetAt, 'unset 必须写在 exec node 之前');
});

test('运行器启动检查器时不传 git 的内部变量（GIT_*），暂存面经 GATES_STAGED_FILES 给出', () => {
  const runner = readFileSync(join(ROOT, 'gates', 'run.mjs'), 'utf8');
  assert.match(runner, /env: \{ \.\.\.Object\.fromEntries\(Object\.entries\(process\.env\)\.filter\(\(\[k\]\) => !k\.startsWith\('GIT_'\)\)\), GATES_ROOT:/, 'run.mjs 启动检查器的 env 必须过滤掉 GIT_* 并带 GATES_ROOT');
});

test('带 GIT_DIR（指向工作树管理目录）的环境下跑自建仓库的测试，目标库 core.bare 保持 false', () => {
  const base = mkdtempSync(join(tmpdir(), 'piline-hookenv-'));
  try {
    const main = join(base, 'main.git');
    git(base, 'init', '-q', main);
    git(main, 'config', 'user.email', 't@t'); git(main, 'config', 'user.name', 't');
    writeFileSync(join(main, 'a.txt'), 'a\n');
    git(main, 'add', 'a.txt'); git(main, 'commit', '-qm', 'init');
    const wt = join(base, 'wt');
    git(main, 'worktree', 'add', '-q', wt, '-b', 'probe');
    const admin = join(main, '.git', 'worktrees', 'wt');
    assert.equal(git(main, 'config', 'core.bare'), 'false', '前置：主库不是裸库');

    const r = spawnSync(process.execPath, ['--test', join(ROOT, 'tests', 'integration', 'wave0-regression.test.mjs')], { cwd: wt, env: poisonedEnv(admin), encoding: 'utf8' });
    assert.equal(r.status, 0, `wave0-regression 应全绿\n${r.stdout.slice(-800)}\n${r.stderr.slice(-400)}`);
    assert.match(r.stdout, /ℹ pass [1-9]/, '子进程必须真的跑了用例（pass ≥ 1），否则本守卫是假绿');
    assert.equal(git(main, 'config', 'core.bare'), 'false', 'core.bare 被写成了 true：测试里的 git init 继承了 GIT_DIR');
  } finally { rmSync(base, { recursive: true, force: true }); }
});
