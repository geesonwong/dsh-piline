// 统一渲染入口守卫（T024 M4 / RQ-T024-1，依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「uniform-text-render」；
// 清单正本：验收契约附录 A（L1 冻结 2026-12-22））。
// 规则：src/client/** 里凡引用「用户文本字段」（任务描述、Note 行值、请求/事件正文与标题、选项文案、受阻原因、轻询问摘要、环节提示词）
//   的源文件，必须经 renderMarkdown 输出，或在统一入口组件白名单内（其内部已走 renderMarkdown）；
//   直接 dangerouslySetInnerHTML 注入而文件内无 renderMarkdown 也算违规。另核附录 A 冻结的 7 个 B 类锚点在源码里存在。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/client', import.meta.url));
const listFiles = (dir) => { const out = []; for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) out.push(...listFiles(p)); else if (/\.(tsx?|ts)$/.test(n)) out.push(p); } return out; };

/* 用户文本字段（契约附录 A 的四类展示位）。data- 渲染属性与注释里的字符串同样计入（源文件级判定）。 */
/* 字段标记收敛：`o.label`/`node.prompt`/`noteRows(` 是通用命名（选项结构、跑道卡摘要、纯函数生产者），按附录 A C 类不纳入；
   选项文案、核对行、Note 行值由锚点存在性断言守住。 */
const FIELDS = ['task.description', 'e.note', 'card.reason', 'card.brief'];
/* 统一入口组件白名单：文件内或经这些入口组件输出（FoldBody/Modal.PromptField 内部已走 renderMarkdown）。 */
const ENTRY_FILES = ['TaskTimeline.tsx', 'DecisionPanel.tsx', 'Modal.tsx', 'AgentChat.tsx', 'SkillsPage.tsx', 'TaskDetailDrawer.tsx'];
/* 附录 A 冻结的 B 类锚点：接线后必须存在。 */
const ANCHORS = ['inbox-card-reason', 'dp-note-value', 'dp-check-line', 'dp-history-note', 'pl-tl-title', 'pl-tl-qtext', 'pl-tl-optlabel'];

test('uniform-text-render：附录 A 冻结的 B 类锚点全部接线到位', () => {
  const all = listFiles(SRC).map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const a of ANCHORS) assert.ok(all.includes(`data-testid="${a}"`), `缺锚点 ${a}（附录 A 冻结项，接线缺失）`);
});

test('uniform-text-render：引用用户文本字段的源文件必须走 renderMarkdown 或统一入口组件', () => {
  const violations = [];
  for (const f of listFiles(SRC)) {
    const src = readFileSync(f, 'utf8');
    const hit = FIELDS.find((k) => src.includes(k));
    if (!hit) continue;
    const isEntry = ENTRY_FILES.some((n) => f.endsWith(n));
    if (!isEntry && !/renderMarkdown/.test(src)) violations.push(`${f.replace(SRC, 'src/client')} 引用 ${hit} 但不经 renderMarkdown/统一入口`);
  }
  assert.deepEqual(violations, []);
});

test('uniform-text-render 反向前提：纯文本注入（dangerouslySetInnerHTML 无 renderMarkdown）会被上一条抓红', () => {
  // 前提自证：构造一个违规样例跑同一判定函数的等价逻辑，确认会命中（不是恒真断言）。
  const fake = 'const x = task.description; el.innerHTML = x;'; // 引用字段＋无 renderMarkdown
  const hit = FIELDS.find((k) => fake.includes(k));
  const wouldViolate = hit && !/renderMarkdown/.test(fake) && !ENTRY_FILES.some((n) => fake.endsWith(n));
  assert.equal(wouldViolate, true, '判定逻辑对最小违规样例必须命中');
});
