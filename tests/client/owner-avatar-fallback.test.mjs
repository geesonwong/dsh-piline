/* 负责人头像一致性与时间线真人兜底（源码级守卫 ＋ 纯函数行为）。
   ① 任务快照带负责人的头像种子/底色/kind（Host 一条 SELECT 带出，不在循环里补查）；
   ② 前端三处（抽屉 / 看板列头 / 负责人浮层）查不到真 Agent 时用任务快照，不按名字或 id 现算头像，kind 不写死 human；
   ③ 时间线：找不到真人时不显示字面 human、不画假头像，NoticeMessage 按会话取缓存。
   纯函数经 esbuild 即时打包源码（不读 lib/ 产物），宿主依赖用桩替掉。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const src = (p) => readFileSync(join(ROOT, p), 'utf8');
const dict = JSON.parse(src('docs/i18n-dictionary-v1.json'));

function bundle(entry, stubs) {
  return build({
    entryPoints: [join(ROOT, entry)], bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'transform',
    plugins: [{ name: 'stub', setup(b) {
      b.onResolve({ filter: new RegExp(Object.keys(stubs).join('|')) }, (a) => ({ path: Object.keys(stubs).find((k) => new RegExp(k).test(a.path)), namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: stubs[a.path], loader: 'js' }));
    } }],
  }).then((out) => import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')));
}

test('① Host：任务快照 SELECT 带出 ownerAvatarSeed / ownerAvatarColor / ownerKind，LEFT JOIN 不过滤软删', () => {
  const repo = src('src/host/repo/execution-repo.ts');
  const sel = repo.match(/const tasks = db\.prepare\(`([^`]+)`\)\.all\(\);/);
  assert.ok(sel, '找到 loadWorkspaceSnapshot 的 tasks SELECT');
  assert.match(sel[1], /ag\.avatar_seed ownerAvatarSeed,ag\.avatar_color ownerAvatarColor,ag\.kind ownerKind/, '头像三字段随同一条 SELECT 带出');
  assert.match(sel[1], /LEFT JOIN agents ag ON ag\.id=t\.l1_agent_id /, '保持 LEFT JOIN');
  assert.doesNotMatch(sel[1], /deleted_at/, '不过滤软删（R12：也不在 map 里逐任务补查）');
  const body = repo.slice(repo.indexOf('export function loadWorkspaceSnapshot'), repo.indexOf('export function loadWorkspaceSnapshot') + 6000);
  assert.equal((body.match(/\.prepare\(/g) || []).length, body.split('tasks: tasks.map')[0].split('.prepare(').length - 1, '任务 map 之后没有新增逐条查库');
});

test('② 前端三处：真 Agent 不在列表 → 用任务快照，不按名字 / id 现算头像', () => {
  assert.equal(src('src/client/features/tasks/TaskDetailDrawer.tsx').includes("owner(leadAgent || { name: task.ownerName, displayName: task.ownerName }, null)"), false, '抽屉不再按 ownerName 拼对象');
  assert.match(src('src/client/features/tasks/TaskDetailDrawer.tsx'), /owner\(leadAgent \|\| ownerSnapshotOf\(task\), null\)/, '抽屉兜底走任务快照');
  const pipe = src('src/client/features/tasks/PipelineView.tsx');
  assert.equal(pipe.includes('agents.get(id) || { name: id }'), false, '看板列头不再拿整串 id 当种子');
  assert.match(pipe, /const agOf = \(id: string\) => agents\.get\(id\) \|\| ownerSnapshotOf\(list\.find\(\(t: UiRow\) => t && t\.l1AgentId === id\)\)/, '列头（含多负责人堆叠）兜底走同列任务的快照');
  assert.match(src('src/client/lib/task-logic.ts'), /agent: a \|\| ownerSnapshotOf\(t\)/, '浮层 L1 条目兜底走任务快照');
});

test('② 纯函数：ownerPopoverSessions 的 L1 条目用快照的头像与 kind', async () => {
  const { ownerPopoverSessions, ownerSnapshotOf } = await bundle('src/client/lib/task-logic.ts', {});
  const task = { id: 't1', l1AgentId: 'larry', ownerName: 'Larry', ownerAvatarSeed: 'seed-77', ownerAvatarColor: '#112233', ownerKind: 'agent', l1SessionId: 's-l1' };
  const [row] = ownerPopoverSessions(task, new Map(), []);
  assert.equal(row.sessionId, 's-l1');
  assert.deepEqual(row.agent, { name: 'Larry', displayName: 'Larry', avatarSeed: 'seed-77', avatarColor: '#112233', kind: 'agent' });
  assert.notEqual(row.agent.kind, 'human', 'Agent 不再被误标成 human');
  /* 真 Agent 在列表里 → 仍用真 Agent */
  const real = { name: 'larry', displayName: '真身', avatarSeed: 'real', kind: 'agent' };
  assert.equal(ownerPopoverSessions(task, new Map([['larry', real]]), [])[0].agent, real);
  /* 快照字段缺失：不带 kind、头像为 undefined（不现算） */
  assert.deepEqual(ownerSnapshotOf({ ownerName: '无头像' }), { name: '无头像', displayName: '无头像', avatarSeed: undefined, avatarColor: undefined });
});

test('③ 时间线：找不到真人 → 无头像对象 ＋ i18n 兜底名，不出现字面 human；NoticeMessage 按会话取缓存', async () => {
  const tl = await bundle('src/client/features/tasks/TaskTimeline.tsx', {
    '^react$': "export default { createElement(){ return null; } }; export const useState = (v) => [typeof v === 'function' ? v() : v, () => {}]; export const useEffect = () => {}; export const useRef = (v) => ({ current: v }); export const useMemo = (fn) => fn(); export const useCallback = (fn) => fn; export const useLayoutEffect = () => {};",
    i18n: "export const tr = (key) => key;",
    'store/api$': "export const queryAction = async () => ({}); export const postAction = async () => ({});",
    'store/store-core$': "export const cacheFor = (scope, id) => ({ state: id ? { agents: [{ name: 'human', displayName: 'Geeson', avatarSeed: 'g' }] } : { agents: [] } }); export const normalizeState = (s) => s; export const notify = () => {}; export const announceChange = () => {}; export const refreshLoadedScopesCore = () => {}; export const applyState = () => {}; export const loadScope = async () => ({});",
  });
  assert.equal(tl.humanAgentOf(''), null, '无真人时返回 null（调用处据此不渲染 Avatar）');
  assert.ok([dict.zh['tasks.tl.humanFallback'], dict.en['tasks.tl.humanFallback'], 'tasks.tl.humanFallback'].includes(tl.humanFallbackName()), '兜底显示名 = i18n 键解析结果（语言环境无关）');
  assert.equal(tl.HUMAN_FALLBACK_KEY, 'tasks.tl.humanFallback');
  assert.notEqual(tl.humanFallbackName().toLowerCase(), 'human', '不是字面 human');
  assert.equal(tl.humanAgentOf('ws-1').displayName, 'Geeson', '有真人时仍返回真人');
  const code = src('src/client/features/tasks/TaskTimeline.tsx');
  assert.equal(/'human'\}/.test(code), false, '源码里不再有字面 human 兜底对象');
  assert.match(code, /function NoticeMessage\(\{ item, sessionId \}/, 'NoticeMessage 接会话 id');
  assert.match(code, /const human = humanAgentOf\(sessionId\);\s+const target = hasActor \? <HumanTarget human=\{human\} \/>/, 'NoticeMessage 按会话取真人');
  assert.match(code, /<NoticeMessage item=\{b\.item\} sessionId=\{sessionId\} \/>/, '调用处把 sessionId 透传给 NoticeMessage');
  assert.match(code, /@\{humanNameOf\(human\)\}\{human \? <Avatar agent=\{human\} size=\{14\} \/> : null\}/, '@对象仅在有人时画头像');
  assert.equal(code.includes('@{human.displayName}<Avatar'), false, '其余消息不再无条件画真人头像');
  assert.equal(dict.zh['tasks.tl.humanFallback'], '你'); assert.equal(dict.en['tasks.tl.humanFallback'], 'You');
});
