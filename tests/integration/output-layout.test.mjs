/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「output-layout」。
   集中输出排版契约守卫：任务提示词层（L1/L2 共用 taskTempPrompt）、直接对话 SOLO_NOTE、
   以及 ask_user / note / notify_user / node_complete 工具自述都必须要求 Markdown 与真实换行。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { layeredPrompt } from '../../lib/host/domain/task-prompts.js';
import { OUTPUT_LAYOUT_LINES } from '../../lib/host/domain/task-layout.js';
import { SOLO_NOTE, SOLO_NOTE_TITLE, soloPromptText } from '../../lib/host/domain/agent-chat.js';
import { newTestService } from '../fixtures/seed-fixture.mjs';
import { registerAutomation } from '../../lib/host/tools.js';

const TASK = { id: 't1', display_id: 'T001', title: '排版', description: '输出契约', priority: 2, temp_dir: '/tmp/x' };

test('任务提示词（L1/L2 共用）带输出排版硬要求，并点名 ask_user / note / notify_user / Task Note', () => {
  for (const role of ['L1', 'L2']) {
    const text = layeredPrompt({ projectPrompt: 'PROJ', agentPrompt: 'AGT', task: TASK, dir: TASK.temp_dir, role, agentName: role, extraLines: [] });
    for (const phrase of [
      '输出排版（硬要求）', '面向人的所有正文与卡片字段使用 Markdown', '段落之间空行',
      '并列要点用 - 或 1. 分点，一事一行', '禁止把多个要点挤成一段', '使用真实换行',
      'piline_ask_user：title 一行说清问题', 'detail 用 Markdown 分段分点', '选项 label 短句，description 可换行',
      'piline_note：值必须是 Markdown', 'piline_notify_user：body 同样', 'Task Note 仅放短状态与路径，长正文进文档',
    ]) assert.ok(text.includes(phrase), `${role} prompt missing: ${phrase}`);
    for (const line of OUTPUT_LAYOUT_LINES) assert.ok(text.includes(line), 'shared output-layout lines are included verbatim');
  }
});

test('直接对话 SOLO_NOTE 也带同样简版排版要求，且层序不变（项目 → Agent → 直接对话）', () => {
  for (const phrase of ['输出排版（硬要求）', 'Markdown', '段落之间空行', '一事一行', '禁止把多个要点挤成一段', '使用真实换行', 'piline_ask_user', 'piline_note', 'piline_notify_user', 'Task Note 仅放短状态与路径'])
    assert.ok(SOLO_NOTE.includes(phrase), `SOLO_NOTE missing: ${phrase}`);
  const text = soloPromptText('PROJ-X', 'AGT-Y');
  const i1 = text.indexOf('PROJ-X'), i2 = text.indexOf('AGT-Y'), i3 = text.indexOf(SOLO_NOTE_TITLE);
  assert.ok(i1 >= 0 && i2 > i1 && i3 > i2, '层序：项目 → Agent → 直接对话');
});

function captureToolDefs() {
  const tmp = mkdtempSync(join(tmpdir(), 'piline-output-layout-'));
  const svc = newTestService({ profileContext: { dir: tmp }, workspaceRegistry: { list: () => [] } }, {});
  const defs = {};
  const fakeCtx = {
    inject: null, get: () => null, skills: null, commands: null,
    tools: { register: def => { defs[def.name] = def; } },
    on: () => {}, effect: fn => { fn(); return () => {}; },
    profileContext: svc.ctx.profileContext, workspaceRegistry: svc.ctx.workspaceRegistry,
  };
  registerAutomation(fakeCtx, svc);
  return { defs, svc, tmp };
}

test('工具自述：piline_ask_user 的 title/detail/label/description 字段写明排版要求', () => {
  const { defs, svc, tmp } = captureToolDefs();
  try {
    const ask = defs.piline_ask_user;
    assert.ok(ask, 'piline_ask_user registered');
    assert.match(ask.description, /Markdown/);
    assert.match(ask.description, /真实换行/);
    assert.match(ask.description, /title 一行说清问题/);
    assert.match(ask.description, /detail 用 Markdown 分段分点/);
    assert.match(ask.description, /label 短句/);
    assert.match(ask.description, /description 可换行/);
    const q = ask.parameters.properties.questions;
    assert.match(q.description, /title 一行说清问题/);
    assert.match(q.description, /detail 用 Markdown 分段分点/);
    const item = q.items.properties;
    assert.match(item.title.description, /一行说清/);
    assert.match(item.detail.description, /Markdown/);
    assert.match(item.detail.description, /真实换行/);
    const opt = item.options.items.properties;
    assert.match(opt.label.description, /短句/);
    assert.match(opt.description.description, /可换行/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('工具自述：piline_note / piline_notify_user / piline_node_complete 的 description 与关键字段写明 Markdown + 真实换行', () => {
  const { defs, svc, tmp } = captureToolDefs();
  try {
    const note = defs.piline_note;
    assert.match(note.description, /Markdown/);
    assert.match(note.description, /Task Note 仅放短状态与路径/);
    assert.match(note.description, /真实换行/);
    assert.match(note.parameters.properties.patch.description, /Markdown/);
    assert.match(note.parameters.properties.patch.description, /真实换行/);
    assert.match(note.parameters.properties.patch.description, /长正文进文档/);

    const notify = defs.piline_notify_user;
    assert.match(notify.description, /Markdown/);
    assert.match(notify.description, /真实换行/);
    assert.match(notify.parameters.properties.body.description, /Markdown/);
    assert.match(notify.parameters.properties.body.description, /真实换行/);

    const complete = defs.piline_node_complete;
    assert.match(complete.description, /Markdown/);
    assert.match(complete.description, /真实换行/);
    assert.match(complete.parameters.properties.evidence.description, /Markdown/);
    assert.match(complete.parameters.properties.evidence.description, /真实换行/);
    assert.match(complete.parameters.properties.reason.description, /Markdown/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
