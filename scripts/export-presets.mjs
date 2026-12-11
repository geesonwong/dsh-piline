/* Export published global workflows as built-in presets.
   Usage: node scripts/export-presets.mjs <工作流名>=<slug> [...] [--human <name>] [--db <path>]
   Reads a COPY of the global database (the running host owns the original),
   takes each workflow's latest published version, and writes presets/<slug>.json
   in the piline.workflow format importGlobalWorkflow accepts. Internal ids and
   export timestamps are dropped so the files diff cleanly. */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { nodeExportView } from '../lib/host/service.js';

const args = process.argv.slice(2);
const opt = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const human = opt('--human') || null;
const dbArg = opt('--db') || join(process.env.DSH_PROFILE_DIR || `${process.env.HOME}/.dsh/profiles/web`, '.piline/db/global.db');
const pairs = args.filter(a => a.includes('=')).map(a => { const [name, slug] = a.split('='); return { name, slug }; });
if (!pairs.length) { console.error('usage: node scripts/export-presets.mjs <name>=<slug> [...] [--human <name>] [--db <path>]'); process.exit(2); }
if (!existsSync(dbArg)) { console.error(`global database not found: ${dbArg}`); process.exit(2); }

const tmp = join(import.meta.dirname, '..', 'tmp', `preset-export-${process.pid}`);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const copy = join(tmp, 'global.db');
/* SQLite in WAL mode keeps recent commits in the -wal file; copy it along. */
copyFileSync(dbArg, copy);
for (const suffix of ['-wal', '-shm']) if (existsSync(dbArg + suffix)) copyFileSync(dbArg + suffix, copy + suffix);
const db = new DatabaseSync(copy, { readOnly: true });

const models = row => { let list = []; try { list = JSON.parse(row.models_json || '[]') || []; } catch {} if (!list.length && row.model) list = [String(row.model)]; return list; };
/* With --human <name>, the library's one human Agent is exported under that
 * neutral name. Nothing here assumes what the human is called locally. */
const humanRow = human ? db.prepare("SELECT name FROM global_agents WHERE kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get() : null;
if (human && !humanRow) throw new Error('--human given but the library has no human Agent to rename');
const renameHuman = name => (humanRow && name === humanRow.name ? human : name);
const originalHuman = name => (humanRow && name === human ? humanRow.name : name);

const outDir = join(import.meta.dirname, '..', 'presets');
mkdirSync(outDir, { recursive: true });
try {
  for (const { name, slug } of pairs) {
    const g = db.prepare('SELECT * FROM global_graphs WHERE name=? AND archived_at IS NULL').get(name);
    if (!g) throw new Error(`no active global workflow named "${name}"`);
    const v = db.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(g.id);
    if (!v) throw new Error(`"${name}" has no published version`);
    const nodes = db.prepare('SELECT key,name,kind,node_role nodeRole,layout_x x,layout_y y,prompt,outcome,config_json configJson,skills_json skillsJson,models_json modelsJson FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id').all(v.id).map(nodeExportView);
    const edges = db.prepare('SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM global_graph_edges WHERE graph_version_id=? ORDER BY created_at').all(v.id);
    const assignments = db.prepare(`SELECT a.node_key nodeKey,a.node_kind nodeKind,a.assignee_kind assigneeKind,ag.name agentName
      FROM global_node_assignments a LEFT JOIN global_agents ag ON ag.id=a.agent_id WHERE a.graph_version_id=?`).all(v.id)
      .map(a => ({ ...a, agentName: a.agentName ? renameHuman(a.agentName) : null }));
    /* The default owner must be a real row: a preset that invents a name would
     * import an Agent nobody defined. */
    const owner = db.prepare('SELECT name FROM global_agents WHERE id=?').get(v.default_l1_agent_id);
    if (!owner?.name) throw new Error(`"${name}": its default owner no longer exists; fix the workflow before exporting`);
    const names = new Set(assignments.map(a => a.agentName).filter(Boolean));
    names.add(renameHuman(owner.name));
    const agents = [...names].map(n => db.prepare('SELECT * FROM global_agents WHERE name=?').get(originalHuman(n))).filter(Boolean).map(a => ({
      name: renameHuman(a.name), displayName: a.kind === 'human' && human ? human : a.display_name, role: a.role, kind: a.kind,
      model: models(a)[0] || '', models: models(a), avatarColor: a.avatar_color, avatarSeed: a.avatar_seed, basePrompt: a.base_prompt,
      skills: db.prepare('SELECT skill_key skillKey, required FROM global_agent_skills WHERE agent_id=? ORDER BY skill_key').all(a.id),
    }));
    const workflow = {
      format: 'piline.workflow', formatVersion: 1,
      graph: { key: `builtin-${slug}`, name: g.name, description: g.description },
      version: { number: 1, defaultL1Agent: renameHuman(owner.name) },
      defaultL1Agent: renameHuman(owner.name),
      nodes, edges, assignments, agents,
    };
    const file = join(outDir, `${slug}.json`);
    writeFileSync(file, `${JSON.stringify(workflow, null, 2)}\n`);
    console.log(`${file}  v${v.version}  ${nodes.length} nodes  ${edges.length} edges  ${agents.length} agents`);
  }
} finally {
  db.close();
  rmSync(tmp, { recursive: true, force: true });
}
