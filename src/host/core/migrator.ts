// Dual-database independent migration engine (Global DB + Workspace DB).
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, unlinkSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { backupDatabase, openDatabase, readSchemaVersion, withImmediateTx, type Row } from './db.js';
import { prepareWorkspaceDbPath } from './paths.js';
import { parseSkillFrontmatter } from '../../shared/owned-skills.js';

export const GLOBAL_SCHEMA_VERSION = 25, WORKSPACE_SCHEMA_VERSION = 32, SCHEMA_VERSION = WORKSPACE_SCHEMA_VERSION;
const MIGRATIONS_DDL = 'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY NOT NULL, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT;';
const GLOBAL_COL_REPAIRS: Array<[number, string, string, string]> = [
  [3, 'global_agents', 'models_json', "TEXT NOT NULL DEFAULT '[]'"],
  [6, 'global_graph_nodes', 'skills_json', "TEXT NOT NULL DEFAULT '[]'"],
  [6, 'global_graph_nodes', 'models_json', "TEXT NOT NULL DEFAULT '[]'"],
  [17, 'global_agents', 'owned_skills_json', "TEXT NOT NULL DEFAULT '[]'"],
  [17, 'global_graph_nodes', 'owned_skills_json', "TEXT NOT NULL DEFAULT '[]'"],
];
const sha256Short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const tableExists = (db: Row, name: string) => Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
const hasColumn = (db: Row, table: string, col: string) => tableExists(db, table) && db.prepare(`PRAGMA table_info(${table})`).all().some((r: Row) => r.name === col);

export function pruneBackups(backupDir: string, keep = 5): string[] {
  if (!existsSync(backupDir)) return [];
  const files = readdirSync(backupDir).filter((n: string) => n.endsWith('.db')).sort(), remove = files.slice(0, Math.max(0, files.length - keep));
  for (const name of remove) { try { unlinkSync(join(backupDir, name)); } catch (e) { console.warn('[piline] migration best-effort step failed:', (e as { message?: string })?.message || e); } }
  return remove;
}
export function backupWithRotation(db: Row, dataDir: string, keep = 5): string {
  const backupDir = join(dataDir, 'backup'), target = join(backupDir, `piline-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  backupDatabase(db, target); pruneBackups(backupDir, keep);
  return target;
}
function recordMigration(tx: Row, version: number, name: string, checksum: string, meta?: string) {
  tx.exec(MIGRATIONS_DDL);
  tx.prepare('INSERT OR REPLACE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)').run(version, name, checksum, Date.now());
  if (meta) tx.prepare(`UPDATE ${meta} SET schema_version=?, updated_at=? WHERE id=1`).run(version, Date.now());
}
function seedBaselineMigration(tx: Row, current: number) {
  tx.exec(MIGRATIONS_DDL);
  if (!tx.prepare('SELECT 1 FROM schema_migrations LIMIT 1').get()) tx.prepare('INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?,?,?,?)').run(current, 'legacy_baseline', '', Date.now());
}

export function syncGlobalSkillPackages(tx: Row): number {
  if (!tableExists(tx, 'skill_packages') || !tableExists(tx, 'skill_package_files')) return 0;
  let synced = 0;
  const desired = new Set<string>();
  const now = Date.now(), insFile = tx.prepare('INSERT INTO skill_package_files (package_id, rel_path, content, is_binary) VALUES (?,?,?,0)');
  for (const tbl of ['global_agents', 'global_graph_nodes']) {
    if (!hasColumn(tx, tbl, 'owned_skills_json')) continue;
    /* 新版本取代老版本：工作流只取每个图的最新版本（草稿优先于已发布），老版本的内嵌 Skill 不再进入公共目录。 */
    const sql = tbl === 'global_graph_nodes'
      ? `SELECT n.owned_skills_json FROM global_graph_nodes n JOIN global_graph_versions v ON v.id=n.graph_version_id
         WHERE n.owned_skills_json IS NOT NULL AND n.owned_skills_json <> '[]'
           AND v.id=(SELECT gv.id FROM global_graph_versions gv WHERE gv.graph_id=v.graph_id ORDER BY gv.version DESC LIMIT 1)`
      : `SELECT owned_skills_json FROM ${tbl} WHERE owned_skills_json IS NOT NULL AND owned_skills_json <> '[]'`;
    for (const row of tx.prepare(sql).all()) {
      let list: unknown; try { list = JSON.parse(String(row.owned_skills_json || '[]')); } catch { continue; }
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const name = typeof item?.name === 'string' ? item.name.trim() : '';
        if (!name || !item?.files || typeof item.files !== 'object' || Array.isArray(item.files)) continue;
        desired.add(name);
        const entries = Object.entries(item.files).filter(([r, c]) => typeof r === 'string' && r.trim() !== '' && typeof c === 'string').sort(([a], [b]) => a.localeCompare(b));
        if (!entries.length) continue;
        const header = parseSkillFrontmatter(entries.find(([r]) => r === 'SKILL.md')?.[1] || '');
        const desc = String(header?.description || '').trim().slice(0, 500);
        const hash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
        const prev = tx.prepare('SELECT id, content_hash FROM skill_packages WHERE name=?').get(name);
        if (prev?.content_hash === hash) continue;
        const pkgId = prev?.id || randomUUID();
        if (prev) { tx.prepare('UPDATE skill_packages SET description=?, content_hash=?, updated_at=? WHERE id=?').run(desc, hash, now, pkgId); tx.prepare('DELETE FROM skill_package_files WHERE package_id=?').run(pkgId); }
        else tx.prepare('INSERT INTO skill_packages (id, name, description, content_hash, created_at, updated_at) VALUES (?,?,?,?,?,?)').run(pkgId, name, desc, hash, now, now);
        for (const [rel, content] of entries) insFile.run(pkgId, rel, String(content));
        synced++;
      }
    }
  }
  /* 清掉不再被当前版本引用的旧包（被新版本取代后残留的专属 Skill）。 */
  for (const pkg of tx.prepare('SELECT id, name FROM skill_packages').all()) {
    if (desired.has(String(pkg.name))) continue;
    tx.prepare('DELETE FROM skill_package_files WHERE package_id=?').run(pkg.id);
    tx.prepare('DELETE FROM skill_packages WHERE id=?').run(pkg.id);
  }
  return synced;
}

function preflightGlobal(db: Row, current: number, schemaPath: string) {
  let effectiveCurrent = current, createdDesignTables = false;
  withImmediateTx(db, tx => {
    seedBaselineMigration(tx, current);
    if (!tableExists(tx, 'global_agents')) {
      const schemaSql = readFileSync(schemaPath, 'utf8');
      tx.exec(schemaSql); createdDesignTables = true; effectiveCurrent = GLOBAL_SCHEMA_VERSION;
      return recordMigration(tx, GLOBAL_SCHEMA_VERSION, 'preflight_v18_design_tables', sha256Short(schemaSql), 'global_meta');
    }
    for (const [minVer, tbl, col, def] of GLOBAL_COL_REPAIRS) if (current < 18 && current >= minVer && tableExists(tx, tbl) && !hasColumn(tx, tbl, col)) tx.exec(`ALTER TABLE ${tbl} ADD COLUMN ${col} ${def}`);
    if (current >= 12 && tableExists(tx, 'global_graph_nodes') && !hasColumn(tx, 'global_graph_nodes', 'sort_order')) {
      tx.exec('ALTER TABLE global_graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
      tx.exec('DROP TRIGGER IF EXISTS trg_global_gn_published_upd');
      tx.exec("WITH ranked AS (SELECT id, ROW_NUMBER() OVER (PARTITION BY graph_version_id ORDER BY (node_role = 'start') DESC, layout_y, layout_x, rowid) - 1 AS rn FROM global_graph_nodes) UPDATE global_graph_nodes SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = global_graph_nodes.id);");
    }
  });
  return { effectiveCurrent, createdDesignTables };
}
function legacyGlobalStepApplied(tx: Row, ver: number): boolean {
  if (ver === 12) return hasColumn(tx, 'global_graph_nodes', 'sort_order');
  const cols = GLOBAL_COL_REPAIRS.filter(([v]) => v === ver);
  return cols.length > 0 && cols.every(([, tbl, col]) => hasColumn(tx, tbl, col));
}

export function ensureDatabase(dbPath: string, { kind, schemaPath, seedPath, migrationsDir, instanceId, workspaceId, workspacePath, pluginVersion = __PLUGIN_VERSION__, keepBackups = 5 }: Row = {}) {
  if (kind !== 'global' && kind !== 'workspace') throw new Error('kind must be global or workspace');
  if (!schemaPath) throw new Error('schemaPath is required');
  const target = kind === 'global' ? GLOBAL_SCHEMA_VERSION : WORKSPACE_SCHEMA_VERSION, meta = kind === 'global' ? 'global_meta' : 'workspace_meta', db = openDatabase(dbPath);
  try {
    if (!tableExists(db, meta)) {
      const sql = readFileSync(schemaPath, 'utf8');
      withImmediateTx(db, tx => {
        tx.exec(sql);
        if (kind === 'global') tx.prepare('INSERT INTO global_meta (id,schema_version,instance_id,plugin_version) VALUES (1,?,?,?)').run(target, instanceId || 'local', pluginVersion);
        else tx.prepare('INSERT INTO workspace_meta (id,schema_version,workspace_id,workspace_path,next_task_seq) VALUES (1,?,?,?,1)').run(target, workspaceId || basename(workspacePath || dirname(dbPath)), workspacePath || dirname(dbPath));
        recordMigration(tx, target, '000_schema_init', sha256Short(sql));
        if (seedPath && existsSync(seedPath)) tx.exec(readFileSync(seedPath, 'utf8'));
      });
      return { db, created: true, schemaVersion: target };
    }
    const current = readSchemaVersion(db, meta) ?? 0;
    if (current > target) throw new Error(`database schema ${current} is newer than this plugin (${target})`);
    if (current === target) return { db, created: false, schemaVersion: target };
    if (dbPath !== ':memory:') backupWithRotation(db, dirname(dbPath), keepBackups);
    const fkOn = Number(db.prepare('PRAGMA foreign_keys').get()?.foreign_keys) !== 0;
    if (fkOn) db.exec('PRAGMA foreign_keys=OFF');
    let effective = current, createdDesign = false;
    const appliedVersions: number[] = [];
    try {
      if (kind === 'global') ({ effectiveCurrent: effective, createdDesignTables: createdDesign } = preflightGlobal(db, current, schemaPath));
      else withImmediateTx(db, tx => seedBaselineMigration(tx, current));
      const dir = migrationsDir || dirname(schemaPath);
      const files = existsSync(dir) ? readdirSync(dir).filter((n: string) => /^\d+_.*\.sql$/.test(n)).map((name: string) => ({ name, version: Number((/^(\d+)_/.exec(name) || [])[1] || 0) })).filter((e: { name: string; version: number }) => e.version > effective && e.version <= target).sort((a: { name: string; version: number }, b: { name: string; version: number }) => a.version - b.version || a.name.localeCompare(b.name)) : [];
      for (const entry of files) {
        appliedVersions.push(entry.version);
        const sql = readFileSync(join(dir, entry.name), 'utf8');
        withImmediateTx(db, tx => {
          if (!(kind === 'global' && entry.version < 18 && legacyGlobalStepApplied(tx, entry.version))) tx.exec(sql);
          if (kind === 'global' && entry.version === 18) syncGlobalSkillPackages(tx);
          recordMigration(tx, entry.version, entry.name, sha256Short(sql), meta);
          if (fkOn) {
            const violations = tx.prepare('PRAGMA foreign_key_check').all();
            if (violations.length > 0) {
              const counts: Record<string, number> = {};
              for (const v of violations as any[]) counts[`${v.table}->${v.parent}`] = (counts[`${v.table}->${v.parent}`] || 0) + 1;
              throw new Error(`migration ${entry.name} left ${violations.length} foreign key violation(s) (${Object.entries(counts).map(([k, n]) => `${k}:${n}`).join(', ')})`);
            }
          }
        });
      }
      if (kind === 'global' && createdDesign && seedPath && existsSync(seedPath)) withImmediateTx(db, tx => tx.exec(readFileSync(seedPath, 'utf8')));
      /* v0.3.0 M1.5：本次升级跨过 019 的工作区，标记「配置镜像待重建」，由 openWorkspace 消费。 */
      if (kind === 'workspace' && appliedVersions.includes(WORKSPACE_SCHEMA_VERSION)) {
        withImmediateTx(db, tx => tx.prepare("INSERT OR REPLACE INTO workspace_settings (key,value,updated_at) VALUES ('v19_config_mirror_pending','1',?)").run(Date.now()));
      }
    } finally { if (fkOn) { try { db.exec('PRAGMA foreign_keys=ON'); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } } }
    return { db, created: false, schemaVersion: readSchemaVersion(db, meta) ?? target, upgradedVersions: appliedVersions };
  } catch (error) { try { db.close(); } catch { /* ignore: 尽力而为（探测/清理/降级），失败不改变主流程 */ } throw error; }
}
export const openWorkspaceLifecycle = (workspaceRoot: string, schemaPath: string, seedPath?: string, opts: Row = {}) =>
  ensureDatabase((opts.paths?.prepareWorkspaceDbPath || prepareWorkspaceDbPath)(workspaceRoot), { ...opts, kind: 'workspace', schemaPath, seedPath, workspacePath: workspaceRoot, workspaceId: opts.workspaceId || basename(workspaceRoot) });
