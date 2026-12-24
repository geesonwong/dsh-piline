// 5-Dimensional Automated Database Gate for dsh-piline (Global v25 / Workspace v34 / D1=A):
//   Dim 1: Dual-path schema equivalence (fresh vs legacy v1/v10/v15/v17/v24/v31 upgrades)
//   Dim 2: Global <-> Workspace constraint & trigger symmetry (reverse probes)
//   Dim 3: Zero duplicate B-Tree indexes across every table in both databases
//   Dim 4: Hot query EXPLAIN QUERY PLAN index verification (zero accidental SCAN)
//   Dim 5: Migration step rollback + idempotent resume & Rework round 2/3 outbox probe
//   Dim 6: v33 -> v34 clone:agent merge probe (fixture DB, real migration file, idempotent re-run)

import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
/* 版本号唯一真身在 package.json；只作 meta 占位，读不到时退回 0.0.0（探针会把 db/ 单独复制到临时目录跑）。 */
const PKG_VERSION = (() => { try { return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version; } catch { return '0.0.0'; } })();

const here = fileURLToPath(new URL('.', import.meta.url));
const globalSchemaPath = join(here, 'global/schema.sql');
const globalSeedPath = join(here, 'global/seed.sql');
const workspaceSchemaPath = join(here, 'workspace/schema.sql');
const workspaceSeedPath = join(here, 'workspace/seed.sql');
const workspaceV1SchemaPath = join(here, 'workspace/schema-v1.sql');

const assert = (cond, label) => {
  if (!cond) throw new Error(`assert failed: ${label}`);
};

const rejectOn = (db, label, sql, ...args) => {
  try {
    db.prepare(sql).run(...args);
  } catch (e) {
    console.log(`PASS reject: ${label} (${String(e?.message || e).split('\n')[0]})`);
    return;
  }
  throw new Error(`expected reject: ${label}`);
};

// Load real host migrator & dispatch modules when lib/ is available beside db/
// (falls back cleanly when workspace-prompt.test.mjs copies db/ alone into a temp dir).
async function loadHostModules() {
  const migratorFile = join(here, '../lib/host/core/migrator.js');
  const dispatchFile = join(here, '../lib/host/dispatch.js');
  if (existsSync(migratorFile) && existsSync(dispatchFile)) {
    const migrator = await import(pathToFileURL(migratorFile).href);
    const dispatch = await import(pathToFileURL(dispatchFile).href);
    return {
      ensureDatabase: migrator.ensureDatabase,
      GLOBAL_SCHEMA_VERSION: migrator.GLOBAL_SCHEMA_VERSION,
      WORKSPACE_SCHEMA_VERSION: migrator.WORKSPACE_SCHEMA_VERSION,
      enqueueDispatch: dispatch.enqueueDispatch,
      fromHost: true,
    };
  }
  return { ensureDatabase: null, GLOBAL_SCHEMA_VERSION: 25, WORKSPACE_SCHEMA_VERSION: 34, enqueueDispatch: null, fromHost: false };
}

function tableNames(db) {
  return db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map(r => r.name);
}

function triggerNames(db) {
  return db.prepare("SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name")
    .all()
    .map(r => r.name);
}

function namedIndexNames(db) {
  return db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map(r => r.name);
}

function columnSignature(db, table) {
  return db.prepare(`PRAGMA table_info("${table}")`)
    .all()
    .map(c => `${c.name}|${c.type}|nn=${c.notnull}|pk=${c.pk}`)
    .sort();
}

function normalizeWhere(sql) {
  if (!sql) return '';
  const m = /\bWHERE\b([\s\S]+)$/i.exec(sql);
  return m ? m[1].replace(/\s+/g, ' ').trim().toLowerCase() : '';
}

function indexSignatures(db, table) {
  const list = db.prepare(`PRAGMA index_list("${table}")`).all();
  return list.map(idx => {
    const cols = db.prepare(`PRAGMA index_info("${idx.name}")`)
      .all()
      .sort((a, b) => a.seqno - b.seqno)
      .map(c => c.name);
    const sqlRow = db.prepare("SELECT sql FROM sqlite_master WHERE type='index' AND name=?").get(idx.name);
    const where = idx.partial ? normalizeWhere(sqlRow?.sql || '') : '';
    return {
      name: idx.name,
      unique: Number(idx.unique),
      partial: Number(idx.partial),
      cols,
      where,
      sig: `u=${idx.unique}|p=${idx.partial}|cols=${cols.join(',')}|w=${where}`,
      colKey: `${cols.join(',')}|${idx.partial ? where : ''}`,
    };
  });
}

function assertSchemaEquivalent(label, freshDb, upgradedDb) {
  const tFresh = tableNames(freshDb);
  const tUp = tableNames(upgradedDb);
  assert(JSON.stringify(tFresh) === JSON.stringify(tUp),
    `${label}: table set mismatch\n  fresh:    ${tFresh.join(',')}\n  upgraded: ${tUp.join(',')}`);

  for (const tbl of tFresh) {
    const cFresh = columnSignature(freshDb, tbl);
    const cUp = columnSignature(upgradedDb, tbl);
    assert(JSON.stringify(cFresh) === JSON.stringify(cUp),
      `${label}: columns mismatch on ${tbl}\n  fresh:    ${cFresh.join('; ')}\n  upgraded: ${cUp.join('; ')}`);

    const iFresh = indexSignatures(freshDb, tbl).map(x => x.sig).sort();
    const iUp = indexSignatures(upgradedDb, tbl).map(x => x.sig).sort();
    assert(JSON.stringify(iFresh) === JSON.stringify(iUp),
      `${label}: index signatures mismatch on ${tbl}\n  fresh:    ${iFresh.join('; ')}\n  upgraded: ${iUp.join('; ')}`);
  }

  const idxFresh = namedIndexNames(freshDb);
  const idxUp = namedIndexNames(upgradedDb);
  assert(JSON.stringify(idxFresh) === JSON.stringify(idxUp),
    `${label}: named index set mismatch\n  fresh:    ${idxFresh.join(',')}\n  upgraded: ${idxUp.join(',')}`);

  const trFresh = triggerNames(freshDb);
  const trUp = triggerNames(upgradedDb);
  assert(JSON.stringify(trFresh) === JSON.stringify(trUp),
    `${label}: trigger set mismatch\n  fresh:    ${trFresh.join(',')}\n  upgraded: ${trUp.join(',')}`);

  assert(upgradedDb.prepare('PRAGMA foreign_key_check').all().length === 0, `${label}: foreign_key_check clean`);
  assert(upgradedDb.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', `${label}: integrity_check ok`);
}

function assertZeroDuplicateIndexes(label, db) {
  for (const tbl of tableNames(db)) {
    const sigs = indexSignatures(db, tbl);
    const seen = new Map();
    for (const s of sigs) {
      if (seen.has(s.colKey)) {
        throw new Error(`${label}: duplicate index on ${tbl}(${s.colKey}): ${seen.get(s.colKey)} vs ${s.name}`);
      }
      seen.set(s.colKey, s.name);
    }
  }
}

// Build authentic legacy workspace DB up to `ver` (1..31) from real SQL files.
function buildLegacyWorkspace(dbPath, ver) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=OFF');
  db.exec(readFileSync(workspaceV1SchemaPath, 'utf8'));
  db.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,1,?,?,1)')
    .run('verify-ws', '/tmp/piline-verify');
  const wsDir = join(here, 'workspace');
  const files = readdirSync(wsDir)
    .filter(n => /^\d+_.*\.sql$/.test(n))
    .map(name => ({ name, version: Number((/^(\d+)_/.exec(name) || [])[1] || 0) }))
    .filter(e => e.version > 1 && e.version <= ver)
    .sort((a, b) => a.version - b.version);
  for (const f of files) {
    db.exec('BEGIN IMMEDIATE');
    db.exec(readFileSync(join(wsDir, f.name), 'utf8'));
    db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(f.version);
    db.exec('COMMIT');
  }
  db.prepare('UPDATE workspace_meta SET schema_version=? WHERE id=1').run(ver);
  db.exec('PRAGMA foreign_keys=ON');
  return db;
}

// Build authentic legacy global DB snapshots: v1 (2-table), v10, v15 (missing sort_order), v17.
function buildLegacyGlobal(dbPath, ver, { twoTableOnly = false, missingSortOrder = false } = {}) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(`
    CREATE TABLE global_meta (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      schema_version INTEGER NOT NULL CHECK (schema_version >= 1),
      instance_id TEXT NOT NULL CHECK (length(trim(instance_id)) > 0),
      plugin_version TEXT NOT NULL CHECK (length(trim(plugin_version)) > 0),
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
    ) STRICT;
    CREATE TABLE global_settings (
      key TEXT PRIMARY KEY NOT NULL CHECK (length(trim(key)) > 0),
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
    ) STRICT;
  `);
  db.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)')
    .run(ver, 'verify-instance', PKG_VERSION);
  if (twoTableOnly) return db;

  const hasSort = ver >= 12 && !missingSortOrder;
  const hasOwned = ver >= 17;
  db.exec(`
    CREATE TABLE global_agents (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('agent','human')),
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      display_name TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      avatar_color TEXT NOT NULL DEFAULT '#475569',
      avatar_seed TEXT NOT NULL DEFAULT 'default' CHECK (length(avatar_seed) BETWEEN 1 AND 64),
      base_prompt TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      models_json TEXT NOT NULL DEFAULT '[]',
      ${hasOwned ? "owned_skills_json TEXT NOT NULL DEFAULT '[]'," : ''}
      deleted_at INTEGER,
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
    ) STRICT;
    CREATE TABLE global_agent_skills (
      id TEXT PRIMARY KEY NOT NULL,
      agent_id TEXT NOT NULL,
      skill_key TEXT NOT NULL,
      required INTEGER NOT NULL DEFAULT 0 CHECK (required IN (0,1)),
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      UNIQUE (agent_id, skill_key),
      FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE CASCADE
    ) STRICT;
    CREATE TABLE global_graphs (
      id TEXT PRIMARY KEY NOT NULL,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      description TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      archived_at INTEGER
    ) STRICT;
    CREATE TABLE global_graph_versions (
      id TEXT PRIMARY KEY NOT NULL,
      graph_id TEXT NOT NULL,
      version INTEGER NOT NULL CHECK (version >= 1),
      status TEXT NOT NULL CHECK (status IN ('draft','published')),
      based_on_version_id TEXT,
      default_l1_agent_id TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      published_at INTEGER,
      published_by TEXT,
      UNIQUE (graph_id, version),
      FOREIGN KEY (graph_id) REFERENCES global_graphs(id) ON DELETE CASCADE,
      FOREIGN KEY (default_l1_agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT,
      CHECK ((status='draft' AND published_at IS NULL) OR (status='published' AND published_at IS NOT NULL))
    ) STRICT;
    CREATE TABLE global_graph_nodes (
      id TEXT PRIMARY KEY NOT NULL,
      graph_version_id TEXT NOT NULL,
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('marker','agent','human','collab')),
      node_role TEXT NOT NULL DEFAULT 'normal' CHECK (node_role IN ('start','end','normal')),
      layout_x REAL NOT NULL DEFAULT 0,
      layout_y REAL NOT NULL DEFAULT 0,
      prompt TEXT NOT NULL DEFAULT '',
      outcome TEXT,
      config_json TEXT NOT NULL DEFAULT '{}',
      skills_json TEXT NOT NULL DEFAULT '[]',
      models_json TEXT NOT NULL DEFAULT '[]',
      ${hasOwned ? "owned_skills_json TEXT NOT NULL DEFAULT '[]'," : ''}
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000)
      ${hasSort ? ', sort_order INTEGER NOT NULL DEFAULT 0' : ''},
      UNIQUE (graph_version_id, key),
      FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
      CHECK ((node_role IN ('start','end') AND kind='marker') OR (node_role='normal' AND kind IN ('agent','human','collab')))
    ) STRICT;
    CREATE TABLE global_graph_edges (
      id TEXT PRIMARY KEY NOT NULL,
      graph_version_id TEXT NOT NULL,
      from_key TEXT NOT NULL,
      to_key TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'flow' CHECK (kind IN ('flow','rework')),
      guard_json TEXT,
      max_iterations INTEGER,
      label TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      UNIQUE (graph_version_id, from_key, to_key, kind),
      FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
      FOREIGN KEY (graph_version_id, from_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
      FOREIGN KEY (graph_version_id, to_key) REFERENCES global_graph_nodes(graph_version_id, key) ON DELETE CASCADE ON UPDATE CASCADE,
      CHECK (from_key <> to_key)
    ) STRICT;
    CREATE TABLE global_node_assignments (
      id TEXT PRIMARY KEY NOT NULL,
      graph_version_id TEXT NOT NULL,
      node_key TEXT NOT NULL,
      node_kind TEXT NOT NULL CHECK (node_kind IN ('agent','human','collab')),
      assignee_kind TEXT NOT NULL CHECK (assignee_kind IN ('l1_owner','agent','human')),
      agent_id TEXT,
      agent_snapshot_json TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      updated_at INTEGER NOT NULL DEFAULT (CAST(strftime('%s','now') AS INTEGER) * 1000),
      UNIQUE (graph_version_id, node_key),
      FOREIGN KEY (graph_version_id) REFERENCES global_graph_versions(id) ON DELETE CASCADE,
      FOREIGN KEY (graph_version_id, node_key, node_kind) REFERENCES global_graph_nodes(graph_version_id, key, kind) ON DELETE CASCADE ON UPDATE CASCADE,
      FOREIGN KEY (agent_id) REFERENCES global_agents(id) ON DELETE RESTRICT
    ) STRICT;
    CREATE UNIQUE INDEX uq_global_graph_nodes_key_kind ON global_graph_nodes(graph_version_id, key, kind);
    CREATE INDEX idx_global_graph_versions_graph ON global_graph_versions(graph_id, version DESC);
    CREATE INDEX idx_global_graph_nodes_version ON global_graph_nodes(graph_version_id, node_role);
    CREATE INDEX idx_global_assignments_version ON global_node_assignments(graph_version_id);
  `);
  return db;
}

// Build a v24 legacy global DB: final v25 schema plus agents.role and meta=24.
// Only migration 025 differs between v24 and v25, so this snapshot is schema-exact.
function buildLegacyGlobalV24(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(readFileSync(globalSchemaPath, 'utf8'));
  db.exec("ALTER TABLE global_agents ADD COLUMN role TEXT NOT NULL DEFAULT ''");
  db.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,24,?,?)')
    .run('verify-instance', PKG_VERSION);
  return db;
}

const host = await loadHostModules();
const scratch = mkdtempSync(join(tmpdir(), 'piline-verify-'));

try {
  // ===== Create Fresh Global & Workspace DBs =====
  const freshGlobal = new DatabaseSync(':memory:');
  freshGlobal.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  freshGlobal.exec(readFileSync(globalSchemaPath, 'utf8'));
  freshGlobal.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,25,?,?)')
    .run('verify-instance', PKG_VERSION);
  freshGlobal.exec(readFileSync(globalSeedPath, 'utf8'));

  const freshWs = new DatabaseSync(':memory:');
  freshWs.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000');
  freshWs.exec(readFileSync(workspaceSchemaPath, 'utf8'));
  freshWs.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,32,?,?,1)')
    .run('piline', '/tmp/piline-verify');
  freshWs.exec(readFileSync(workspaceSeedPath, 'utf8'));

  // Basic shape & workspace_settings checks (also serves reverse probe in workspace-prompt.test.mjs)
  assert(tableNames(freshGlobal).length === 13, `expected 13 global tables, got ${tableNames(freshGlobal).length}`);
  assert(tableNames(freshWs).length === 22, `expected 22 workspace tables, got ${tableNames(freshWs).length}`);
  assert(triggerNames(freshGlobal).length === 22, `expected 22 global triggers, got ${triggerNames(freshGlobal).length}`);
  assert(triggerNames(freshWs).length === 28, `expected 28 workspace triggers, got ${triggerNames(freshWs).length}`);
  assert(namedIndexNames(freshGlobal).length === 9, `expected 9 global named indexes, got ${namedIndexNames(freshGlobal).length}`);
  assert(namedIndexNames(freshWs).length === 37, `expected 37 workspace named indexes, got ${namedIndexNames(freshWs).length}`);

  const wsCols = freshWs.prepare("SELECT name,type,\"notnull\",pk FROM pragma_table_info('workspace_settings') ORDER BY name").all();
  assert(wsCols.length === 3 && wsCols.map(c => c.name).join(',') === 'key,updated_at,value', 'workspace_settings columns');
  freshWs.prepare("INSERT INTO workspace_settings (key,value) VALUES ('project_prompt','你好')").run();
  assert(freshWs.prepare("SELECT value FROM workspace_settings WHERE key='project_prompt'").get().value === '你好', 'workspace_settings round-trip');
  rejectOn(freshWs, 'workspace_settings updated_at must be INTEGER', "INSERT INTO workspace_settings (key,value,updated_at) VALUES ('bad','x','oops')");

  // v24 column probes: model moved to graph_sessions; removed from agents & graph_nodes in both DBs
  const colNames = (db, tbl) => db.prepare(`PRAGMA table_info("${tbl}")`).all().map(c => c.name);
  // v32/v25 column probes: agents.role and global_agents.role removed; all other columns remain.
  assert(colNames(freshWs, 'agents').length === 14 && !colNames(freshWs, 'agents').includes('role'), 'v32 workspace agents dropped role and keeps 14 columns');
  assert(colNames(freshGlobal, 'global_agents').length === 11 && !colNames(freshGlobal, 'global_agents').includes('role'), 'v25 global_agents dropped role and keeps 11 columns');
  assert(colNames(freshWs, 'agent_sessions').includes('role') && colNames(freshWs, 'nodes').includes('node_role'), 'v32 unrelated role columns remain');
  assert(!colNames(freshWs, 'agents').includes('model') && !colNames(freshWs, 'agents').includes('models_json'), 'v24 workspace agents dropped model/models_json');
  assert(!colNames(freshWs, 'graph_nodes').includes('models_json'), 'v24 workspace graph_nodes dropped models_json');
  assert(colNames(freshWs, 'graph_sessions').includes('model'), 'v24 workspace graph_sessions has model');
  const wsModelCol = freshWs.prepare("PRAGMA table_info('graph_sessions')").all().find(c => c.name === 'model');
  assert(wsModelCol.notnull === 1 && wsModelCol.dflt_value === "''", 'v24 workspace graph_sessions.model NOT NULL DEFAULT empty string');
  assert(!colNames(freshGlobal, 'global_agents').includes('model') && !colNames(freshGlobal, 'global_agents').includes('models_json'), 'v24 global_agents dropped model/models_json');
  assert(!colNames(freshGlobal, 'global_graph_nodes').includes('models_json'), 'v24 global_graph_nodes dropped models_json');
  assert(colNames(freshGlobal, 'global_graph_sessions').includes('model'), 'v24 global_graph_sessions has model');
  const gModelCol = freshGlobal.prepare("PRAGMA table_info('global_graph_sessions')").all().find(c => c.name === 'model');
  assert(gModelCol.notnull === 1 && gModelCol.dflt_value === "''", 'v24 global_graph_sessions.model NOT NULL DEFAULT empty string');
  // v25 column probe (v28 merged): workspace agent_sessions.model NOT NULL DEFAULT ''
  assert(colNames(freshWs, 'agent_sessions').includes('model'), 'v25/v28 workspace agent_sessions has model');
  const aiModelCol = freshWs.prepare("PRAGMA table_info('agent_sessions')").all().find(c => c.name === 'model');
  assert(aiModelCol.notnull === 1 && aiModelCol.dflt_value === "''", 'v25/v28 workspace agent_sessions.model NOT NULL DEFAULT empty string');
  // v28 merged session probes
  for (const c of ['role','parent_session_id','agent_id','session_id','status','last_active_at','display_name','runtime_name','seq','is_task_owner','spawned_at','closed_at']) assert(colNames(freshWs, 'agent_sessions').includes(c), `v28 agent_sessions has ${c}`);
  // v30 column probe: 会话归档显示标记 archived_at INTEGER 可空（NULL = 未归档）
  assert(colNames(freshWs, 'agent_sessions').includes('archived_at'), 'v30 workspace agent_sessions has archived_at');
  const aiArchiveCol = freshWs.prepare("PRAGMA table_info('agent_sessions')").all().find(c => c.name === 'archived_at');
  assert(aiArchiveCol.type === 'INTEGER' && aiArchiveCol.notnull === 0 && aiArchiveCol.dflt_value === null, 'v30 agent_sessions.archived_at is a nullable INTEGER with no default');
  assert(!tableNames(freshWs).includes('agent_instances'), 'v28 agent_instances table dropped');
  assert(colNames(freshWs, 'nodes').includes('assignee_session_id') && !colNames(freshWs, 'nodes').includes('assignee_agent_instance_id'), 'v28 nodes.assignee_session_id renamed');
  assert(colNames(freshWs, 'tasks').includes('l1_session_id') && !colNames(freshWs, 'tasks').includes('l1_agent_instance_id'), 'v28 tasks.l1_session_id renamed');
  assert(colNames(freshWs, 'node_runs').includes('session_id') && !colNames(freshWs, 'node_runs').includes('agent_instance_id'), 'v28 node_runs.session_id renamed');
  assert(colNames(freshWs, 'task_requests').includes('actor_session_id') && colNames(freshWs, 'task_requests').includes('actor_runtime_session_id'), 'v33 task_requests actor session columns (v28 human_asks rename carried over)');
  assert(colNames(freshWs, 'task_requests').includes('target_session_id') && colNames(freshWs, 'task_requests').includes('target_runtime_session_id'), 'v33 task_requests target session columns (v28 agent_consults rename carried over)');
  // v33 probes: 三张老表已并入请求表，不再存在。
  for (const old of ['task_notices', 'human_asks', 'agent_consults']) assert(!tableNames(freshWs).includes(old), `v33 workspace dropped ${old}`);

  // v26 probes carried into v33: 提问成组列（batch_id / seq / 正文）在请求表上仍 NOT NULL 带默认值
  for (const [col, dflt] of [['batch_id', "''"], ['seq', '0'], ['body', "''"]]) {
    assert(colNames(freshWs, 'task_requests').includes(col), `v33 workspace task_requests has ${col}`);
    const c = freshWs.prepare('PRAGMA table_info(task_requests)').all().find((x) => x.name === col);
    assert(c.notnull === 1 && String(c.dflt_value) === dflt, `v33 workspace task_requests.${col} NOT NULL DEFAULT ${dflt}`);
  }

  // Seed shape
  assert(freshWs.prepare("SELECT id,kind FROM agents WHERE deleted_at IS NULL").get().id === 'Boss', 'workspace seed Boss');
  /* v0.3.0 v20：全局库种子不允许出现真人。 */
  assert(!freshGlobal.prepare("SELECT 1 FROM global_agents WHERE deleted_at IS NULL AND kind='human'").get(), 'global seed has no live human');
  /* v23：两库所有触发器体不得引用错误表名（global 不得出现裸 graph_versions、workspace 不得出现 global_ 前缀表）。 */
  assert(freshGlobal.prepare("SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND sql LIKE '%graph_versions%' AND sql NOT LIKE '%global_graph_versions%'").get().n === 0, 'global triggers reference only global tables');
  assert(freshWs.prepare("SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND sql LIKE '%global_%'").get().n === 0, 'workspace triggers reference only workspace tables');

  // =========================================================================
  // DIM 1: Dual-path schema equivalence (fresh Global v25 / Workspace v34 vs legacy upgrades)
  // =========================================================================
  if (host.ensureDatabase) {
    // Workspace upgrades: v1, v15, v17 (legacy tables), v24 (instance model backfill), v26 (paused rows -> 027), v28 (session rows -> 029 solo rebuild), v29 (archive column -> 030), v31 (agent role column -> 032 drop), v33 (clone:agent rows -> 034 merge, see Dim 5c)
    for (const ver of [1, 15, 17, 24, 26, 28, 29, 31]) {
      const p = join(scratch, `ws-v${ver}.db`);
      const legacy = buildLegacyWorkspace(p, ver);
      if (ver === 17) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','verify-ws','agent','a1','seed01')").run();
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('h1','verify-ws','human','Boss','seed02')").run();
        legacy.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')").run();
        legacy.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
        legacy.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-s','gv1','s','S','marker','start',0)").run();
        legacy.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-e','gv1','e','E','marker','end',1)").run();
        legacy.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','verify-ws','T001','r1','g1','gv1','Legacy Task','a1')").run();
        legacy.prepare("INSERT INTO nodes (id,task_id,display_id,name,kind,node_role) VALUES ('n1','t1','1','Step','agent','normal')").run();
        legacy.prepare("INSERT INTO agent_messages (id,root_session_id,task_id,node_id,from_kind,from_session_id,to_kind,to_agent_id,kind,summary,options_json,multi,status) VALUES ('m-ask','r1','t1','n1','l0','r1','human','h1','ask','Q1?','[\"A\",\"B\"]',0,'pending')").run();
        legacy.prepare("INSERT INTO agent_messages (id,root_session_id,task_id,node_id,from_kind,from_session_id,to_kind,to_session_id,kind,summary,target_node_id,target_session_id,status) VALUES ('m-c','r1','t1','n1','l0','r1','l0','s2','consult','How?','n1','s2','replied')").run();
        legacy.prepare("INSERT INTO agent_messages (id,root_session_id,task_id,node_id,from_kind,from_session_id,to_kind,to_session_id,kind,summary,reply_to_message_id,status) VALUES ('m-cr','r1','t1','n1','l0','s2','l0','r1','consult_reply','Like this','m-c','replied')").run();
        legacy.prepare("INSERT INTO agent_messages (id,root_session_id,task_id,node_id,from_kind,from_session_id,to_kind,to_agent_id,kind,summary,options_json) VALUES ('m-n','r1','t1','n1','l0','r1','human','h1','notify','Heads up','{\"level\":\"warn\",\"body\":\"Detail\"}')").run();
        legacy.prepare("INSERT INTO events (id,task_id,node_id,subject_kind,type,actor_kind,note) VALUES ('ev1','t1','n1','node','node.complete','ui','done')").run();
        legacy.prepare("INSERT INTO task_revisions (id,task_id,revision,event_type,payload_json) VALUES ('tr1','t1',2,'task.update','{\"x\":1}')").run();
        legacy.prepare("INSERT INTO reminders (id,task_id,kind,due_at) VALUES ('rem1','t1','ping',1700000000000)").run();
      }
      if (ver === 24) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','verify-ws','agent','a1','seed01')").run();
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a2','verify-ws','agent','a2','seed02')").run();
        legacy.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')").run();
        legacy.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
        legacy.prepare("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('gs1','gv1','l1','L1 a1','l1_owner',NULL,'zai/glm-5.4')").run();
        legacy.prepare("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('gs2','gv1','s_a2','L2 a2','agent','a2','bailian/qwen-max')").run();
        legacy.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','verify-ws','T001','r1','g1','gv1','V24 Task','a1')").run();
        legacy.prepare("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,session_key,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status) VALUES ('ai-l1','verify-ws','r1','t1','a1','l1','L1',1,1,0,'t001-a1','L1','root','active')").run();
        legacy.prepare("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,session_key,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status) VALUES ('ai-l2','verify-ws','r1','t1','a2','s_a2','ai-l1','L2',0,2,1,'t001-a2','L2','root/t001-a2','active')").run();
        legacy.prepare("INSERT INTO agent_instances (id,workspace_id,root_session_id,task_id,agent_id,session_key,parent_agent_instance_id,kind,is_task_owner,depth,seq,runtime_name,display_name,path,status) VALUES ('ai-miss','verify-ws','r1','t1','a2','s_missing','ai-l1','L2',0,2,2,'t001-miss','Miss','root/t001-miss','active')").run();
      }
      if (ver === 26) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','verify-ws','agent','a1','seed01')").run();
        legacy.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')").run();
        legacy.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
        legacy.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,status_reason) VALUES ('t-paused','verify-ws','T001','r1','g1','gv1','Paused Task','a1','blocked','paused')").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status,status_reason) VALUES ('t-blocked','verify-ws','T002','r1','g1','gv1','Legacy Blocked','a1','blocked','l1-exited')").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status) VALUES ('t-run','verify-ws','T003','r1','g1','gv1','Running Task','a1','running')").run();
      }
      if (ver === 28) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','verify-ws','agent','a1','seed01')").run();
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a2','verify-ws','agent','a2','seed02')").run();
        legacy.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')").run();
        legacy.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
        legacy.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','verify-ws','T001','r1','g1','gv1','V28 Task','a1')").run();
        legacy.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-l1','verify-ws','t1','l1','L1',NULL,'a1','sess-l1','idle','zai/glm-5.4','L1','t001-a1',0,1)").run();
        legacy.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-l2','verify-ws','t1','s_a2','L2','sess-l1','a2','sess-l2','running','bailian/qwen-max','L2','t001-a2',0,0)").run();
      }
      if (ver === 29) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a1','verify-ws','agent','a1','seed01')").run();
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('a2','verify-ws','agent','a2','seed02')").run();
        legacy.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')").run();
        legacy.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','a1')").run();
        legacy.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
        legacy.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','verify-ws','T001','r1','g1','gv1','V29 Task','a1')").run();
        legacy.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-l1','verify-ws','t1','l1','L1',NULL,'a1','sess-l1','idle','zai/glm-5.4','L1','t001-a1',0,1)").run();
        legacy.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-l2','verify-ws','t1','s_a2','L2','sess-l1','a2','sess-l2','running','bailian/qwen-max','L2','t001-a2',1,0)").run();
        legacy.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-solo','verify-ws',NULL,'solo-a1-1','solo',NULL,'a1',NULL,'sess-solo','idle','','A1','solo-a1-1',0,0)").run();
      }
      if (ver === 31) {
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_seed,base_prompt) VALUES ('a-role','verify-ws','agent','architect','Mike','架构·Arch','seed31','keep prompt')").run();
        legacy.prepare("INSERT INTO agents (id,workspace_id,kind,name,display_name,role,avatar_seed) VALUES ('h-role','verify-ws','human','human','Boss','真人','seed32')").run();
      }
      legacy.close();
      const up = host.ensureDatabase(p, { kind: 'workspace', schemaPath: workspaceSchemaPath, workspaceId: 'verify-ws', workspacePath: '/tmp/piline-verify' });
      assert(up.schemaVersion === 34, `workspace v${ver} -> v34 schemaVersion`);
      assertSchemaEquivalent(`workspace v${ver}->v34`, freshWs, up.db);
      assertZeroDuplicateIndexes(`workspace v${ver}->v34`, up.db);
      assert(up.db.prepare("SELECT value FROM workspace_settings WHERE key='v19_config_mirror_pending'").get()?.value === '1',
        `workspace v${ver}->v19 leaves config-mirror pending flag`);
      if (ver === 28) {
        // v29 重建 agent_sessions：v28 的 L1 / L2 行必须原样保留，global_agent_id 取 NULL，临时表不残留
        const l1 = up.db.prepare("SELECT * FROM agent_sessions WHERE id='ai-l1'").get();
        const l2 = up.db.prepare("SELECT * FROM agent_sessions WHERE id='ai-l2'").get();
        assert(l1 && l2 && l1.role === 'L1' && l2.role === 'L2' && l1.global_agent_id === null && l2.global_agent_id === null, 'v28->v29 session rows preserved with global_agent_id NULL');
        assert(l1.model === 'zai/glm-5.4' && l2.model === 'bailian/qwen-max' && l2.parent_session_id === 'sess-l1', 'v28->v29 session rows keep model / parent');
        assert(up.db.prepare("SELECT count(*) n FROM sqlite_master WHERE name='agent_sessions_new'").get().n === 0, 'v28->v29 drops agent_sessions_new');
      }
      if (ver === 29) {
        // v30 只加可空列：v29 的 L1 / L2 / solo 行与数据原样保留，archived_at 全部 NULL
        const rows = up.db.prepare("SELECT id,role,status,archived_at FROM agent_sessions ORDER BY id").all();
        assert(rows.length === 3 && rows.every(r => r.archived_at === null), `v29->v30 rows keep archived_at NULL: ${JSON.stringify(rows)}`);
        assert(rows.map(r => r.role).join(',') === 'L1,L2,solo', 'v29->v30 keeps L1 / L2 / solo rows');
        assert(rows.find(r => r.id === 'ai-l2').status === 'running' && rows.find(r => r.id === 'ai-l1').status === 'idle', 'v29->v30 leaves status untouched');
      }
      if (ver === 31) {
        assert(!colNames(up.db, 'agents').includes('role'), 'v31->v32 drops agents.role');
        assert(colNames(up.db, 'agents').length === 14, 'v31->v32 keeps all other agent columns');
        const kept = up.db.prepare("SELECT id,name,display_name,avatar_seed,base_prompt FROM agents ORDER BY id").all();
        assert(kept.length === 2 && kept[0].name === 'architect' && kept[0].display_name === 'Mike' && kept[0].base_prompt === 'keep prompt' && kept[1].name === 'human' && kept[1].display_name === 'Boss',
          `v31->v32 preserves agent rows/data: ${JSON.stringify(kept)}`);
        assert(colNames(up.db, 'agent_sessions').includes('role'), 'v31->v32 keeps agent_sessions.role');
      }
      if (ver === 17) {
        // Verify lossless data migration
        const ask = up.db.prepare("SELECT * FROM task_requests WHERE id='m-ask'").get();
        assert(ask && ask.kind === 'ask' && ask.title === 'Q1?' && ask.options_json === '["A","B"]', 'v17->v18 migrated human_asks, v33 carried into task_requests(kind=ask)');
        assert(ask.batch_id === 'm-ask' && ask.seq === 0 && ask.body === '', 'v25->v26 backfilled human_asks.batch_id = id, v33 detail -> body');
        const consult = up.db.prepare("SELECT * FROM task_requests WHERE id='m-c'").get();
        assert(consult && consult.kind === 'consult' && consult.reply_text === 'Like this' && consult.status === 'replied', 'v17->v18 merged consult_reply into agent_consults, v33 carried into task_requests(kind=consult)');
        const notice = up.db.prepare("SELECT * FROM task_requests WHERE id='m-n'").get();
        assert(notice && notice.kind === 'notice' && notice.status === 'none' && notice.level === 'warn' && notice.body === 'Detail', 'v17->v18 migrated task_notices, v33 carried into task_requests(kind=notice)');
        const ev = up.db.prepare("SELECT * FROM task_events WHERE id='ev1'").get();
        assert(ev && ev.actor_kind === 'human', 'v17->v18 normalized actor_kind ui->human');
        const tr = up.db.prepare("SELECT * FROM task_events WHERE id='tr1'").get();
        assert(tr && tr.seq === 2 && tr.type === 'task.update', 'v17->v18 merged task_revisions into task_events');
        assert(colNames(up.db, 'agent_sessions').includes('model'), 'v17->v28 agent_sessions.model exists');
      }
      if (ver === 24) {
        assert(up.db.prepare("SELECT model FROM agent_sessions WHERE id='ai-l1'").get().model === 'zai/glm-5.4', 'v24->v28 merged L1 agent_sessions.model');
        assert(up.db.prepare("SELECT model FROM agent_sessions WHERE id='ai-l2'").get().model === 'bailian/qwen-max', 'v24->v28 merged L2 agent_sessions.model');
        assert(up.db.prepare("SELECT model FROM agent_sessions WHERE id='ai-miss'").get().model === '', 'v24->v28 missing session keeps empty string');
      }
      if (ver === 26) {
        const pausedTask = up.db.prepare("SELECT status,status_reason FROM tasks WHERE id='t-paused'").get();
        assert(pausedTask.status === 'paused' && pausedTask.status_reason === null, 'v26->v27 paused row promoted to status=paused with status_reason=NULL');
        const blockedTask = up.db.prepare("SELECT status,status_reason FROM tasks WHERE id='t-blocked'").get();
        assert(blockedTask.status === 'running' && blockedTask.status_reason === null, 'v26->v27 legacy blocked row downgraded to running (task-level blocked removed)');
        assert(up.db.prepare("SELECT status FROM tasks WHERE id='t-run'").get().status === 'running', 'v26->v27 running row untouched');
        rejectOn(up.db, 'v27 tasks.status rejects blocked', "INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id,status) VALUES ('t-bad','verify-ws','T009','r1','g1','gv1','Bad','a1','blocked')");
      }
      up.db.close();
    }

    // Global upgrades: v1 (2-table), v10, v15 (missing sort_order), v17 (with duplicate agent names & owned_skills_json), v24 (role column -> 025 drop)
    const globalCases = [
      { label: 'global v1(2-table)->v25', ver: 1, opts: { twoTableOnly: true } },
      { label: 'global v10->v25', ver: 10, opts: {} },
      { label: 'global v15(missing sort_order)->v25', ver: 15, opts: { missingSortOrder: true } },
      { label: 'global v17->v25', ver: 17, opts: {} },
      { label: 'global v24->v25', ver: 24, opts: {} },
    ];
    for (const c of globalCases) {
      const p = join(scratch, `${c.label.replace(/[^a-z0-9]/gi, '_')}.db`);
      const legacy = c.ver === 24 ? buildLegacyGlobalV24(p) : buildLegacyGlobal(p, c.ver, c.opts);
      if (c.ver === 24) {
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,avatar_seed,base_prompt) VALUES ('ga-role','agent','architect','Mike','架构·Arch','seed24','keep prompt')").run();
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,avatar_seed) VALUES ('gh-role','human','human','Boss','真人','seed25')").run();
      }
      if (c.ver === 15) {
        legacy.prepare("INSERT INTO global_agents (id,kind,name,avatar_seed) VALUES ('ga1','agent','ga1','seed01')").run();
        legacy.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg1','k1','G')").run();
        legacy.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id,published_at) VALUES ('ggv1','gg1',1,'published','ga1',1700000000000)").run();
        legacy.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES ('ggn-e','ggv1','end','E','marker','end',400,0)").run();
        legacy.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y) VALUES ('ggn-s','ggv1','start','S','marker','start',0,0)").run();
      }
      if (c.ver === 17) {
        const skillJson = JSON.stringify([{ name: 'verify-pkg', files: { 'SKILL.md': '---\nname: verify-pkg\ndescription: Extracted package\n---\nbody\n', 'notes/a.txt': 'hi' } }]);
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,avatar_seed,owned_skills_json) VALUES ('ga-1','agent','dup-name','A1','seed01',?)").run(skillJson);
        legacy.prepare("INSERT INTO global_agents (id,kind,name,avatar_seed,owned_skills_json) VALUES ('ga-2','agent','dup-name','seed02','[]')").run();
        /* v20 前置数据：真人 + 角色显示名 Agent + 一张带 human 指派的图，验证 019/020 全链清洗。 */
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,avatar_seed) VALUES ('g-h1','human','human','Boss','seed03')").run();
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,avatar_seed) VALUES ('g-h2','human','human_2','旧真人','seed04')").run();
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,role,avatar_seed) VALUES ('ga-dev','agent','larry','Larry（Dev）','开发','seed05')").run();
        legacy.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg2','k2','G2')").run();
        legacy.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('ggv2','gg2',1,'draft','ga-1')").run();
        legacy.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('ggn2-h','ggv2','n1','拍板','human','normal')").run();
        legacy.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json) VALUES ('gna2','ggv2','n1','human','human','g-h1','{\"name\":\"Boss\"}')").run();
        legacy.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('ggn2-a','ggv2','n2','施工','agent','normal')").run();
        legacy.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('gna3','ggv2','n2','agent','agent','ga-dev')").run();
        /* v23 判据前置：一条指向软删 Agent 的 default_l1 与一条悬空指派。 */
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,avatar_seed,deleted_at) VALUES ('ga-old','agent','ga-old','A1','seed06',1)").run();
        legacy.prepare("INSERT INTO global_agents (id,kind,name,display_name,avatar_seed,deleted_at) VALUES ('ga-larry','agent','larry','Larry · 已废弃','seed07',1)").run(); // v23 映射表命中：larry → developer
        legacy.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg3','k3','G3')").run();
        legacy.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('ggv3','gg3',1,'draft','ga-larry')").run();
        legacy.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('ggn3','ggv3','n1','施工','agent','normal')").run();
        legacy.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('gna4','ggv3','n1','agent','agent','ga-larry')").run();
      }
      legacy.close();
      const up = host.ensureDatabase(p, { kind: 'global', schemaPath: globalSchemaPath, seedPath: globalSeedPath, instanceId: 'verify-instance' });
    assert(up.schemaVersion === 25, `${c.label} schemaVersion`);
      assertSchemaEquivalent(c.label, freshGlobal, up.db);
      assertZeroDuplicateIndexes(c.label, up.db);
      if (c.ver === 15) {
        const ordered = up.db.prepare("SELECT key, sort_order FROM global_graph_nodes WHERE graph_version_id='ggv1' ORDER BY sort_order").all();
        assert(ordered.map(r => r.key).join(',') === 'start,end', 'v15 preflight backfilled sort_order cleanly');
      }
      if (c.ver === 17) {
        const pkg = up.db.prepare("SELECT * FROM skill_packages WHERE name='verify-pkg'").get();
        assert(pkg && pkg.description === 'Extracted package', 'v17->v18 extracted skill_packages');
        const files = up.db.prepare('SELECT rel_path, content FROM skill_package_files WHERE package_id=? ORDER BY rel_path').all(pkg.id);
        assert(files.length === 2 && files[1].rel_path === 'notes/a.txt', 'v17->v18 extracted skill_package_files');
        /* v20 判据：全局库零活真人、human 指派 agent_id=NULL、快照保留、角色全称 slug。 */
        assert(up.db.prepare("SELECT count(*) n FROM global_agents WHERE kind='human' AND deleted_at IS NULL").get().n === 0, 'v17->v20 zero live global humans');
        assert(up.db.prepare("SELECT deleted_at IS NOT NULL FROM global_agents WHERE id='g-h1'").get() && up.db.prepare("SELECT name FROM global_agents WHERE id='g-h1'").get().name.startsWith('human_archived_'), 'v20 archived human name');
        const na2 = up.db.prepare("SELECT assignee_kind, agent_id, agent_snapshot_json FROM global_node_assignments WHERE id='gna2'").get();
        assert(na2.assignee_kind === 'human' && na2.agent_id === null && na2.agent_snapshot_json === '{"name":"Boss"}', 'v20 human assignment NULL + snapshot kept');
        assert(up.db.prepare("SELECT name FROM global_agents WHERE id='ga-dev'").get().name === 'developer', 'v20 role full-name slug');
        /* v21 判据：每个版本一个 l1 会话 + agent/human 会话，指派回填 session_key。 */
        const gsnames = up.db.prepare("SELECT key, kind, agent_id FROM global_graph_sessions WHERE graph_version_id='ggv2' ORDER BY key").all();
        assert(JSON.stringify(gsnames.map(r => [r.key, r.kind, r.agent_id])) === JSON.stringify([['human','human',null],['l1','l1_owner',null],['s_gadev','agent','ga-dev']]),
          `v21 global sessions per version: ${JSON.stringify(gsnames)}`);
        assert(up.db.prepare("SELECT session_key FROM global_node_assignments WHERE id='gna2'").get().session_key === 'human', 'v21 global human assignment session_key');
        assert(up.db.prepare("SELECT session_key FROM global_node_assignments WHERE id='gna3'").get().session_key === 's_gadev', 'v21 global agent assignment session_key');
        /* v22 判据：l1 会话默认名 = L1 <slug>。 */
        assert(up.db.prepare("SELECT name FROM global_graph_sessions WHERE graph_version_id='ggv2' AND key='l1'").get().name === 'L1 dup_name', 'v22 l1 session renamed to L1 <slug>');
        /* v23 判据：指向软删 Agent 的指针已修复到同 display_name 的活 Agent，指派回填 session_key。 */
                const na4 = up.db.prepare("SELECT agent_id, session_key FROM global_node_assignments WHERE id='gna4'").get();
                assert(up.db.prepare("SELECT count(*) n FROM global_graph_versions gv JOIN global_agents a ON a.id=gv.default_l1_agent_id WHERE a.deleted_at IS NOT NULL").get().n === 0, 'v23 zero stale default_l1');
        assert(up.db.prepare("SELECT count(*) n FROM global_node_assignments na JOIN global_agents a ON a.id=na.agent_id WHERE na.assignee_kind='agent' AND a.deleted_at IS NOT NULL").get().n === 0, 'v23 zero stale agent assignments');
        assert(up.db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND sql LIKE '%graph_versions%' AND sql NOT LIKE '%global_graph_versions%'").get().n === 0, 'v23 global trigger bodies reference only global tables');
        assert(up.db.prepare('PRAGMA foreign_key_check').all().length === 0, 'v17->v20 zero FK violations');
      }
      if (c.ver === 24) {
        assert(!colNames(up.db, 'global_agents').includes('role'), 'v24->v25 drops global_agents.role');
        assert(colNames(up.db, 'global_agents').length === 11, 'v24->v25 keeps all other global agent columns');
        const kept = up.db.prepare("SELECT id,name,display_name,avatar_seed,base_prompt FROM global_agents ORDER BY id").all();
        assert(kept.length === 2 && kept[0].id === 'ga-role' && kept[0].name === 'architect' && kept[0].display_name === 'Mike' && kept[0].base_prompt === 'keep prompt' && kept[1].id === 'gh-role' && kept[1].name === 'human' && kept[1].display_name === 'Boss',
          `v24->v25 preserves global agent rows/data: ${JSON.stringify(kept)}`);
      }
      up.db.close();
    }
  console.log('PASS [Dim 1] Dual-path schema equivalence (Workspace v1/v15/v17/v24/v26/v28/v29/v31 -> v34 & Global v1/v10/v15-no-sort/v17/v24 -> v25)');
  } else {
    console.log('PASS [Dim 1] Fresh schema shape verified (standalone db/ mode)');
  }

  // =========================================================================
  // DIM 2: Dual-DB symmetry & reverse probes (Global + Workspace)
  // =========================================================================
  // --- Global probes ---
  freshGlobal.prepare("INSERT INTO global_agents (id,kind,name,avatar_seed) VALUES ('g-lead','agent','g-lead','seed01')").run();
  freshGlobal.prepare("INSERT INTO global_agents (id,kind,name,avatar_seed) VALUES ('g-dev','agent','g-dev','seed02')").run();
  rejectOn(freshGlobal, 'global duplicate active agent name', "INSERT INTO global_agents (id,kind,name,avatar_seed) VALUES ('g-dup','agent','g-lead','seed03')");
  freshGlobal.prepare("INSERT INTO global_agents (id,kind,name,avatar_seed,deleted_at) VALUES ('g-del','agent','g-lead','seed04',1700000000000)").run();
  freshGlobal.prepare("INSERT INTO global_graphs (id,key,name) VALUES ('gg1','flow1','Flow')").run();
  rejectOn(freshGlobal, 'global default_l1 human on insert', "INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('ggv-bad','gg1',1,'draft','Boss')");
  freshGlobal.prepare("INSERT INTO global_graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('ggv1','gg1',1,'draft','g-lead')").run();
  rejectOn(freshGlobal, 'global default_l1 human on update', "UPDATE global_graph_versions SET default_l1_agent_id='Boss' WHERE id='ggv1'");
  freshGlobal.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gs','ggv1','s','Start','marker','start',0)").run();
  freshGlobal.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn1','ggv1','n1','Work','agent','normal',1)").run();
  freshGlobal.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn2','ggv1','n2','Gate','human','normal',2)").run();
  freshGlobal.prepare("INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('ge','ggv1','e','End','marker','end',3)").run();
  rejectOn(freshGlobal, 'global assignment l1_owner with non-null agent_id', "INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ga-bad1','ggv1','n1','agent','l1_owner','g-lead')");
  rejectOn(freshGlobal, 'global assignment human node with agent assignee', "INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ga-bad2','ggv1','n2','human','agent','g-lead')");
  rejectOn(freshGlobal, 'global edge leaving end', "INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge-bad1','ggv1','e','n1','flow')");
  rejectOn(freshGlobal, 'global edge entering start', "INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge-bad2','ggv1','n2','s','flow')");
  rejectOn(freshGlobal, 'global rework missing guard', "INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge-bad3','ggv1','n2','n1','rework')");
  freshGlobal.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ga1','ggv1','n1','agent','agent','g-dev')").run();
  /* v0.3.0 v20：human 指派 agent_id 为 NULL（快照表达），且不允许 agent 形态指派 human 节点。 */
  freshGlobal.prepare("INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ga2','ggv1','n2','human','human',NULL)").run();
  rejectOn(freshGlobal, 'global l1_owner session with agent', "INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('ggs-bad','ggv1','l1b','L1B','l1_owner','g-lead')");
  rejectOn(freshGlobal, 'global agent session without agent', "INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('ggs-bad2','ggv1','s_x','X','agent',NULL)");
  rejectOn(freshGlobal, 'global human assignment with non-null agent_id', "INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('ga2-bad','ggv1','n2','human','human','no-such-agent')");
  freshGlobal.prepare("INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('ggs-l1','ggv1','l1','L1 g-lead','l1_owner',NULL,'zai/glm-5.4')").run();
  assert(freshGlobal.prepare("SELECT model FROM global_graph_sessions WHERE id='ggs-l1'").get().model === 'zai/glm-5.4', 'global_graph_sessions.model round-trip');
  rejectOn(freshGlobal, 'global_graph_sessions model must not be NULL', "INSERT INTO global_graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('ggs-null','ggv1','s_null','N','agent','g-dev',NULL)");
  freshGlobal.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge1','ggv1','s','n1','flow')").run();
  freshGlobal.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2','ggv1','n1','n2','flow')").run();
  freshGlobal.prepare("INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge3','ggv1','n2','e','flow')").run();
  freshGlobal.prepare("UPDATE global_graph_versions SET status='published', published_at=1700000000000 WHERE id='ggv1'").run();
  for (const [label, sql] of [
    ['global published version update (published_by)', "UPDATE global_graph_versions SET published_by='x' WHERE id='ggv1'"],
    ['global published version update (draft_revision)', "UPDATE global_graph_versions SET draft_revision=2 WHERE id='ggv1'"],
    ['global published version delete', "DELETE FROM global_graph_versions WHERE id='ggv1'"],
    ['global published node insert', "INSERT INTO global_graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('gx','ggv1','x','X','agent','normal')"],
    ['global published node update', "UPDATE global_graph_nodes SET name='X' WHERE id='gn1'"],
    ['global published node delete', "DELETE FROM global_graph_nodes WHERE id='gn1'"],
    ['global published edge insert', "INSERT INTO global_graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('gex','ggv1','n1','e','flow')"],
    ['global published edge update', "UPDATE global_graph_edges SET label='X' WHERE id='ge1'"],
    ['global published edge delete', "DELETE FROM global_graph_edges WHERE id='ge1'"],
    ['global published assignment insert', "INSERT INTO global_node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('gax','ggv1','n1','agent','agent','g-dev')"],
    ['global published assignment update', "UPDATE global_node_assignments SET agent_id='g-lead' WHERE id='ga1'"],
    ['global published assignment delete', "DELETE FROM global_node_assignments WHERE id='ga1'"],
  ]) rejectOn(freshGlobal, label, sql);

  // --- Workspace probes ---
  freshWs.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('test_lead','piline','agent','test_lead','lead01')").run();
  freshWs.prepare("INSERT INTO agents (id,workspace_id,kind,name,avatar_seed) VALUES ('test_dev','piline','agent','test_dev','dev001')").run();
  freshWs.prepare("INSERT INTO task_events (id,subject_kind,type) VALUES ('ev_ws','workspace','workspace.prompt.save')").run();
  rejectOn(freshWs, 'task_events bogus subject_kind', "INSERT INTO task_events (id,subject_kind,type) VALUES ('ev_bad','bogus','x')");
  rejectOn(freshWs, 'task_events bogus actor_kind', "INSERT INTO task_events (id,subject_kind,type,actor_kind) VALUES ('ev_bad2','task','x','ui')");
  rejectOn(freshWs, 'task_events bogus payload_json', "INSERT INTO task_events (id,subject_kind,type,payload_json) VALUES ('ev_bad3','task','x','{bad')");
  /* v33：三张老表已并入请求表，约束探针改打 task_requests（老表不存在时的 rejectOn 是空转）。 */
  rejectOn(freshWs, 'task_requests ask invalid options_json', "INSERT INTO task_requests (id,kind,root_session_id,recipient_kind,title,options_json,status) VALUES ('ha_bad','ask','r1','human','Q','{bad json','pending')");
  rejectOn(freshWs, 'task_requests ask bogus status', "INSERT INTO task_requests (id,kind,root_session_id,recipient_kind,title,status) VALUES ('ha_bad2','ask','r1','human','Q','bogus')");
  rejectOn(freshWs, 'task_requests consult bogus status', "INSERT INTO task_requests (id,kind,root_session_id,recipient_kind,body,status) VALUES ('ac_bad','consult','r1','agent','Q','bogus')");
  rejectOn(freshWs, 'task_requests notice bogus variant', "INSERT INTO task_requests (id,kind,root_session_id,recipient_kind,variant,title,status) VALUES ('tn_bad','notice','r1','human','ask','T','none')");
  rejectOn(freshWs, 'task_requests notice bogus level', "INSERT INTO task_requests (id,kind,root_session_id,recipient_kind,level,title,status) VALUES ('tn_bad2','notice','r1','human','fatal','T','none')");

  freshWs.prepare("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','piline','dev','开发')").run();
  rejectOn(freshWs, 'workspace default_l1 human', "INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv_bad','g1',1,'draft','Boss')");
  freshWs.prepare("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft','test_lead')").run();
  freshWs.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('s','gv1','s','开始','marker','start',0)").run();
  freshWs.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('n1','gv1','n1','筛选','agent','normal',1)").run();
  freshWs.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('n2','gv1','n2','验收','human','normal',2)").run();
  freshWs.prepare("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('e','gv1','e','完成','marker','end',3)").run();
  freshWs.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge1','gv1','s','n1','flow')").run();
  freshWs.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge2','gv1','n1','n2','flow')").run();
  freshWs.prepare("INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge3','gv1','n2','e','flow')").run();
  freshWs.prepare("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na1','gv1','n1','agent','agent','test_lead')").run();
  freshWs.prepare("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('na2','gv1','n2','human','human','Boss')").run();
  freshWs.prepare("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('gs-l1','gv1','l1','L1 test_lead','l1_owner',NULL,'zai/glm-5.4')").run();
  assert(freshWs.prepare("SELECT model FROM graph_sessions WHERE id='gs-l1'").get().model === 'zai/glm-5.4', 'graph_sessions.model round-trip');
  rejectOn(freshWs, 'graph_sessions model must not be NULL', "INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id,model) VALUES ('gs-null','gv1','s_null','N','agent','test_dev',NULL)");
  rejectOn(freshWs, 'workspace draft human assignment with agent', "UPDATE node_assignments SET assignee_kind='agent', agent_id='test_lead' WHERE id='na2'");
  rejectOn(freshWs, 'workspace draft edge from end', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge_bad','gv1','e','n1','flow')");
  rejectOn(freshWs, 'workspace rework missing guard', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('ge_bad3','gv1','n2','n1','rework')");
  freshWs.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run();
  for (const [label, sql] of [
    ['workspace published node insert', "INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role) VALUES ('x','gv1','x','X','agent','normal')"],
    ['workspace published node update', "UPDATE graph_nodes SET name='x' WHERE id='n1'"],
    ['workspace published node delete', "DELETE FROM graph_nodes WHERE id='n1'"],
    ['workspace published edge insert', "INSERT INTO graph_edges (id,graph_version_id,from_key,to_key,kind) VALUES ('x','gv1','n1','e','flow')"],
    ['workspace published assignment insert', "INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id) VALUES ('x','gv1','n1','agent','agent','test_lead')"],
    ['workspace published version update', "UPDATE graph_versions SET published_by='x' WHERE id='gv1'"],
    ['workspace published version delete', "DELETE FROM graph_versions WHERE id='gv1'"],
  ]) rejectOn(freshWs, label, sql);
  const badRole = freshWs.prepare("SELECT count(*) n FROM agent_sessions WHERE (role = 'solo') != (task_id IS NULL)").get().n;
  assert(badRole === 0, `v29 invariant: solo <=> task_id IS NULL (L1/L2 rows must carry task_id), violations=${badRole}`);
  console.log('PASS [Dim 2] Dual-DB symmetry & reverse probes (Global + Workspace)');

  // =========================================================================
  // DIM 3: Zero duplicate B-Tree indexes across both databases
  // =========================================================================
  assertZeroDuplicateIndexes('freshGlobal', freshGlobal);
  assertZeroDuplicateIndexes('freshWs', freshWs);
  console.log('PASS [Dim 3] Zero duplicate B-Tree indexes on Global (13 tables) & Workspace (22 tables)');

  // =========================================================================
  // DIM 4: Hot query EXPLAIN QUERY PLAN index guard (zero accidental SCAN)
  // =========================================================================
  // Populate sample runtime rows so SQLite's planner reflects real hot queries.
  freshWs.prepare("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','piline','T001','root-1','g1','gv1','测试任务','test_lead')").run();
  freshWs.prepare("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ns','t1','S','s','开始','marker','start','completed',0)").run();
  freshWs.prepare("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn1','t1','1','n1','筛选','agent','normal','not_started',1,'test_lead','问清楚')").run();
  freshWs.prepare("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,prompt) VALUES ('nn2','t1','2','n2','验收','human','normal','not_started',0,'Boss','人看')").run();
  freshWs.prepare("INSERT INTO nodes (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready) VALUES ('ne','t1','E','e','完成','marker','end','not_started',0)").run();
  freshWs.prepare("INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind) VALUES ('ne1','t1','nn1','nn2','flow')").run();
  freshWs.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner,spawned_at) VALUES ('ai1','piline','t1','l1','L1',NULL,'test_lead','sess-1','idle','','test_lead','lead-t1',0,1,1700000000000)").run();
  assert(freshWs.prepare("SELECT model FROM agent_sessions WHERE id='ai1'").get().model === '', 'agent_sessions.model defaults to empty string');
  freshWs.prepare("UPDATE agent_sessions SET model='zai/glm-5.4' WHERE id='ai1'").run();
  assert(freshWs.prepare("SELECT model FROM agent_sessions WHERE id='ai1'").get().model === 'zai/glm-5.4', 'agent_sessions.model round-trip');
  rejectOn(freshWs, 'agent_sessions model must not be NULL',
    "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,runtime_name,seq,is_task_owner) VALUES ('ai-null','piline','t1','s_dev','L2','sess-1','test_dev','sess-2','planned',NULL,'dev-t1',1,0)");
  freshWs.prepare("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,runtime_name,seq,is_task_owner) VALUES ('ai-null','piline','t1','s_dev','L2','sess-1','test_dev','sess-2','planned','','dev-t1',1,0)").run();
  rejectOn(freshWs, 'agent_sessions session_id unique (partial)', "UPDATE agent_sessions SET session_id='sess-1' WHERE id='ai-null'");
  rejectOn(freshWs, 'agent_sessions task_id + session_key unique', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,runtime_name,seq,is_task_owner) VALUES ('ai-dup','piline','t1','s_dev','L2','sess-1','test_dev','dup-t1',2,0)");
  rejectOn(freshWs, 'agent_sessions workspace_id + runtime_name unique', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,runtime_name,seq,is_task_owner) VALUES ('ai-dup2','piline','t1','s_dev2','L2','sess-1','test_dev','dev-t1',2,0)");
  rejectOn(freshWs, 'agent_sessions L1 parent must be NULL', "UPDATE agent_sessions SET parent_session_id='sess-1' WHERE id='ai1'");
  rejectOn(freshWs, 'agent_sessions L1 requires is_task_owner', "UPDATE agent_sessions SET is_task_owner=0 WHERE id='ai1'");
  // v29 solo（Agent 直接对话）不变量与反向探针：solo 行不挂任务；L1/L2 行必挂任务；共享 Agent 走 global_agent_id。
  const soloIns = (id, agent, global) => `INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,global_agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('${id}','piline',NULL,'solo-x','solo',NULL,${agent},${global},'sess-${id}','idle','','X','rt-${id}',0,0)`;
  freshWs.exec(soloIns('ai-solo', "'test_lead'", 'NULL'));
  assert(freshWs.prepare("SELECT task_id, global_agent_id FROM agent_sessions WHERE id='ai-solo'").get().task_id === null, 'v29 solo row persists with task_id NULL');
  freshWs.exec(soloIns('ai-solo-g', 'NULL', "'shared-agent-1'"));
  rejectOn(freshWs, 'v29 solo: agent_id and global_agent_id are mutually exclusive', soloIns('ai-solo-both', "'test_lead'", "'shared-agent-1'"));
  rejectOn(freshWs, 'v29 solo: one of agent_id / global_agent_id is required', soloIns('ai-solo-none', 'NULL', 'NULL'));
  rejectOn(freshWs, 'v29 solo: task_id must be NULL', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-solo-task','piline','t1','solo-t','solo',NULL,'test_lead','sess-solo-t','idle','','X','rt-solo-t',0,0)");
  rejectOn(freshWs, 'v29 solo: parent_session_id must be NULL', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-solo-par','piline',NULL,'solo-p','solo','sess-1','test_lead','sess-solo-p','idle','','X','rt-solo-p',0,0)");
  rejectOn(freshWs, 'v29 solo: is_task_owner must be 0', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-solo-own','piline',NULL,'solo-o','solo',NULL,'test_lead','sess-solo-o','idle','','X','rt-solo-o',0,1)");
  rejectOn(freshWs, 'v29 solo: agent_id FK must reference agents', soloIns('ai-solo-fk', "'no-such-agent'", 'NULL'));
  rejectOn(freshWs, 'v29 L2 requires task_id', "INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('ai-l2-notask','piline',NULL,'solo-n','L2','sess-1','test_lead','sess-l2-notask','idle','','X','rt-l2-notask',0,0)");
  rejectOn(freshWs, 'v29 L1 forbids global_agent_id', "UPDATE agent_sessions SET global_agent_id='shared-agent-1' WHERE id='ai1'");
  rejectOn(freshWs, 'v29 L2 forbids global_agent_id', "UPDATE agent_sessions SET global_agent_id='shared-agent-1' WHERE id='ai-null'");
  rejectOn(freshWs, 'agent_sessions role vocabulary is L1/L2/solo only', "INSERT INTO agent_sessions (id,workspace_id,task_id,role,runtime_name,is_task_owner) VALUES ('as-bad2','piline','t1','solo-chat','x0',0)");
  rejectOn(freshWs, 'agent_sessions role vocabulary rejects L0', "INSERT INTO agent_sessions (id,workspace_id,task_id,role,runtime_name,is_task_owner) VALUES ('as-bad','piline','t1','L0','l0',0)");
  // v30 会话归档探针：archived_at 只是显示标记（NULL / 正整数毫秒时间戳），非法值必须被数据库拒绝，且不触碰 status。
  assert(freshWs.prepare("SELECT archived_at FROM agent_sessions WHERE id='ai-solo'").get().archived_at === null, 'v30 archived_at defaults to NULL');
  freshWs.prepare("UPDATE agent_sessions SET archived_at=? WHERE id='ai-solo'").run(1700000000000);
  assert(freshWs.prepare("SELECT archived_at FROM agent_sessions WHERE id='ai-solo'").get().archived_at === 1700000000000, 'v30 archived_at round-trip');
  freshWs.prepare("UPDATE agent_sessions SET archived_at=NULL WHERE id='ai-solo'").run();
  rejectOn(freshWs, 'v30 archived_at rejects zero', "UPDATE agent_sessions SET archived_at=0 WHERE id='ai-solo'");
  rejectOn(freshWs, 'v30 archived_at rejects negative', "UPDATE agent_sessions SET archived_at=-1 WHERE id='ai-solo'");
  rejectOn(freshWs, 'v30 archived_at rejects text', "UPDATE agent_sessions SET archived_at='later' WHERE id='ai-solo'");
  const badArchive = freshWs.prepare("SELECT count(*) n FROM agent_sessions WHERE archived_at IS NOT NULL AND NOT (typeof(archived_at)='integer' AND archived_at > 0)").get().n;
  assert(badArchive === 0, `v30 invariant: archived_at is NULL or a positive integer, violations=${badArchive}`);
  // 反向探针：绕过 CHECK 塞入非法 archived_at，不变量查询必须抓到（验证探针本身有效）
  freshWs.exec('PRAGMA ignore_check_constraints=ON');
  freshWs.prepare("UPDATE agent_sessions SET archived_at=-7 WHERE id='ai-solo'").run();
  freshWs.exec('PRAGMA ignore_check_constraints=OFF');
  assert(freshWs.prepare("SELECT count(*) n FROM agent_sessions WHERE archived_at IS NOT NULL AND NOT (typeof(archived_at)='integer' AND archived_at > 0)").get().n === 1, 'v30 invariant catches an illegal archived_at');
  freshWs.prepare("UPDATE agent_sessions SET archived_at=NULL WHERE id='ai-solo'").run();
  freshWs.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,node_id,actor_session_id,recipient_kind,title,status,timeout_at) VALUES ('ha1','ask','root-1','t1','nn1','ai1','human','Q?','pending',1800000000000)").run();
  freshWs.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,node_id,actor_session_id,recipient_kind,target_node_id,target_runtime_session_id,body,status) VALUES ('ac1','consult','root-1','t1','nn1','ai1','agent','nn2','sess-2','C?','pending')").run();
  freshWs.prepare("INSERT INTO task_events (id,task_id,subject_kind,type,actor_session_id) VALUES ('ev-actor','t1','node','x','ai1')").run();
  freshWs.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,variant,title,actor_session_id,recipient_kind,status) VALUES ('tn-actor','notice','root-1','t1','notify','T','ai1','human','none')").run();
  freshWs.prepare("INSERT INTO task_artifacts (id,task_id,kind,value,created_by_session_id) VALUES ('art-actor','t1','evidence','v','ai1')").run();
  rejectOn(freshWs, 'task_requests actor_session_id FK must reference agent_sessions', "INSERT INTO task_requests (id,kind,root_session_id,task_id,actor_session_id,recipient_kind,title,status) VALUES ('ha_bad_fk','ask','r1','t1','no-such-session','human','Q?','pending')");
  // v33 表规则探针：通知/提问不得带目标三项；通知状态恒为无需回应；互问必须指定目标环节。
  rejectOn(freshWs, 'v33 ask with target_node_id rejected', "INSERT INTO task_requests (id,kind,root_session_id,task_id,recipient_kind,title,status,target_node_id) VALUES ('tr-bad1','ask','r1','t1','human','Q?','pending','nn1')");
  rejectOn(freshWs, 'v33 notice with status pending rejected', "INSERT INTO task_requests (id,kind,root_session_id,task_id,recipient_kind,title,status) VALUES ('tr-bad2','notice','r1','t1','human','T','pending')");
  // 互问的目标环节可为空（按 Agent 路由且对方无负责环节），但目标 Agent 与目标环节不得同时为空（契约补正 1）。
  rejectOn(freshWs, 'v33 consult with neither target_node_id nor target_agent_id rejected', "INSERT INTO task_requests (id,kind,root_session_id,task_id,recipient_kind,body,status) VALUES ('tr-bad3','consult','r1','t1','agent','C?','pending')");
  freshWs.prepare("INSERT INTO task_requests (id,kind,root_session_id,task_id,recipient_kind,body,status,target_agent_id) VALUES ('ac-no-node','consult','root-1','t1','agent','C2?','pending','test_lead')").run();
  freshWs.prepare("DELETE FROM task_requests WHERE id='ac-no-node'").run();

  const eqpChecks = [
    {
      name: 'task_requests ask timeout sweep',
      index: 'ix_task_requests_timeout',
      sql: "SELECT id FROM task_requests WHERE kind='ask' AND status='pending' AND timeout_at IS NOT NULL AND timeout_at < ? ORDER BY timeout_at LIMIT 20",
      params: [Date.now()],
      noTempBtree: true,
    },
    {
      name: 'task_requests consult route lookup',
      index: 'ix_task_requests_route',
      sql: "SELECT id FROM task_requests WHERE kind='consult' AND task_id=? AND actor_session_id=? AND target_node_id=? AND status='pending'",
      params: ['t1', 'ai1', 'nn2'],
    },
    {
      name: 'task_requests timeline by task',
      index: 'ix_task_requests_task',
      sql: 'SELECT id FROM task_requests WHERE task_id=? ORDER BY created_at DESC LIMIT 50',
      params: ['t1'],
      noTempBTree: true,
    },
    {
      name: 'dispatches due queue',
      index: 'ix_dispatches_due',
      sql: "SELECT * FROM dispatches WHERE state='pending' AND next_at<=? ORDER BY next_at, created_at LIMIT 10",
      params: [Date.now()],
      noTempBtree: true,
    },
    {
      name: 'agent_sessions by task+role',
      index: 'ix_agent_sessions_task',
      sql: "SELECT id FROM agent_sessions WHERE task_id=? AND role='L2'",
      params: ['t1'],
    },
    {
      name: 'agent_sessions solo chats by agent',
      index: 'ix_agent_sessions_solo',
      sql: "SELECT id FROM agent_sessions WHERE role='solo' AND agent_id=? ORDER BY last_active_at DESC LIMIT 20",
      params: ['test_lead'],
    },
    {
      name: 'agent_sessions solo chats by shared agent',
      index: 'ix_agent_sessions_solo_global',
      sql: "SELECT id FROM agent_sessions WHERE role='solo' AND global_agent_id=? ORDER BY last_active_at DESC LIMIT 20",
      params: ['shared-agent-1'],
    },
    {
      name: 'agent_sessions by session_id',
      index: 'ux_ai_session',
      sql: 'SELECT id FROM agent_sessions WHERE session_id=?',
      params: ['sess-1'],
    },
    {
      name: 'node_edges incoming lookup',
      index: 'ix_node_edges_incoming',
      sql: "SELECT from_node_id FROM node_edges WHERE task_id=? AND to_node_id=? AND kind='flow'",
      params: ['t1', 'nn2'],
    },
    {
      name: 'tasks active list',
      index: 'ix_tasks_active',
      sql: 'SELECT id, display_id, title, status, temp_dir FROM tasks WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 10',
      params: [],
      noTempBtree: true,
    },
  ];

  for (const q of eqpChecks) {
    const rows = freshWs.prepare(`EXPLAIN QUERY PLAN ${q.sql}`).all(...q.params);
    const details = rows.map(r => String(r.detail || '')).join(' | ');
    assert(details.includes(q.index), `EQP [${q.name}] expected index ${q.index}, got: ${details}`);
    assert(!/\bSCAN\s+\w+\b/.test(details.replace(/USING (?:COVERING )?INDEX \S+/g, '')), `EQP [${q.name}] unexpected table SCAN: ${details}`);
    if (q.noTempBtree) {
      assert(!details.includes('USE TEMP B-TREE FOR ORDER BY'), `EQP [${q.name}] unexpected temp B-tree sort: ${details}`);
    }
    console.log(`PASS EQP [${q.name}]: ${details}`);
  }
  console.log(`PASS [Dim 4] Hot query EXPLAIN QUERY PLAN guard (${eqpChecks.length}/${eqpChecks.length} indexed, zero accidental SCAN)`);

  // =========================================================================
  // DIM 5: Migration step rollback & Rework round 2/3 outbox probe
  // =========================================================================
  if (host.ensureDatabase && host.enqueueDispatch) {
    // 5a. Fault injection at step k=17 -> rolls back cleanly to k-1=16, then resumes idempotently to 34
    const migDir = join(scratch, 'fault-migs');
    cpSync(join(here, 'workspace'), migDir, { recursive: true });
    const step17Path = join(migDir, '017_owned_skills.sql');
    const originalStep17 = readFileSync(step17Path, 'utf8');
    writeFileSync(step17Path, `${originalStep17}\nINSERT INTO __piline_injected_boom__ VALUES (1);\n`);

    const faultDbPath = join(scratch, 'rollback-test.db');
    const legacy15 = buildLegacyWorkspace(faultDbPath, 15);
    legacy15.close();

    let caught = null;
    try {
      host.ensureDatabase(faultDbPath, {
        kind: 'workspace',
        schemaPath: workspaceSchemaPath,
        migrationsDir: migDir,
        workspaceId: 'verify-rb',
        workspacePath: '/tmp/piline-rb',
      });
    } catch (err) {
      caught = err;
    }
    assert(caught !== null, 'fault-injected migration step 17 must throw');

    const checkDb = new DatabaseSync(faultDbPath);
    const verAfterFail = checkDb.prepare('SELECT schema_version FROM workspace_meta WHERE id=1').get().schema_version;
    const migsAfterFail = checkDb.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(r => r.version);
    const leakedCol = checkDb.prepare("SELECT count(*) n FROM pragma_table_info('agents') WHERE name='owned_skills_json'").get().n;
    checkDb.close();
    assert(verAfterFail === 16, `expected schema_version=16 after step 17 fault, got ${verAfterFail}`);
    assert(migsAfterFail.includes(16) && !migsAfterFail.includes(17) && !migsAfterFail.includes(18) && !migsAfterFail.includes(19) && !migsAfterFail.includes(20) && !migsAfterFail.includes(21) && !migsAfterFail.includes(22) && !migsAfterFail.includes(23) && !migsAfterFail.includes(24) && !migsAfterFail.includes(25) && !migsAfterFail.includes(26) && !migsAfterFail.includes(27) && !migsAfterFail.includes(28) && !migsAfterFail.includes(29) && !migsAfterFail.includes(30) && !migsAfterFail.includes(31) && !migsAfterFail.includes(32) && !migsAfterFail.includes(33) && !migsAfterFail.includes(34),
      `schema_migrations stopped at 16: [${migsAfterFail.join(',')}]`);
    assert(leakedCol === 0, 'step 17 ALTER TABLE rolled back completely (no leaked owned_skills_json column)');

    // Restore step 17 and resume idempotently to v34
    writeFileSync(step17Path, originalStep17);
    const resumed = host.ensureDatabase(faultDbPath, {
      kind: 'workspace',
      schemaPath: workspaceSchemaPath,
      migrationsDir: migDir,
      workspaceId: 'verify-rb',
      workspacePath: '/tmp/piline-rb',
    });
    assert(resumed.schemaVersion === 34, `resumed migration reaches 34, got ${resumed.schemaVersion}`);
    const migsAfterResume = resumed.db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(r => r.version);
    assert(migsAfterResume.includes(16) && migsAfterResume.includes(17) && migsAfterResume.includes(18) && migsAfterResume.includes(19) && migsAfterResume.includes(20) && migsAfterResume.includes(21) && migsAfterResume.includes(22) && migsAfterResume.includes(23) && migsAfterResume.includes(24) && migsAfterResume.includes(25) && migsAfterResume.includes(26) && migsAfterResume.includes(27) && migsAfterResume.includes(28) && migsAfterResume.includes(29) && migsAfterResume.includes(30) && migsAfterResume.includes(31) && migsAfterResume.includes(32) && migsAfterResume.includes(33) && migsAfterResume.includes(34),
      `schema_migrations contains 16..34 after resume: [${migsAfterResume.join(',')}]`);
    assertSchemaEquivalent('rollback-resumed v15->v34', freshWs, resumed.db);
    resumed.db.close();
    console.log('PASS [Dim 5a] Migration step k=17 fault rolls back to k-1=16 and resumes idempotently to 34');

    // 5b. Rework round 1/2/3 causal outbox probe (enqueueDispatch with distinct causeId)
    const r1 = host.enqueueDispatch(freshWs, {
      taskId: 't1', nodeId: 'nn1', targetSessionId: 'sess-1', targetRole: 'L2',
      type: 'node.ready', causeId: 'iter:1.rw:0', payload: { round: 1 },
    });
    const r1Dup = host.enqueueDispatch(freshWs, {
      taskId: 't1', nodeId: 'nn1', targetSessionId: 'sess-1', targetRole: 'L2',
      type: 'node.ready', causeId: 'iter:1.rw:0', payload: { round: 1 },
    });
    const r2 = host.enqueueDispatch(freshWs, {
      taskId: 't1', nodeId: 'nn1', targetSessionId: 'sess-1', targetRole: 'L2',
      type: 'node.ready', causeId: 'iter:2.rw:1', payload: { round: 2, rework: true },
    });
    const r3 = host.enqueueDispatch(freshWs, {
      taskId: 't1', nodeId: 'nn1', targetSessionId: 'sess-1', targetRole: 'L2',
      type: 'node.ready', causeId: 'iter:3.rw:2', payload: { round: 3, rework: true },
    });
    assert(r1 === 'enqueued', 'round 1 enqueued');
    assert(r1Dup === 'duplicate', 'same-round refill stays idempotent');
    assert(r2 === 'enqueued', 'rework round 2 enqueued (not swallowed by dedupe_key)');
    assert(r3 === 'enqueued', 'rework round 3 enqueued (not swallowed by dedupe_key)');
    const rows = freshWs.prepare("SELECT cause_id FROM dispatches WHERE task_id='t1' AND node_id='nn1' AND type='node.ready' ORDER BY rowid").all();
    assert(rows.map(r => r.cause_id).join(',') === 'iter:1.rw:0,iter:2.rw:1,iter:3.rw:2',
      `expected 3 causal dispatches, got: ${rows.map(r => r.cause_id).join(',')}`);
    console.log('PASS [Dim 5b] Rework round 1/2/3 causal outbox dispatches all enqueued & same-round deduped');
  } else {
    console.log('PASS [Dim 5] Skipped host-coupled runtime probes in standalone db/ copy');
  }

  // =========================================================================
  // DIM 6: v33 -> v34 clone:agent 合并迁移探针（夹具库走真实迁移文件 034；无 lib/ 时直接执行迁移 SQL）
  // =========================================================================
  {
    const migDir34 = join(scratch, 'migs-034');
    cpSync(join(here, 'workspace'), migDir34, { recursive: true });
    const mig34SqlPath = join(migDir34, '034_clone_agent_merge.sql');
    const mig34Sql = readFileSync(mig34SqlPath, 'utf8');
    const p34 = join(scratch, 'clone-merge-v33.db');
    const OLD = 'clone:agent:11111111-1111-4111-8111-111111111111'; // 唯一目标（裸 uuid 行）
    const TGT = '11111111-1111-4111-8111-111111111111';
    const NOTGT = 'clone:agent:33333333-3333-4333-8333-333333333333'; // 无目标
    const MULTI = 'clone:agent:44444444-4444-4444-8444-444444444444'; // 两个目标
    const MT_BARE = '44444444-4444-4444-8444-444444444444';
    const MT_ORIGIN = '55555555-5555-4555-8555-555555555555';
    const DEAD = 'clone:agent:66666666-6666-4666-8666-666666666666'; // 早已软删的旧行（deleted_at 原值须保留）
    const DEAD_TGT = '66666666-6666-4666-8666-666666666666';
    const HUMAN = 'clone:agent:Geeson'; // 合法真人 id，必须原样
    const legacy33 = buildLegacyWorkspace(p34, 33);
    const ins33 = (sql, ...args) => legacy33.prepare(sql).run(...args);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color) VALUES (?,'verify-ws','agent','shared_old','Old Tom','oldseed','#111111')", OLD);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color,origin_template_id) VALUES (?,'verify-ws','agent','tom','Tom','newseed','#222222',?)", TGT, TGT);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color) VALUES (?,'verify-ws','agent','shared_none','NoTarget','noseed','#333333')", NOTGT);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color) VALUES (?,'verify-ws','agent','shared_multi','Multi','mseed','#444444')", MULTI);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color) VALUES (?,'verify-ws','agent','mt_bare','MT Bare','mbare','#555555')", MT_BARE);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color,origin_template_id) VALUES (?,'verify-ws','agent','mt_origin','MT Origin','morigin','#666666',?)", MT_ORIGIN, MULTI.slice('clone:agent:'.length));
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color) VALUES (?,'verify-ws','human','human','Geeson','hseed','#777777')", HUMAN);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color,deleted_at) VALUES (?,'verify-ws','agent','shared_dead','Dead Old','dseed','#888888',1700000000123)", DEAD);
    ins33("INSERT INTO agents (id,workspace_id,kind,name,display_name,avatar_seed,avatar_color,origin_template_id) VALUES (?,'verify-ws','agent','dead','Dead New','dnew','#999999',?)", DEAD_TGT, DEAD_TGT);
    ins33("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g1','verify-ws','k1','G')");
    ins33("INSERT INTO graphs (id,workspace_id,key,name) VALUES ('g2','verify-ws','k2','G2')");
    ins33("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv1','g1',1,'draft',?)", OLD);
    ins33("INSERT INTO graph_versions (id,graph_id,version,status,default_l1_agent_id) VALUES ('gv2','g2',1,'draft',?)", NOTGT);
    ins33("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-s','gv1','s','S','marker','start',0)");
    ins33("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-a','gv1','a','A','agent','normal',1)");
    ins33("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-h','gv1','h','H','human','normal',2)");
    ins33("INSERT INTO graph_nodes (id,graph_version_id,key,name,kind,node_role,sort_order) VALUES ('gn-e','gv1','e','E','marker','end',3)");
    ins33("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,session_key) VALUES ('na-a','gv1','a','agent','agent',?,'s_old')", OLD);
    ins33("INSERT INTO node_assignments (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,session_key) VALUES ('na-h','gv1','h','human','human',?,'s_human')", HUMAN);
    ins33("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('gs-a','gv1','s_old','Old', 'agent', ?)", OLD);
    ins33("INSERT INTO graph_sessions (id,graph_version_id,key,name,kind,agent_id) VALUES ('gs-h','gv1','s_human','Geeson','human', ?)", HUMAN);
    legacy33.prepare("UPDATE graph_versions SET status='published', published_at=1700000000000 WHERE id='gv1'").run(); // 已发布版本里的指针也必须被修
    ins33("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t1','verify-ws','T034','r1','g1','gv1','Clone Merge',?)", OLD);
    ins33("INSERT INTO tasks (id,workspace_id,display_id,root_session_id,graph_id,graph_version_id,title,l1_agent_id) VALUES ('t2','verify-ws','T035','r2','g1','gv1','Dead Clone',?)", DEAD);
    ins33("INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,assignee_agent_id) VALUES ('n-a','t1','1','A','agent','normal',?)", OLD);
    ins33("INSERT INTO nodes (id,task_id,display_id,name,kind,node_role,assignee_agent_id) VALUES ('n-h','t1','2','H','human','normal',?)", HUMAN);
    ins33("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('as-l1','verify-ws','t1','l1','L1',NULL,?,'sess-l1','idle','','L1','t034-l1',0,1)", OLD);
    ins33("INSERT INTO agent_sessions (id,workspace_id,task_id,session_key,role,parent_session_id,agent_id,session_id,status,model,display_name,runtime_name,seq,is_task_owner) VALUES ('as-solo','verify-ws',NULL,'solo-old','solo',NULL,?,'sess-solo','idle','','Old','solo-old',0,0)", OLD);
    ins33("INSERT INTO task_requests (id,kind,root_session_id,task_id,actor_agent_id,recipient_kind,title,status) VALUES ('tr-n','notice','r1','t1',?,'human','Heads up','none')", OLD);
    ins33("INSERT INTO task_requests (id,kind,root_session_id,task_id,actor_agent_id,recipient_kind,target_agent_id,title,status) VALUES ('tr-c','consult','r1','t1',?,'agent',?,'How?','replied')", OLD, OLD);
    ins33("INSERT INTO task_events (id,task_id,seq,subject_kind,type,actor_agent_id) VALUES ('ev-1','t1',1,'task','note',?)", OLD);
    legacy33.close();

    let up34;
    if (host.ensureDatabase) {
      up34 = host.ensureDatabase(p34, { kind: 'workspace', schemaPath: workspaceSchemaPath, migrationsDir: migDir34, workspaceId: 'verify-ws', workspacePath: '/tmp/piline-verify' });
    } else {
      const d = new DatabaseSync(p34);
      d.exec('BEGIN IMMEDIATE');
      d.exec(mig34Sql);
      // 与 migrator.recordMigration 同形：补记 schema_migrations（v1 夹具库由迁移引擎现建，standalone 下手工建）
      d.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT');
      d.prepare("INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (34,'034_clone_agent_merge.sql','',0)").run();
      d.prepare('UPDATE workspace_meta SET schema_version=34 WHERE id=1').run();
      d.exec('COMMIT');
      up34 = { db: d, schemaVersion: 34 };
    }
    const db34 = up34.db;
    assert(up34.schemaVersion === 34, `v33 -> v34 schemaVersion, got ${up34.schemaVersion}`);
    assert(db34.prepare('SELECT 1 FROM schema_migrations WHERE version=34').get() !== undefined, 'v34 recorded in schema_migrations');
    assertSchemaEquivalent('clone-merge v33->v34', freshWs, db34); // 含三只摘掉的不可变触发器原样挂回

    // (1) 九处引用全部改指目标行
    const refs = [
      ['tasks.l1_agent_id', 'SELECT l1_agent_id v FROM tasks WHERE id=?', 't1'],
      ['nodes.assignee_agent_id', 'SELECT assignee_agent_id v FROM nodes WHERE id=?', 'n-a'],
      ['node_assignments.agent_id', "SELECT agent_id v FROM node_assignments WHERE id=?", 'na-a'],
      ['graph_versions.default_l1_agent_id', "SELECT default_l1_agent_id v FROM graph_versions WHERE id=?", 'gv1'],
      ['graph_sessions.agent_id', "SELECT agent_id v FROM graph_sessions WHERE id=?", 'gs-a'],
      ['agent_sessions.agent_id', "SELECT agent_id v FROM agent_sessions WHERE id IN ('as-l1','as-solo')"],
      ['task_requests.actor_agent_id', "SELECT actor_agent_id v FROM task_requests WHERE id IN ('tr-n','tr-c')"],
      ['task_requests.target_agent_id', "SELECT target_agent_id v FROM task_requests WHERE id='tr-c'"],
      ['task_events.actor_agent_id', "SELECT actor_agent_id v FROM task_events WHERE id='ev-1'"],
    ];
    for (const [label, sql, id] of refs) {
      const rows = db34.prepare(sql).all(...(id ? [id] : [])).map(r => r.v);
      assert(rows.length > 0, `v34 ${label}: fixture row present`);
      assert(rows.every(v => v === TGT), `v34 ${label} -> target row, got [${rows.join(',')}]`);
    }
    assert(db34.prepare("SELECT count(*) n FROM tasks t JOIN nodes n ON n.task_id=t.id WHERE t.l1_agent_id<>? AND n.id='n-a'").get(TGT).n === 0, 'v34 no stray task pointer');
    // (2) 旧行软删、不物理删除；目标行沿用旧行名字与头像
    const oldRow = db34.prepare('SELECT deleted_at, display_name FROM agents WHERE id=?').get(OLD);
    assert(oldRow && oldRow.deleted_at !== null && Number(oldRow.deleted_at) > 0, 'v34 old clone row soft-deleted (row kept)');
    const tgtRow = db34.prepare('SELECT display_name, avatar_seed, avatar_color, deleted_at, origin_template_id FROM agents WHERE id=?').get(TGT);
    assert(tgtRow && tgtRow.display_name === 'Tom' && tgtRow.avatar_seed === 'newseed' && tgtRow.avatar_color === '#222222' && tgtRow.deleted_at === null && tgtRow.origin_template_id === TGT, `v34 target row keeps its own name/avatar (the live configured identity), got ${JSON.stringify(tgtRow)}`);
    assert(tgtRow.deleted_at === null && tgtRow.origin_template_id === TGT, 'v34 target row stays live with its origin_template_id');
    // (2b) 早已软删的旧行：引用照样改指，deleted_at 保留原值
    assert(db34.prepare("SELECT l1_agent_id v FROM tasks WHERE id='t2'").get().v === DEAD_TGT, 'v34 reference of already-deleted old row -> target row');
    const deadRow = db34.prepare('SELECT deleted_at FROM agents WHERE id=?').get(DEAD);
    assert(deadRow && deadRow.deleted_at === 1700000000123, `v34 pre-existing deleted_at preserved, got ${deadRow?.deleted_at}`);
    assert(db34.prepare('SELECT deleted_at FROM agents WHERE id=?').get(DEAD_TGT).deleted_at === null, 'v34 target of already-deleted old row stays live');
    // (3) 无目标 / 多目标的旧行保持原样，不猜
    const nt = db34.prepare('SELECT deleted_at, display_name FROM agents WHERE id=?').get(NOTGT);
    assert(nt.deleted_at === null && nt.display_name === 'NoTarget', 'v34 old row without target left untouched');
    assert(db34.prepare("SELECT default_l1_agent_id v FROM graph_versions WHERE id='gv2'").get().v === NOTGT, 'v34 references of targetless old row left untouched');
    const mt = db34.prepare('SELECT deleted_at FROM agents WHERE id=?').get(MULTI);
    assert(mt.deleted_at === null, 'v34 old row with two targets left untouched');
    assert(db34.prepare('SELECT deleted_at FROM agents WHERE id=?').get(MT_BARE).deleted_at === null
      && db34.prepare('SELECT deleted_at FROM agents WHERE id=?').get(MT_ORIGIN).deleted_at === null, 'v34 both candidates of ambiguous old row left untouched');
    // (4) human 行及其引用原样
    const human = db34.prepare('SELECT deleted_at, display_name, avatar_seed FROM agents WHERE id=?').get(HUMAN);
    assert(human && human.deleted_at === null && human.display_name === 'Geeson' && human.avatar_seed === 'hseed', 'v34 human clone:agent:Geeson row untouched');
    assert(db34.prepare("SELECT agent_id v FROM node_assignments WHERE id='na-h'").get().v === HUMAN
      && db34.prepare("SELECT agent_id v FROM graph_sessions WHERE id='gs-h'").get().v === HUMAN
      && db34.prepare("SELECT assignee_agent_id v FROM nodes WHERE id='n-h'").get().v === HUMAN, 'v34 human references untouched');
    // (5) 幂等：把迁移 SQL 原样再跑一遍，全部业务表逐行不变
    const dumpAll = (d) => JSON.stringify(tableNames(d).filter(t => t !== 'schema_migrations')
      .map(t => [t, d.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
    const before34 = dumpAll(db34);
    db34.exec('BEGIN IMMEDIATE');
    db34.exec(mig34Sql);
    db34.exec('COMMIT');
    assert(dumpAll(db34) === before34, 'v34 migration re-run is a no-op (idempotent)');
    assert(db34.prepare('PRAGMA foreign_key_check').all().length === 0, 'v34 foreign_key_check');
    console.log('PASS [Dim 6] v33->v34 clone:agent merge: 9 reference columns redirected, old row soft-deleted, target takes name/avatar, no-target/multi-target/human untouched, idempotent re-run');

  }

  assert(freshWs.prepare('PRAGMA foreign_key_check').all().length === 0, 'workspace foreign_key_check');
  assert(freshGlobal.prepare('PRAGMA foreign_key_check').all().length === 0, 'global foreign_key_check');
  assert(freshWs.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', 'workspace integrity_check');
  assert(freshGlobal.prepare('PRAGMA integrity_check').get().integrity_check === 'ok', 'global integrity_check');
  freshWs.close();
  freshGlobal.close();
  console.log('ALL PASS');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
