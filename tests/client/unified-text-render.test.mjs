// 统一渲染入口守卫（T024 M4 / RQ-T024-1，依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「uniform-text-render」；
// 清单正本：验收契约附录 A（L1 冻结 2026-12-22））。
// 两条判定（v2，复核退回后加严）：
//   ① 锚点存在：附录 A 冻结的 B 类 7 锚点必须在源码里接线。
//   ② 字段展示走统一入口：src/client/**/*.tsx 里凡「用户文本字段」的成员访问或解构（body/description/question/verdict/reason/note/brief/prompt），
//      所在文件必须引用 renderMarkdown（自身走统一入口），或在该文件的白名单（附录 A C 类／纯逻辑豁免，逐条带理由）；
//      dangerouslySetInnerHTML 而 0 处 renderMarkdown 一律违规（白名单同样适用）。
// 已知边界（如实）：字符串形态的标记抓不住改名/间接封装；运行时兜底归 S4 浏览器逐位置实走。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/client', import.meta.url));
const listFiles = (dir, ext) => { const out = []; for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) out.push(...listFiles(p, ext)); else if (n.endsWith(ext)) out.push(p); } return out; };

const ANCHORS = ['inbox-card-reason', 'dp-note-value', 'dp-check-line', 'dp-history-note', 'pl-tl-title', 'pl-tl-qtext', 'pl-tl-optlabel'];
/* 用户文本字段的成员访问／解构标记（附录 A 四类展示位的源码形态）。 */
const FIELD_RE = /\.(body|description|question|verdict|reason|note|brief|prompt)\b/;
const DESTRUCTURE_RE = /\{\s*[^{}]*\b(description|body|question|verdict|reason|note|brief|prompt)\b[^{}]*\}\s*=/;
/* 走统一入口的等价形态：文件内 renderMarkdown，或引用入口组件 PromptField（其内部走 renderMarkdown）。 */
const ENTRY_RE = /renderMarkdown|PromptField/;
/* 白名单：不在守卫范围的 .tsx，逐条带理由。三类：附录 A C 类（工作流定义/标题/编辑态）、纯数据或桥接文件、有专门守卫的文件。
   新增白名单条目必须出现在 diff 里可评审；新组件默认不在名单内（C-17/C-18 探针即依赖这一点）。 */
const ALLOWLIST = [
  { file: 'FlowCanvasCore.tsx', why: '附录 A C 类：工作流画布节点的 prompt 摘要（编辑画布）' },
  { file: 'WorkflowCanvas.tsx', why: '同上：画布节点 prompt 摘要' },
  { file: 'WorkflowWorkspace.tsx', why: 'C 类：工作流定义的 description 列表摘要；如需接线由 Geeson 定（S4 报告带给）' },
  { file: 'WorkflowEditor.tsx', why: 'C 类：编辑器按钮 title 提示与发布检查文案' },
  { file: 'useWorkflowDraft.tsx', why: '纯数据归一化，无 JSX 展示' },
  { file: 'WorkflowInspector.tsx', why: '编辑态表单（textarea/FieldControl）' },
  { file: 'WorkspacePanel.tsx', why: 'C 类：编辑态表单（任务编辑 textarea）' },
  { file: 'NewTaskDialog.tsx', why: 'C 类：编辑态表单（新建任务）' },
  { file: 'TaskEditDialog.tsx', why: 'C 类：编辑态表单（任务信息编辑，与 NewTaskDialog 同口径）' },
  { file: 'SkillConfigDialog.tsx', why: '数据组织（skills 索引构建），预览走 SkillsPage 统一入口' },
  { file: 'TasksView.tsx', why: 'C 类：任务标题控件与错误分支判断，无四类字段正文展示' },
  { file: 'InboxDock.tsx', why: '仅停靠栏筛选与计数；卡片正文由 DecisionPanel（B1）渲染' },
  { file: 'RunnerClip.tsx', why: 'SVG 片段注入，有专门守卫 tests/unit/runner-clips-assets.test.mjs' },
  { file: 'resource.tsx', why: '链接点击委托桥：document.body 等非用户文本；展示侧都在面板组件' },
  { file: 'api.tsx', why: 'HTTP 封装：options.body 是请求体，非用户文本展示' },
  { file: 'format.tsx', why: '校验检查行的纯函数文本抽取（C 类：工作流校验结果）' },
];

const tsxFiles = () => listFiles(SRC, '.tsx');
const rel = (p) => p.replace(SRC + '/', 'src/client/');
const isAllowed = (p) => ALLOWLIST.some((w) => p.endsWith(w.file));

test('uniform-text-render：附录 A 冻结的 B 类锚点全部接线到位', () => {
  const all = tsxFiles().map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const a of ANCHORS) assert.ok(all.includes(`data-testid="${a}"`), `缺锚点 ${a}（附录 A 冻结项，接线缺失）`);
});

test('uniform-text-render v2：.tsx 引用用户文本字段必须走 renderMarkdown（或白名单）；注入而零 renderMarkdown 一律违规', () => {
  const violations = [];
  for (const f of tsxFiles()) {
    if (isAllowed(f)) continue;
    const src = readFileSync(f, 'utf8');
    const hasField = FIELD_RE.test(src) || DESTRUCTURE_RE.test(src);
    const hasRender = ENTRY_RE.test(src);
    const hasInject = /dangerouslySetInnerHTML/.test(src);
    if (hasField && !hasRender) violations.push(`${rel(f)} 引用用户文本字段但 0 处 renderMarkdown`);
    if (hasInject && !hasRender) violations.push(`${rel(f)} dangerouslySetInnerHTML 注入但 0 处 renderMarkdown`);
  }
  assert.deepEqual(violations, []);
});
