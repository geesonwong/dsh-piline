// T025 跟进守卫：任务编辑弹框可配置各会话默认模型；已创建会话只读、不再给可编辑字段。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, dict, has } from './helpers/task-page-fixture.mjs';
const panel = read('src/client/features/shells/WorkspacePanel.tsx');
const dialog = read('src/client/features/tasks/TaskEditDialog.tsx');
const sessionModal = read('src/client/features/workflows/SessionManageModal.tsx');
const contract = read('src/shared/action-contracts.ts');

test('任务编辑接入 TaskEditDialog 并把 sessionModels 带进 task.update', () => {
  has(panel, /import \{ TaskEditDialog \} from '\.\.\/tasks\/TaskEditDialog';/, 'WorkspacePanel 引入 TaskEditDialog');
  has(panel, /\{editTask \? <TaskEditDialog heading=\{tr\('tasks\.editTitle', \{ id: editTask\.displayId \}\)\} task=\{editTask\} instances=\{state\?\.instances \|\| \[\]\} agents=\{state\?\.agents \|\| \[\]\} sessionId=\{sessionId\} busy=\{busy\} onClose=\{\(\) => setEditTask\(null\)\} onSubmit=\{saveTaskEdit\} \/> : null\}/, '编辑任务用新弹框并传入实例/Agent/会话');
  assert.equal(/editTask \? <PromptDialog/.test(panel), false, '编辑任务不再使用旧 PromptDialog');
  has(panel, /if \(v\.sessionModels\) payload\.sessionModels = v\.sessionModels;/, '把 sessionModels 放进 task.update 载荷');
});

test('未创建会话可编辑、已创建会话锁定只读', () => {
  has(dialog, /const rows = useMemo\(\(\) => \{[\s\S]*?if \(i\.taskId !== task\.id \|\| !i\.sessionKey \|\| map\.has\(String\(i\.sessionKey\)\)\) continue;[\s\S]*?locked: Boolean\(i\.sessionId\)/, '会话清单来自任务实例，sessionId 非空即锁定');
  has(dialog, /if \(r\.locked\) continue;/, '已锁定会话不进入可改的 sessionModels');
  has(dialog, /locked=\{r\.locked\}/, '把锁定状态传给会话行');
  has(dialog, /<span className="wf">\{tr\('tasks\.wizard\.stepModels'\)\}<\/span><span className="hint">\{tr\('tasks\.editModelsDesc'\)\}<\/span>/, '弹框内含会话模型区与说明');
  has(sessionModal, /\{locked\s*\n?\s*\? <span className="pl-session-model-fixed" data-testid="session-model-fixed" title=\{tr\('tasks\.editSessionLockedHint'\)\}>\{model \? formatModelOption\(model\) : tr\('workflows\.sessionModelInherit'\)\}<\/span>\s*\n?\s*: <SessionModelPicker/, '锁定会话渲染静态模型文本，不渲染可编辑控件');
  has(sessionModal, /data-testid="session-model-created"[^>]*>\{tr\('tasks\.editSessionCreated'\)\}<\/span>/, '锁定会话有「会话已创建」标记');
});

test('契约与文案：task.update 接受 sessionModels，三条双语文案成对', () => {
  has(contract, /'task\.update': \{ taskId: s\(true\), sessionModels: o\(\) \},/, 'action 契约登记 sessionModels');
  assert.equal(dict.zh['tasks.editModelsDesc'], '已创建会话的模型不可改；未创建会话可调整，留空沿用默认。');
  assert.equal(dict.en['tasks.editModelsDesc'], 'Models of created sessions are fixed; sessions not yet created can be adjusted (empty follows the default).');
  assert.equal(dict.zh['tasks.editSessionCreated'], '会话已创建');
  assert.equal(dict.en['tasks.editSessionCreated'], 'Session created');
  assert.equal(dict.zh['tasks.editSessionLockedHint'], '会话已创建，默认模型已固定');
  assert.equal(dict.en['tasks.editSessionLockedHint'], 'Session created; default model is fixed');
});
