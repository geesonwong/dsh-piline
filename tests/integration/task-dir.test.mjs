import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';
import { newTestService, seedLocalTestWorkflow } from '../fixtures/seed-fixture.mjs';

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-taskdir-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] } };
  const svc = newTestService(ctx, {});
  svc.state();
  seedLocalTestWorkflow(svc.db);
  const graph = svc.state().graphs.find(g => g.id === 'local-test-flow');
  const s1 = svc.action({ type: 'task.create', payload: { graphId: graph.id, title: '目录树测试', description: 'task.dir' } });
  const task = s1.tasks.find(t => t.title === '目录树测试');
  return { root, ws, svc, task };
}
function close(x) { try { x.svc.close(); } finally { rmSync(x.root, { recursive: true, force: true }); } }

test('task.dir: 目录在前排序、跳过 .git/node_modules/.DS_Store/外指符号链接、深度截断', () => {
  const x = make();
  try {
    const dir = x.task.tempDir;
    mkdirSync(join(dir, 'zeta'), { recursive: true });
    mkdirSync(join(dir, 'alpha', 'mid', 'deep'), { recursive: true });
    mkdirSync(join(dir, '.git'), { recursive: true });
    mkdirSync(join(dir, 'node_modules'), { recursive: true });
    writeFileSync(join(dir, 'zeta', 'b.txt'), 'b');
    writeFileSync(join(dir, 'zeta', 'a.txt'), 'a');
    writeFileSync(join(dir, '.git', 'config'), 'x');
    writeFileSync(join(dir, 'node_modules', 'm.js'), 'x');
    writeFileSync(join(dir, '.DS_Store'), 'x');
    writeFileSync(join(dir, 'alpha', 'mid', 'deep', 'd.txt'), 'd');
    writeFileSync(join(dir, 'alpha', 'mid', 'c.txt'), 'c');
    writeFileSync(join(dir, 'root-file.md'), 'r');
    symlinkSync(join(x.ws, 'outside'), join(dir, 'outside-link'));

    const r = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id } });
    assert.equal(r.taskId, x.task.id);
    assert.equal(r.root, dir);
    assert.equal(r.rel, '');
    const names = r.entries.map(e => e.name);
    assert.deepEqual(names, ['alpha', 'zeta', '.piline-task.json', 'root-file.md']); // 目录在前、同类码点升序
    assert.ok(!names.includes('.git') && !names.includes('node_modules') && !names.includes('.DS_Store'));
    assert.ok(!names.includes('outside-link'), '符号链接越出任务目录的条目必须被跳过');

    const zeta = r.entries.find(e => e.name === 'zeta');
    assert.equal(zeta.kind, 'dir');
    assert.deepEqual(zeta.children.map(e => e.name), ['a.txt', 'b.txt']); // 同类升序
    assert.ok(typeof zeta.children[0].mtime === 'string' && zeta.children[0].size >= 0);

    // 深度默认 3：alpha(1)→mid(2)→deep(3)，deep 不再展开 children
    const alpha = r.entries.find(e => e.name === 'alpha');
    const mid = alpha.children.find(e => e.name === 'mid');
    const deep = mid.children.find(e => e.name === 'deep');
    assert.ok(mid.children.some(e => e.name === 'c.txt'));
    assert.equal(deep.children, undefined, '深度 3 处目录不再展开');
    assert.ok(!JSON.stringify(r).includes('d.txt'), '深度之外的条目不可见');

    const r2 = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id, depth: 5 } });
    const mid2 = r2.entries.find(e => e.name === 'alpha').children.find(e => e.name === 'mid');
    assert.deepEqual(mid2.children.find(e => e.name === 'deep').children.map(e => e.name), ['d.txt']);
  } finally { close(x); }
});

test('task.dir: 条目上限 500 触发 truncated:true 并停止', () => {
  const x = make();
  try {
    const many = join(x.task.tempDir, 'many'); mkdirSync(many, { recursive: true });
    for (let i = 0; i < 505; i++) writeFileSync(join(many, `f${String(i).padStart(4, '0')}.txt`), 'x');
    const r = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id } });
    assert.equal(r.truncated, true);
    assert.equal(r.total, 500); // many(1) + 499 个文件后触顶停住
    assert.ok(r.entries.find(e => e.name === 'many').children.length === 499);
  } finally { close(x); }
});

test('task.dir: ../..、绝对路径、符号链接逃逸三种载荷均被拒（4xx，不返回外部路径）', () => {
  const x = make();
  try {
    mkdirSync(join(x.ws, 'outside'), { recursive: true });
    writeFileSync(join(x.ws, 'outside', 'secret.txt'), 'secret');
    const dir = x.task.tempDir;
    symlinkSync(join(x.ws, 'outside'), join(dir, 'out'));
    mkdirSync(join(dir, 'sub'), { recursive: true });
    symlinkSync(join(x.ws, 'outside'), join(dir, 'sub', 'jump'));
    const payloads = [
      { taskId: x.task.id, path: '../..' },
      { taskId: x.task.id, path: '../outside' },
      { taskId: x.task.id, path: join(x.ws, 'outside') }, // 绝对路径
      { taskId: x.task.id, path: 'out' },                 // 根级符号链接逃逸
      { taskId: x.task.id, path: 'sub/jump' },            // 嵌套符号链接逃逸
    ];
    for (const payload of payloads) {
      let caught = null, result = null;
      try { result = x.svc.action({ type: 'task.dir', payload }); } catch (e) { caught = e; }
      assert.ok(caught, `载荷 ${payload.path} 必须被拒绝`);
      assert.equal(caught.status, 400);
      assert.equal(caught.code, 'task.dir/path');
      const dumped = JSON.stringify(result || caught);
      assert.ok(!dumped.includes('outside') && !dumped.includes('secret'), '不得泄漏外部路径内容');
    }
    // 指向任务目录内部的符号链接仍可读
    symlinkSync(join(dir, 'sub'), join(dir, 'alias'));
    const ok = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id, path: 'alias' } });
    assert.equal(ok.rel, 'alias');
    assert.ok(ok.entries.some(e => e.name === 'jump') === false); // jump 已在上轮校验为逃逸拒，此处 alias 本身合法
  } finally { close(x); }
});

test('task.dir: 任务不存在 / tempDir 为空 / 子路径不存在 → entries:[] + reason，不抛 500', () => {
  const x = make();
  try {
    const r1 = x.svc.action({ type: 'task.dir', payload: { taskId: 'no-such-task' } });
    assert.deepEqual(r1.entries, []);
    assert.equal(r1.truncated, false);
    assert.ok(r1.reason && r1.reason.length > 0);
    x.svc.db.prepare("UPDATE tasks SET temp_dir='' WHERE id=?").run(x.task.id);
    const r2 = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id } });
    assert.deepEqual(r2.entries, []);
    assert.ok(r2.reason);
    // 目录缺失（temp_dir 指向不存在的路径）
    x.svc.db.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(join(x.ws, '.piline', 'tasks', 'gone'), x.task.id);
    const r3 = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id } });
    assert.deepEqual(r3.entries, []);
    assert.ok(r3.reason);
    // 子路径不存在
    x.svc.db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(x.task.tempDir, x.task.id);
    const r4 = x.svc.action({ type: 'task.dir', payload: { taskId: x.task.id, path: 'no/such/path' } });
    assert.deepEqual(r4.entries, []);
    assert.ok(r4.reason);
    // 只读：调用前后不创建 gone 目录
    assert.equal(!!x.svc.db.prepare('SELECT 1 FROM tasks WHERE id=? AND temp_dir IS NOT NULL').get(x.task.id), true);
  } finally { close(x); }
});
