/* 调整 18：删除 Agent 角色字段（D15=A 连库表列一起删）。
   三道守卫：
   (a) 两库终态 schema 不再含 agents.role / global_agents.role；
   (b) 源码不再读写 Agent role（SQL 词法 + TS AST；放行 agent_sessions.role、node_role、层级角色与 ARIA role）；
   (c) v31/v24 旧库升级后 role 列消失且其余列/数据完整，失败整步回滚可续跑。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { ensureDatabase, WORKSPACE_SCHEMA_VERSION, GLOBAL_SCHEMA_VERSION } from '../../lib/host/core/migrator.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const wsSchema = join(ROOT, 'db/workspace/schema.sql');
const globalSchema = join(ROOT, 'db/global/schema.sql');

const cols = (db, table) => db.prepare(`PRAGMA table_info("${table}")`).all().map(c => c.name);
const tableBody = (sql, table) => {
  const m = sql.match(new RegExp(`CREATE TABLE ${table} \\(([\\s\\S]*?)\\n\\) STRICT;`));
  assert.ok(m, `${table} CREATE TABLE block exists`);
  return m[1];
};
const schemaColumnNames = (sql, table) => [...tableBody(sql, table).matchAll(/^\s{2}([a-z_]+)\s+/gm)].map(m => m[1]);

/* 夹具造数：v31 库里通信还是三张老表（033 之前）。终态 schema 已是请求表，这里换回 v32 形态的三张老表。 */
const LEGACY_COLLAB_V32 = `
DROP TABLE task_requests;
CREATE TABLE human_asks (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, actor_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, actor_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, actor_runtime_session_id TEXT, question TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', options_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(options_json)), multi INTEGER NOT NULL DEFAULT 0 CHECK (multi IN (0,1)), batch_id TEXT NOT NULL DEFAULT '', seq INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','expired')), answer TEXT, answered_at INTEGER, answered_by_session TEXT, timeout_at INTEGER, created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE TABLE agent_consults (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, from_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, from_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, from_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, from_runtime_session_id TEXT, target_node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, target_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, target_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, target_runtime_session_id TEXT, question TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','replied','unroutable')), reply_text TEXT, replied_at INTEGER, created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE TABLE task_notices (id TEXT PRIMARY KEY NOT NULL, root_session_id TEXT NOT NULL, task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE, node_id TEXT REFERENCES nodes(id) ON DELETE SET NULL, actor_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL, actor_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL, actor_runtime_session_id TEXT, kind TEXT NOT NULL CHECK (kind IN ('notify','escalate','report')), level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info','warn','error')), title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)) STRICT;
CREATE INDEX ix_human_asks_task ON human_asks(task_id, created_at DESC);
CREATE INDEX ix_human_asks_open ON human_asks(status, created_at DESC);
CREATE INDEX ix_human_asks_timeout ON human_asks(status, timeout_at) WHERE status = 'pending' AND timeout_at IS NOT NULL;
CREATE INDEX ix_agent_consults_task ON agent_consults(task_id, created_at DESC);
CREATE INDEX ix_agent_consults_target_session ON agent_consults(target_runtime_session_id);
CREATE INDEX ix_agent_consults_route ON agent_consults(task_id, from_session_id, target_node_id, status);
CREATE INDEX ix_task_notices_task ON task_notices(task_id, created_at DESC);
`;

test('(a) 两库终态 schema 不含 agents.role / global_agents.role', () => {
  const wsBody = schemaColumnNames(readFileSync(wsSchema, 'utf8'), 'agents');
  const gBody = schemaColumnNames(readFileSync(globalSchema, 'utf8'), 'global_agents');
  assert.equal(wsBody.includes('role'), false, 'workspace schema agents.role removed');
  assert.equal(gBody.includes('role'), false, 'global schema global_agents.role removed');
  assert.equal(wsBody.length, 14, 'workspace agents keeps the other 14 columns');
  assert.equal(gBody.length, 11, 'global_agents keeps the other 11 columns');
  assert.ok(wsBody.includes('name') && wsBody.includes('display_name') && wsBody.includes('base_prompt') && wsBody.includes('origin_template_id'), 'workspace agent shape intact');
  assert.ok(gBody.includes('name') && gBody.includes('display_name') && gBody.includes('base_prompt'), 'global agent shape intact');

  const root = mkdtempSync(join(tmpdir(), 'piline-role-schema-'));
  try {
    const ws = ensureDatabase(join(root, 'ws.db'), { kind: 'workspace', schemaPath: wsSchema, workspaceId: 'role-ws', workspacePath: root });
    try {
      assert.equal(ws.schemaVersion, WORKSPACE_SCHEMA_VERSION);
      assert.equal(WORKSPACE_SCHEMA_VERSION, 33);
      assert.equal(cols(ws.db, 'agents').includes('role'), false);
      assert.equal(cols(ws.db, 'agents').length, 14);
      assert.ok(cols(ws.db, 'agent_sessions').includes('role'), 'agent_sessions.role stays');
      assert.ok(cols(ws.db, 'nodes').includes('node_role'), 'nodes.node_role stays');
    } finally { ws.db.close(); }

    const g = ensureDatabase(join(root, 'global.db'), { kind: 'global', schemaPath: globalSchema, instanceId: 'role-check' });
    try {
      assert.equal(g.schemaVersion, GLOBAL_SCHEMA_VERSION);
      assert.equal(GLOBAL_SCHEMA_VERSION, 25);
      assert.equal(cols(g.db, 'global_agents').includes('role'), false);
      assert.equal(cols(g.db, 'global_agents').length, 11);
    } finally { g.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('(b) 源码不再读写 Agent role（限定表/对象；放行 session/node/actor/ARIA role）', () => {
  const files = [];
  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name), st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(name)) files.push(p);
    }
  };
  walk(join(ROOT, 'src'));

  const agentSurface = new Set([
    'src/host/domain/agent.ts', 'src/host/domain/workflow.ts', 'src/host/domain/skills-config.ts',
    'src/host/repo/design-repo.ts', 'src/host/transport/actions.ts',
    'src/client/lib/types.ts', 'src/client/features/agents/AgentPage.tsx',
    'src/client/features/workflows/WorkflowEditor.tsx', 'src/client/features/workflows/WorkflowInspector.tsx',
  ]);
  const violations = [];
  const loc = (sf, node) => `${relative(ROOT, sf.fileName)}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;

  /* SQL 判定：只在“操作 agents/global_agents 表的 SQL 字符串”里找 role；
     放行 agent_sessions.role（如 ai.role）与 node_role / target_role。 */
  const sqlHasAgentRole = raw => {
    if (!/\b(?:SELECT|INSERT|UPDATE|DELETE)\b/i.test(raw)) return false;
    if (!/(?:\b(?:FROM|JOIN|INTO|UPDATE)\s+(?:global_)?agents\b|\$\{[^}]*\.agents\}|['"]agents['"])/i.test(raw)) return false;
    const aliases = new Set(['agents', 'global_agents']);
    for (const m of raw.matchAll(/\b(?:FROM|JOIN)\s+(?:global_)?agents(?:\s+(?:AS\s+)?([a-zA-Z_]\w*))?/gi)) if (m[1]) aliases.add(m[1]);
    for (const alias of aliases) if (new RegExp(`\\b${alias}\\.role\\b`, 'i').test(raw)) return true;
    return /(?<![.\w$])role\b/i.test(raw);
  };

  for (const file of files) {
    const rel = relative(ROOT, file);
    const text = readFileSync(file, 'utf8');
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = node => {
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
        if (sqlHasAgentRole(node.getText(sf))) violations.push(`${loc(sf, node)} SQL reads/writes agents.role`);
      }
      if (ts.isPropertyAccessExpression(node) && node.name.text === 'role') {
        const receiver = node.expression.getText(sf);
        if (agentSurface.has(rel)) violations.push(`${loc(sf, node)} .role access on Agent surface (${receiver}.role)`);
        if (/(?:^|\.)(?:ag|agent|agentRow|snap|agentData|data\.agent)\??$/.test(receiver)) violations.push(`${loc(sf, node)} Agent role access (${receiver}.role)`);
      }
      if ((ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node) || ts.isPropertySignature(node)) && node.name?.getText(sf) === 'role') {
        if (!ts.isJsxAttribute(node)) {
          if (agentSurface.has(rel)) violations.push(`${loc(sf, node)} role property on Agent surface`);
          const parent = node.parent;
          if (parent && ts.isObjectLiteralExpression(parent)) {
            const names = parent.properties.map(p => p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : '');
            if (['displayName', 'basePrompt', 'ownedSkills'].some(k => names.includes(k))) {
              violations.push(`${loc(sf, node)} role property on agent-shaped object (siblings: ${names.join(',')})`);
            }
          }
          if (ts.isPropertySignature(node) && parent?.name?.getText(sf) === 'UiAgent') violations.push(`${loc(sf, node)} UiAgent.role property`);
        }
      }
      if (ts.isIdentifier(node) && node.text === 'agentRole') violations.push(`${loc(sf, node)} agentRole projection exists`);
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  assert.deepEqual(violations, [], `Agent role reads/writes remain:\n${violations.join('\n')}`);
});

test('(c) v31/v24 旧库升级后 role 列消失、其余数据完整、失败整步回滚可续跑', () => {
  const root = mkdtempSync(join(tmpdir(), 'piline-role-upgrade-'));
  try {
    // --- workspace v31 -> v32：终态 schema + role 列（v31 形态），带数据 ---
    const wsPath = join(root, 'ws.db');
    const ws = new DatabaseSync(wsPath);
    ws.exec(readFileSync(wsSchema, 'utf8'));
    ws.exec(LEGACY_COLLAB_V32);
    ws.exec("ALTER TABLE agents ADD COLUMN role TEXT NOT NULL DEFAULT ''");
    ws.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,31,?,?,1)').run('role-ws', root);
    ws.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt) VALUES ('a1','role-ws','agent','architect','Mike','架构·Arch','#123456','seed01','keep prompt')").run();
    ws.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt) VALUES ('Boss','role-ws','human','human','Boss','真人','#475569','seed02','')").run();
    ws.close();

    // 032 故障注入：尾缀失败必须整步回滚停在 v31，role 列与数据原样保留
    const migDir = join(root, 'migs');
    cpSync(join(ROOT, 'db/workspace'), migDir, { recursive: true });
    const mig32 = join(migDir, '032_drop_agent_role.sql');
    const original32 = readFileSync(mig32, 'utf8');
    writeFileSync(mig32, `${original32}\nINSERT INTO __role_fault__ VALUES (1);\n`);
    assert.throws(() => ensureDatabase(wsPath, { kind: 'workspace', schemaPath: wsSchema, migrationsDir: migDir, workspaceId: 'role-ws', workspacePath: root }), /__role_fault__/);
    const afterFail = new DatabaseSync(wsPath);
    try {
      assert.equal(afterFail.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version, 31);
      assert.ok(cols(afterFail, 'agents').includes('role'), '032 rollback keeps role column');
      assert.equal(afterFail.prepare('SELECT count(*) n FROM agents').get().n, 2);
      assert.equal(afterFail.prepare("SELECT count(*) n FROM schema_migrations WHERE version=32").get().n, 0);
    } finally { afterFail.close(); }
    writeFileSync(mig32, original32);

    const up = ensureDatabase(wsPath, { kind: 'workspace', schemaPath: wsSchema, migrationsDir: migDir, workspaceId: 'role-ws', workspacePath: root });
    try {
      assert.equal(up.schemaVersion, 33);
      assert.equal(cols(up.db, 'agents').includes('role'), false, 'v31->v32 drops agents.role');
      assert.equal(cols(up.db, 'agents').length, 14);
      const rows = up.db.prepare('SELECT id,kind,name,display_name,avatar_color,avatar_seed,base_prompt FROM agents ORDER BY id').all();
      assert.equal(rows.length, 2);
      const mike = rows.find(r => r.id === 'a1'), boss = rows.find(r => r.id === 'Boss');
      assert.deepEqual({ ...mike }, { id: 'a1', kind: 'agent', name: 'architect', display_name: 'Mike', avatar_color: '#123456', avatar_seed: 'seed01', base_prompt: 'keep prompt' });
      assert.deepEqual({ ...boss }, { id: 'Boss', kind: 'human', name: 'human', display_name: 'Boss', avatar_color: '#475569', avatar_seed: 'seed02', base_prompt: '' });
      assert.ok(cols(up.db, 'agent_sessions').includes('role'), 'v31->v32 keeps agent_sessions.role');
    } finally { up.db.close(); }
    const reopen = ensureDatabase(wsPath, { kind: 'workspace', schemaPath: wsSchema, migrationsDir: migDir, workspaceId: 'role-ws', workspacePath: root });
    try { assert.equal(reopen.schemaVersion, 33); assert.deepEqual(reopen.upgradedVersions || [], []); }
    finally { reopen.db.close(); }

    // --- global v24 -> v25 ---
    const gPath = join(root, 'global.db');
    const g = new DatabaseSync(gPath);
    g.exec(readFileSync(globalSchema, 'utf8'));
    g.exec("ALTER TABLE global_agents ADD COLUMN role TEXT NOT NULL DEFAULT ''");
    g.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,24,?,?)').run('role-check', '0.3.0');
    g.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt) VALUES ('ga1','agent','architect','Mike','架构·Arch','#123456','seed01','keep prompt')").run();
    g.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,avatar_color,avatar_seed,base_prompt) VALUES ('gh1','human','human','Boss','真人','#475569','seed02','')").run();
    g.close();
    const gUp = ensureDatabase(gPath, { kind: 'global', schemaPath: globalSchema, instanceId: 'role-check' });
    try {
      assert.equal(gUp.schemaVersion, 25);
      assert.equal(cols(gUp.db, 'global_agents').includes('role'), false, 'v24->v25 drops global_agents.role');
      assert.equal(cols(gUp.db, 'global_agents').length, 11);
      const rows = gUp.db.prepare('SELECT id,kind,name,display_name,avatar_color,avatar_seed,base_prompt FROM global_agents ORDER BY id').all();
      assert.equal(rows.length, 2);
      assert.deepEqual({ ...rows.find(r => r.id === 'ga1') }, { id: 'ga1', kind: 'agent', name: 'architect', display_name: 'Mike', avatar_color: '#123456', avatar_seed: 'seed01', base_prompt: 'keep prompt' });
      assert.deepEqual({ ...rows.find(r => r.id === 'gh1') }, { id: 'gh1', kind: 'human', name: 'human', display_name: 'Boss', avatar_color: '#475569', avatar_seed: 'seed02', base_prompt: '' });
    } finally { gUp.db.close(); }
  } finally { rmSync(root, { recursive: true, force: true }); }
});
