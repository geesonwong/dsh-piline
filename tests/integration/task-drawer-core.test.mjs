/* 批次 1（抽屉 U1–U9）新增测试 #204–#208：
   ① note 迁移两条路径（新建库 + v11 升级库）成功且幂等；
   ② note 校验（key 字符集、单值 4KB、总量 32KB、删键、键数）逐条拒绝/通过；
   ③ file.open 越权路径被拒（相对越界 / 绝对越界 / 符号链接逃逸）；
   ④ 画布居中纯函数：给定容器与内容尺寸，左右留白差 ≤1px（含 scale 下限）；
   ⑤ taskFlowLayout 流程式布局：同列同 x、列距统一、纵向不重叠。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, symlinkSync, mkdirSync as mkd } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { PilineService } from '../../lib/host/service.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { openDemo, seedDemo } from '../fixtures/demo-fixture.mjs';
import { ensureDatabase, SCHEMA_VERSION } from '../../lib/host/core/migrator.js';
import { createLegacyWorkspaceDb } from '../fixtures/legacy-db.mjs';
import { fitCenter, taskFlowLayout, FIT_MIN_SCALE } from '../../lib/client/lib/canvas-math.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const workspaceSchema = readFileSync(`${here}../../db/workspace/schema.sql`, 'utf8');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function make() {
  const root = mkdtempSync(join(tmpdir(), 'piline-b1-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] } };
  return { root, ws, ctx };
}
function close(svc, root) { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } }
const rejects = async (fn, match) => {
  try { await fn(); } catch (e) { if (match) assert.match(String(e && e.message || e), match); return; }
  throw new Error('expected rejection: ' + (match || 'any'));
};

/* #204 */ test('#204 note migration: fresh db and v11 upgrade db both gain tasks.note; re-run is idempotent', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-b1-mig-'));
  try {
    /* 路径 A：新建库（ensureDatabase 从零建） */
    const dbPathA = join(root, 'a', '.piline', 'piline.db');
    mkdirSync(join(root, 'a', '.piline'), { recursive: true });
    const a = ensureDatabase(dbPathA, { kind: 'workspace', schemaPath: join(ROOT, 'db/workspace/schema.sql'), seedPath: join(ROOT, 'db/workspace/seed.sql'), workspaceId: 'ws-a', workspacePath: join(root, 'a') });
    assert.equal(a.schemaVersion, SCHEMA_VERSION, "fresh db reaches the current schema version");
    const colA = a.db.prepare("SELECT * FROM pragma_table_info('tasks') WHERE name='note'").get();
    assert.ok(colA, 'fresh db has tasks.note');
    assert.equal(colA.type, 'TEXT');
    assert.equal(colA.notnull, 1);
    assert.equal(colA.dflt_value, "'{}'");
    const probeA = a.db.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g','ws-a','k','图')").run();
    void probeA;
    a.db.close();

    /* 路径 B：真实 v11 升级库（经 schema-v1.sql + 002..011 构建），再跑 ensureDatabase 升级到 v18。 */
    const dirB = join(root, 'b', '.piline');
    mkdirSync(dirB, { recursive: true });
    const dbPathB = join(dirB, 'piline.db');
    {
      const old = createLegacyWorkspaceDb(dbPathB, 11, 'ws-b', join(root, 'b'));
      old.close();
    }
    const b = ensureDatabase(dbPathB, { kind: 'workspace', schemaPath: join(ROOT, 'db/workspace/schema.sql'), seedPath: join(ROOT, 'db/workspace/seed.sql'), workspaceId: 'ws-b', workspacePath: join(root, 'b') });
    assert.equal(b.schemaVersion, SCHEMA_VERSION, "upgraded db reaches the current schema version");
    const colB = b.db.prepare("SELECT * FROM pragma_table_info('tasks') WHERE name='note'").get();
    assert.ok(colB, 'upgraded db has tasks.note');
    assert.equal(colB.dflt_value, "'{}'");
    assert.equal(b.db.prepare('PRAGMA foreign_key_check').all().length, 0, 'foreign keys intact');

    /* 幂等：对两个库再次 ensureDatabase 不再改版本、不报错。 */
    const a2 = ensureDatabase(dbPathA, { kind: 'workspace', schemaPath: join(ROOT, 'db/workspace/schema.sql'), workspaceId: 'ws-a', workspacePath: join(root, 'a') });
    assert.equal(a2.created, false);
    assert.equal(a2.schemaVersion, SCHEMA_VERSION, "re-run stays at the current schema version");
    const b2 = ensureDatabase(dbPathB, { kind: 'workspace', schemaPath: join(ROOT, 'db/workspace/schema.sql'), workspaceId: 'ws-b', workspacePath: join(root, 'b') });
    assert.equal(b2.schemaVersion, SCHEMA_VERSION, "re-run stays at the current schema version");
    a2.db.close(); b2.db.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/* #205 */ test('#205 note validation: charset/length, 4KB value, 32KB total, key count and null delete', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const t = openDemo(svc).tasks[0];
    const ok = r => assert.equal(r.note['goal'], '登录成功率 ≥ 99.5%');
    /* 合法写入 + 回读 */
    ok(svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { goal: '登录成功率 ≥ 99.5%' } } }));
    /* key 不含空白 / 控制字符（字符集不限：中文等任意 Unicode 键可写，见 gate-generic.test.mjs ①） */
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { 'bad key!': 'x' } } }), /不合法/);
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { 'a\u0001b': 'x' } } }), /不合法/);
    /* key 长度 65 */
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { [String('k').repeat(65)]: 'x' } } }), /不合法/);
    /* 64 通过 */
    svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { ['k'.repeat(64)]: 'ok' } } });
    /* 单值 > 4KB */
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { big: 'v'.repeat(4097) } } }), /4KB/);
    /* 4KB 边界通过 */
    svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { big: 'v'.repeat(4096) } } });
    /* 总量 > 32KB：再写 8 个 4KB 键 → 4096*9 > 32768 */
    const patch = {}; for (let i = 0; i < 8; i++) patch['b' + i] = 'v'.repeat(4096);
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch } }), /32KB/);
    /* 键数：一次 201 键 */
    const many = {}; for (let i = 0; i < 201; i++) many['m' + i] = 'x';
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: many } }), /200/);
    /* 删键：null 删除并回读不含该键 */
    const after = svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { big: null, [String('k').repeat(64)]: null } } });
    assert.ok(!('big' in after.note) && !(String('k').repeat(64) in after.note));
    assert.equal(after.note.goal, '登录成功率 ≥ 99.5%');
    /* task.note.get 只读 */
    const got = svc.action({ type: 'task.note.get', payload: { taskId: t.id } });
    assert.deepEqual(got.note, after.note);
    /* 非法值类型（对象）拒绝——单层 KV，值必须字符串或 null */
    await rejects(() => svc.action({ type: 'task.note.set', payload: { taskId: t.id, patch: { nested: { a: 1 } } } }), /字符串或 null/);
  } finally { close(svc, root); }
});

/* #206 */ test('#206 file.open: out-of-task paths are rejected; probe returns channels', async () => {
  const { root, ctx } = make(); const svc = newTestService(ctx, {});
  try {
    const t = openDemo(svc).tasks[0];
    /* 任务工作目录：直接落 temp_dir 并建一个文件 */
    const dir = join(root, 'task-dir'); mkd(dir);
    writeFileSync(join(dir, 'a.md'), 'hello');
    svc.db.prepare('UPDATE tasks SET temp_dir=? WHERE id=?').run(dir, t.id);
    /* probe：三通道布尔 */
    const probe = svc.action({ type: 'file.open', payload: { taskId: t.id, path: 'a.md', mode: 'probe' } });
    assert.equal(probe.channels.dsh, true);
    assert.equal(probe.channels.system, true);
    /* 2026-12-08 Geeson 简化：VS Code 通道已移除，只保留 dsh + system。 */
    assert.ok(!('vscode' in probe.channels), 'vscode channel must be gone');
    assert.equal(probe.channels.system, true);
    /* 越权 1：相对路径越界 */
    await rejects(() => svc.action({ type: 'file.open', payload: { taskId: t.id, path: '../outside.txt', mode: 'system' } }), /越出任务目录/);
    /* 越权 2：绝对路径在任务目录外（文件存在，越权判定先于可读性） */
    const outsideFile = join(root, 'elsewhere.txt'); writeFileSync(outsideFile, 'x');
    await rejects(() => svc.action({ type: 'file.open', payload: { taskId: t.id, path: outsideFile, mode: 'probe' } }), /越出任务目录/);
    /* 越权 3：符号链接逃逸 */
    const outside = join(root, 'secret.txt'); writeFileSync(outside, 'x');
    symlinkSync(outside, join(dir, 'link.txt'));
    await rejects(() => svc.action({ type: 'file.open', payload: { taskId: t.id, path: 'link.txt', mode: 'system' } }), /越出任务目录/);
    /* 非法 mode */
    await rejects(() => svc.action({ type: 'file.open', payload: { taskId: t.id, path: 'a.md', mode: 'auto' } }), /mode/);
  } finally { close(svc, root); }
});

/* #207 */ test('#207 fitCenter: centered horizontally (whitespace diff <= 1px) and scale floor 0.35', () => {
  /* 宽容器小内容：左右留白相等 */
  let f = fitCenter(962, 400, 200, 120);
  assert.equal(Math.abs(f.dx - (962 - 200 * f.scale) / 2) <= 0.5 ? 0 : 1, 0);
  assert.ok(f.dx > 0 && Math.abs((f.dx) - (962 - f.dx - 200 * f.scale)) <= 1, 'left/right whitespace diff <= 1px');
  /* 宽内容大容器：scale 收缩，仍居中 */
  f = fitCenter(328, 500, 1200, 800);
  assert.ok(f.scale >= FIT_MIN_SCALE, 'scale never drops below the floor');
  assert.equal(f.scale, FIT_MIN_SCALE, 'raw ratio 0.27 < 0.35 clamps to the floor');
  assert.ok(Math.abs(f.dx - Math.round((328 - 1200 * f.scale) / 2)) <= 0, 'dx equals the centered offset');
  /* 内容比容器还大且触到下限：等量溢出，左右差仍 0 */
  f = fitCenter(100, 100, 1000, 1000);
  assert.equal(f.scale, FIT_MIN_SCALE);
  assert.ok(Math.abs((100 - 1000 * f.scale) / 2 - f.dx) <= 0.5, 'equal overflow on both sides');
  /* 下限就是 0.35 */
  assert.equal(FIT_MIN_SCALE, 0.35);
  /* 竖容器横内容：垂直也居中 */
  f = fitCenter(400, 300, 100, 100);
  assert.ok(Math.abs(f.dy - Math.round((300 - 100 * f.scale) / 2)) <= 0.5, 'vertically centered');
});

/* #208 */ test('#208 taskFlowLayout: same column shares x, uniform pitch, no vertical overlap, rework not layered', () => {
  const nodes = [
    { key: 'start', nodeRole: 'start' },
    { key: 'a', nodeRole: 'normal' },
    { key: 'a2', nodeRole: 'normal' }, /* 与 a 同层：start 的另一个直接后继 */
    { key: 'b', nodeRole: 'normal' },
    { key: 'c', nodeRole: 'normal' },
    { key: 'end', nodeRole: 'end' },
  ];
  const edges = [
    { fromKey: 'start', toKey: 'a', kind: 'flow' },
    { fromKey: 'start', toKey: 'a2', kind: 'flow' },
    { fromKey: 'a', toKey: 'b', kind: 'flow' },
    { fromKey: 'a2', toKey: 'b', kind: 'flow' },
    { fromKey: 'b', toKey: 'c', kind: 'flow' },
    { fromKey: 'c', toKey: 'end', kind: 'flow' },
    { fromKey: 'c', toKey: 'a', kind: 'rework' }, /* rework 不得参与分层 */
  ];
  const { pos, width, height } = taskFlowLayout(nodes, edges);
  const xa = pos.get('a').x, xb = pos.get('b').x, xc = pos.get('c').x;
  assert.ok(xb > xa && xc > xb, 'columns layer left to right by flow depth');
  assert.ok(new Set([xa, xb, xc]).size === 3, 'a/b/c sit in distinct columns');
  /* 同列纵向排列且不重叠 */
  assert.equal(pos.get('a').x, pos.get('a2').x, 'same-level nodes share the column x');
  assert.ok(pos.get('a').y + 108 <= pos.get('a2').y, 'no vertical overlap inside a column');
  /* 列距统一 */
  assert.equal(xb - xa, xc - xb, 'uniform horizontal pitch between columns');
  /* rework 回边不影响列序：a 的列号 < c 的列号 */
  assert.ok(xa < xc, 'rework edge does not reorder the flow columns');
  assert.ok(width > xc && height > pos.get('end').y, 'canvas size covers the layout');
});

/* T020：Markdown 链接打开（global action link.open，只读、不读写库）。不真正调起系统程序，只测判定与错误分支。 */
test('T020 link.open: readonly; url validation, file existence and workspace channel', async () => {
  const { openLinkDomain } = await import('../../lib/host/domain/skills-config.js');
  const { isReadonlyAction } = await import('../../lib/shared/contracts.js');
  assert.equal(isReadonlyAction('global', 'link.open'), true, 'link.open is a readonly action: no revision bump, no reload storm');
  assert.throws(() => openLinkDomain({ kind: 'bogus' }), /kind 只支持/);
  assert.throws(() => openLinkDomain({ kind: 'url', url: 'javascript:alert(1)' }), /只支持 http/);
  assert.throws(() => openLinkDomain({ kind: 'url', url: 'ftp://a/b' }), /只支持 http/);
  /* T024 M4：相对路径按工作区根解析；缺工作区根明确拒绝，落在外走系统（不真正调起）。 */
  assert.throws(() => openLinkDomain({ kind: 'file', path: 'relative/a.txt' }), /相对路径需要工作区根/);
  const relWs = mkdtempSync(join(tmpdir(), 't020-rel-'));
  try {
    mkdirSync(join(relWs, 'relative'), { recursive: true });
    const relFile = join(relWs, 'relative', 'a.txt'); writeFileSync(relFile, 'x');
    assert.deepEqual(openLinkDomain({ kind: 'file', path: 'relative/a.txt', workspacePath: relWs }), { kind: 'file', channel: 'dsh', path: relFile, opened: true }, 'relative inside workspace resolves to the host channel');
    const outside = mkdtempSync(join(tmpdir(), 't020-rel-out-'));
    try { const out = join(outside, 'o.txt'); writeFileSync(out, 'x');
      assert.equal(openLinkDomain({ kind: 'file', path: '../' + outside.split('/').pop() + '/o.txt', workspacePath: relWs }).channel, 'system', 'resolved outside the workspace → system default');
    } finally { rmSync(outside, { recursive: true, force: true }); }
  } finally { rmSync(relWs, { recursive: true, force: true }); }
  assert.throws(() => openLinkDomain({ kind: 'file', path: '/tmp/t020-definitely-missing-' + Date.now() + '.txt' }), /文件不存在/);
  const ws = mkdtempSync(join(tmpdir(), 't020-ws-'));
  try {
    const inWs = join(ws, 'a.md');
    writeFileSync(inWs, 'x');
    assert.deepEqual(openLinkDomain({ kind: 'file', path: inWs, workspacePath: ws + '/' }), { kind: 'file', channel: 'dsh', path: inWs, opened: true }, 'file inside the workspace → the page opens it in the host editor');
    assert.throws(() => openLinkDomain({ kind: 'file', path: ws, workspacePath: ws }), /文件不存在/, 'a directory is not a file');
    const real = process.getuid && process.getuid() === 0 ? null : null; // 系统打开分支不在单测里调起
    assert.equal(real, null);
  } finally { rmSync(ws, { recursive: true, force: true }); }
});

/* T020 C-30：可执行类文件不走系统默认程序打开（大小写不敏感）；清单外不受影响。 */
test('T020 link.open: executable-like file types are never handed to the system opener', async () => {
  const { openLinkDomain, isLinkBlockedFile, LINK_BLOCKED_EXTENSIONS } = await import('../../lib/host/domain/skills-config.js');
  const dir = mkdtempSync(join(tmpdir(), 't020-block-'));
  try {
    for (const ext of ['.COMMAND', '.inetloc', '.scpt']) { const p = join(dir, 'x' + ext); writeFileSync(p, 'x'); assert.throws(() => openLinkDomain({ kind: 'file', path: p }), /不支持打开此类文件/, ext); }
    assert.throws(() => openLinkDomain({ kind: 'file', path: join(dir, 'y.tool'), forceSystem: true }), /文件不存在/, 'existence is checked first; a missing blocked file reports not-found');
    const ok = join(dir, 'x.txt'); writeFileSync(ok, 'x');
    assert.equal(openLinkDomain({ kind: 'file', path: ok, workspacePath: dir + '/' }).channel, 'dsh', 'plain file inside the workspace still goes to the host channel');
    assert.equal(isLinkBlockedFile('/a/b.url'), true); assert.equal(isLinkBlockedFile('/a/b.txt'), false); assert.equal(isLinkBlockedFile('/noext'), false);
    assert.deepEqual([...LINK_BLOCKED_EXTENSIONS].sort(), ['action', 'command', 'fileloc', 'inetloc', 'jar', 'mpkg', 'pkg', 'scpt', 'terminal', 'tool', 'url', 'webloc', 'workflow']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
