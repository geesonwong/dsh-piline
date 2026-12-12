/* Built-in example workflow (presets/*.json): imported and published the
   first time a profile's global library opens, never duplicated, recorded.
   Scope decided by Geeson on 2026-12-11: the plugin ships itself plus ONE
   neutral example — no stage Skills, no author's workflows or role prompts. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PilineService } from '../../lib/host/service.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const PRESETS = join(ROOT, 'presets');
const PRESET_FILES = ['getting-started.json'];
const MARKER = 'builtin_presets';
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

function open() {
  const root = mkdtempSync(join(tmpdir(), 'piline-presets-'));
  const ws = join(root, 'ws'); mkdirSync(ws, { recursive: true });
  const ctx = { profileContext: { dir: join(root, 'profile') }, workspaceRegistry: { list: () => [{ id: 'ws-1', path: ws }] } };
  const svc = new PilineService(ctx, {});
  return { root, svc, close: () => { try { svc.close(); } finally { rmSync(root, { recursive: true, force: true }); } } };
}

test('the package ships exactly one neutral example and nothing of the author\'s library', () => {
  assert.deepEqual(readdirSync(PRESETS).filter(f => f.endsWith('.json')).sort(), PRESET_FILES);
  assert.ok(!PKG.files.includes('skills'), '环节 Skill 目录不在发布清单里');
  assert.ok(!existsSync(join(ROOT, 'skills')), '包里没有环节 Skill 目录');
  for (const file of PRESET_FILES) {
    const w = JSON.parse(readFileSync(join(PRESETS, file), 'utf8'));
    const text = JSON.stringify(w);
    for (const banned of ['Geeson', 'Luna', 'Larry', 'Neo（', 'Tom（', 'Mike', 'ego', 'docs/engineering', 'docs/product', '/Volumes/', '/Users/']) {
      assert.ok(!text.includes(banned), `${file} does not carry “${banned}”`);
    }
    for (const a of w.agents) {
      assert.ok(a.basePrompt.length <= 600, `${a.name} 的提示词保持简短（${a.basePrompt.length} 字）`);
    }
  }
});

test('a fresh profile gets the example published and ready to run', () => {
  const { svc, close } = open();
  try {
    const state = svc.globalDesignState();
    const w = JSON.parse(readFileSync(join(PRESETS, 'getting-started.json'), 'utf8'));
    const g = state.graphs.find(x => x.name === w.graph.name && x.versionStatus === 'published');
    assert.ok(g, '示例已发布');
    assert.equal(g.key, 'builtin-getting-started');
    assert.equal(JSON.parse(svc.global.prepare('SELECT value FROM global_settings WHERE key=?').get(MARKER).value).applied.length, 1);
    assert.ok(state.agents.some(a => a.name === 'pilot' && a.kind === 'agent'), '示例 Agent 存在');
    assert.ok(state.agents.some(a => a.name === 'human' && (a.display_name ?? a.displayName) === 'Boss' && a.kind === 'human'), '真人存在（slug 固定 human，显示名 Boss）');
  } finally { close(); }
});

test('presets run once: a recorded outcome, or a library that already has the name, is left alone', () => {
  const first = open();
  try {
    const before = first.svc.globalDesignState().graphs.length;
    assert.equal(first.svc.applyBuiltinPresets(), null, 'a recorded outcome short-circuits');
    assert.equal(first.svc.globalDesignState().graphs.length, before, 'nothing is added');
  } finally { first.close(); }

  const second = open();
  try {
    second.svc.ensureGlobal();
    second.svc.global.prepare('DELETE FROM global_settings WHERE key=?').run(MARKER);
    second.svc.global.prepare("UPDATE global_graphs SET key='mine-'||key WHERE name LIKE '入门示例%'").run();
    const outcome = second.svc.applyBuiltinPresets();
    assert.deepEqual(outcome.applied, []);
    assert.deepEqual(outcome.skipped, PRESET_FILES);
    const names = second.svc.globalDesignState().graphs.map(g => g.name);
    assert.equal(names.filter(n => n.startsWith('入门示例')).length, 1, '示例不会被重复导入');
  } finally { second.close(); }
});
