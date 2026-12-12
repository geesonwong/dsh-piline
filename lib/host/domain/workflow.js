import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { assertCond, mustGet } from "../core/errors.js";
import { insertRow, withImmediateTx } from "../core/db.js";
import { syncGlobalSkillPackages } from "../core/migrator.js";
import { embeddedOwnedSkillNames, ownedSkillNames, ownedSkillNamesNeedingCatalog, ownedSkillsConflictErrors, parseOwnedSkills } from "../../shared/owned-skills.js";
import { graphConfigWarnings, mergeSkills, nodeListJson, nodeSkills, sanitizeNodeList, validateGraphDefinition } from "../../shared/wf-validate.js";
import { SCOPE_TABLES, agentModels, cloneVersionAsDraft, listDesignGraphs, loadGraphDefinition, readVersionExportData, sanitizeModels, saveDraftDiff, toDbEdgeRow, toDbNodeRow, writeVersionContents } from "../repo/design-repo.js";
import { deleteSetting, getSetting, setSetting } from "../repo/collab-repo.js";
import { assertWorkspaceAgentId, createAgentDomain, firstAvailableAgent, globalBareId, resolveCreateGraphDefaultL1, saveAgentDomain } from "./agent.js";
import { AGENT_FILE_FORMAT, WORKFLOW_FILE_FORMAT, configExportAllDomain, discoverWorkspaceSkills, fallbackReservedSkillNames, findProjectRoot, listConfigFiles, readConfigFile, recordConfigError, requireSkillCatalog, resolveConfigDirs, validateOwnedSkillListAsync, validateOwnedSkillListSync, writeOwnedSkills } from "./skills-config.js";
import { reconcileTasks } from "./task-engine.js";
const KEY_RE = /^[A-Za-z0-9_-]{1,64}$/, BUILTIN_PRESETS_KEY = "builtin_presets";
const resUrl = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const GLOBAL_DB_OPTS = { schemaPath: resUrl("../../../db/global/schema.sql"), seedPath: resUrl("../../../db/global/seed.sql") };
const WORKSPACE_DB_OPTS = { schemaPath: resUrl("../../../db/workspace/schema.sql"), seedPath: resUrl("../../../db/workspace/seed.sql") };
const BUILTIN_PRESETS_DIR = resUrl("../../../presets/");
const bareScopeId = (scope, raw, prefix) => scope === "global" ? globalBareId(raw, prefix) : String(raw || "");
const getGraphRow = (db, scope, rawId) => mustGet(db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].graphs} WHERE id=?`).get(bareScopeId(scope, rawId, "shared:graph:")), "graph/not-found", scope === "global" ? "Shared workflow not found." : "Workflow not found.");
const getVersionRow = (db, scope, rawId) => mustGet(db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE id=?`).get(bareScopeId(scope, rawId, "shared:version:")), "version/not-found", scope === "global" ? "Shared version not found." : "Version not found.");
const sharedGraphsProjection = (globalDb) => listDesignGraphs(globalDb, "global", true).map((g) => ({
  ...g,
  id: `shared:graph:${g.id}`,
  sourceId: g.id,
  versionId: `shared:version:${g.versionId}`,
  sourceVersionId: g.versionId,
  defaultL1AgentId: `shared:agent:${g.defaultL1AgentId}`,
  nodes: (g.nodes || []).map((n) => ({ ...n, id: `shared:node:${n.id}`, agentId: n.agentId ? `shared:agent:${n.agentId}` : null }))
}));
function createGraphDomain(db, scope, workspaceId, p = {}) {
  const t = SCOPE_TABLES[scope], name = String(p.name || "").trim();
  assertCond(name, "graph/name", "Workflow name is required.");
  const graphId = randomUUID(), versionId = randomUUID(), key = p.key || `${scope === "global" ? "global" : "graph"}-${Date.now().toString(36)}`;
  withImmediateTx(db, (tx) => {
    insertRow(tx, t.graphs, { id: graphId, ...t.hasWorkspaceId ? { workspace_id: workspaceId } : {}, key, name, description: p.description || "" });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: "draft", default_l1_agent_id: scope === "global" ? firstAvailableAgent(tx, "global") : resolveCreateGraphDefaultL1(tx, p) });
    writeVersionContents(tx, scope, versionId, { nodes: [toDbNodeRow({ key: "start", name: "开始", nodeRole: "start", x: 180, y: 0 }, 0), toDbNodeRow({ key: "end", name: "完成", nodeRole: "end", x: 180, y: 272 }, 1)], assignments: [], edges: [] });
  });
  return { graphId, versionId, key };
}
function newDraftDomain(db, scope, graphId) {
  const g = getGraphRow(db, scope, graphId);
  const cur = mustGet(db.prepare(`SELECT * FROM ${SCOPE_TABLES[scope].versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(g.id), "version/not-found", scope === "global" ? "No shared version." : "No workflow version.", 400);
  return cur.status === "draft" ? { graphId: g.id, versionId: cur.id, created: false } : { graphId: g.id, versionId: withImmediateTx(db, (tx) => cloneVersionAsDraft(tx, scope, g.id, cur)), created: true };
}
function saveGraphDomain(db, scope, p = {}) {
  const t = SCOPE_TABLES[scope], v = getVersionRow(db, scope, p.versionId);
  assertCond(v.status === "draft", "version/published", scope === "global" ? "Published shared versions are immutable; create a new draft." : "Published versions are immutable; create a new draft.");
  const nodes = (Array.isArray(p.nodes) ? p.nodes : db.prepare(
    `SELECT n.key,n.name,n.kind,n.node_role nodeRole,n.layout_x x,n.layout_y y,n.prompt,n.outcome,n.config_json configJson,n.skills_json skillsJson,n.models_json modelsJson,a.assignee_kind assigneeKind,a.agent_id agentId FROM ${t.nodes} n LEFT JOIN ${t.assignments} a ON a.graph_version_id=n.graph_version_id AND a.node_key=n.key WHERE n.graph_version_id=? ORDER BY n.sort_order, n.id`
  ).all(v.id).map((n) => ({ ...n, skills: sanitizeNodeList(n.skillsJson), models: sanitizeNodeList(n.modelsJson), ownedSkills: void 0 }))).map((n) => ({ ...n, agentId: n.agentId ?? n.assigneeAgentId }));
  const edges = Array.isArray(p.edges) ? p.edges : db.prepare(`SELECT from_key fromKey,to_key toKey,kind,guard_json guardJson,max_iterations maxIterations,label FROM ${t.edges} WHERE graph_version_id=?`).all(v.id);
  assertCond(nodes.filter((n) => n.nodeRole === "start").length === 1 && nodes.filter((n) => n.nodeRole === "end").length === 1, "graph/endpoints", "Exactly one Start and one End are required.");
  const keys = /* @__PURE__ */ new Set(), ownedByKey = /* @__PURE__ */ new Map(), nodeByKey = /* @__PURE__ */ new Map(), edgeSigs = /* @__PURE__ */ new Set();
  for (const n of nodes) {
    assertCond(n.key && KEY_RE.test(String(n.key)) && !keys.has(n.key), "graph/key", "Node keys must be unique 1-64 safe characters.");
    keys.add(n.key);
    nodeByKey.set(n.key, n);
    if (n.nodeRole === "normal") assertCond(["agent", "human", "collab"].includes(n.kind || "agent"), "graph/kind", "Normal nodes must be agent, human or collab.");
    if (n.ownedSkills !== void 0) ownedByKey.set(n.key, validateOwnedSkillListSync(n.ownedSkills, `节点 ${n.key}`, scope === "workspace"));
  }
  for (const e of edges) {
    assertCond(KEY_RE.test(String(e.fromKey)) && KEY_RE.test(String(e.toKey)) && keys.has(e.fromKey) && keys.has(e.toKey) && e.fromKey !== e.toKey, "graph/edge", "Edge endpoints must be distinct safe existing nodes.");
    if (scope === "global") {
      if (e.kind === "rework") {
        assertCond(e.guardJson && String(e.guardJson).trim() && Number(e.maxIterations) >= 1, "graph/rework", "Rework edges need a guard and max iterations.");
        assertCond(nodeByKey.get(e.toKey)?.nodeRole === "normal", "graph/edge", "Rework edges must target a normal node.");
      }
      assertCond(nodeByKey.get(e.fromKey)?.nodeRole !== "end" && nodeByKey.get(e.toKey)?.nodeRole !== "start", "graph/edge", "Edges cannot leave End or enter Start.");
    }
    const sig = `${e.fromKey}>${e.toKey}>${e.kind || "flow"}`;
    assertCond(!edgeSigs.has(sig), "graph/edge", "Duplicate edges are not allowed.");
    edgeSigs.add(sig);
  }
  let defaultL1AgentId;
  if (p.defaultL1AgentId) {
    const candidate = scope === "workspace" ? assertWorkspaceAgentId(p.defaultL1AgentId) : String(p.defaultL1AgentId);
    assertCond(db.prepare(`SELECT kind FROM ${t.agents} WHERE id=?`).get(candidate)?.kind === "agent", "graph/l1", scope === "global" ? "Default L1 must be a shared Agent." : "Default L1 must be an Agent.");
    defaultL1AgentId = candidate;
  }
  const draftRevision = withImmediateTx(db, (tx) => saveDraftDiff(tx, scope, v, {
    nodes,
    edges,
    name: p.name,
    description: p.description,
    defaultL1AgentId,
    expectedDraftRevision: p.expectedDraftRevision,
    ownedByKey,
    sessions: p.sessions,
    resolveAssignment: (tx2, n, kind) => {
      const assigneeKind = n.assigneeKind || (kind === "human" ? "human" : "agent");
      if (assigneeKind === "l1_owner") return { assigneeKind, agentId: null, sessionKey: "l1", snapshotJson: "{}" };
      if (scope === "global" && kind === "human") {
        const ref = n.agentId ? tx2.prepare(`SELECT kind,name,display_name FROM ${t.agents} WHERE id=?`).get(n.agentId) : null;
        assertCond(!ref || ref.kind === "human", "graph/assignment", `Node ${n.key} needs a matching human assignee.`);
        return { assigneeKind: "human", agentId: null, sessionKey: "human", snapshotJson: JSON.stringify({ name: ref?.display_name || ref?.name || n.agentName || "" }) };
      }
      const agentId = scope === "workspace" && n.agentId ? assertWorkspaceAgentId(n.agentId) : n.agentId || null;
      assertCond(agentId, "graph/assignment", `Node ${n.key} needs an agent.`);
      const agent = tx2.prepare(`SELECT kind,name FROM ${t.agents} WHERE id=?`).get(agentId), wantKind = kind === "human" ? "human" : "agent";
      assertCond(agent?.kind === wantKind, "graph/assignment", `Node ${n.key} needs a matching ${wantKind} assignee.`);
      return { assigneeKind, agentId, sessionKey: n.sessionKey ? String(n.sessionKey) : void 0, snapshotJson: scope === "workspace" ? JSON.stringify({ name: agent.name }) : "{}" };
    }
  }));
  return { graphId: v.graph_id, versionId: v.id, draftRevision };
}
function validateGraphDomain(db, scope, rawVersionId, reservedSkillNames = fallbackReservedSkillNames()) {
  const v = getVersionRow(db, scope, rawVersionId), def = loadGraphDefinition(db, scope, v, reservedSkillNames), errors = validateGraphDefinition(def);
  return { versionId: v.id, status: v.status, ok: errors.length === 0, errors, warnings: graphConfigWarnings(def) };
}
function publishWantedSkills(db, scope, versionId) {
  const t = SCOPE_TABLES[scope], v = db.prepare(`SELECT * FROM ${t.versions} WHERE id=?`).get(String(versionId));
  if (!v) return /* @__PURE__ */ new Set();
  const wanted = /* @__PURE__ */ new Set(), embedded = /* @__PURE__ */ new Set();
  const collect = (json) => {
    for (const s of ownedSkillNamesNeedingCatalog(json)) wanted.add(s);
    for (const s of embeddedOwnedSkillNames(json)) embedded.add(s);
  };
  for (const n of db.prepare(`SELECT skills_json, owned_skills_json FROM ${t.nodes} WHERE graph_version_id=?`).all(v.id)) {
    for (const s of sanitizeNodeList(n.skills_json)) wanted.add(s);
    collect(n.owned_skills_json);
  }
  const aids = /* @__PURE__ */ new Set([...v.default_l1_agent_id ? [v.default_l1_agent_id] : [], ...db.prepare(`SELECT agent_id FROM ${t.assignments} WHERE graph_version_id=? AND agent_id IS NOT NULL`).all(v.id).map((a) => a.agent_id)]);
  for (const id of aids) {
    const row = db.prepare(`SELECT owned_skills_json FROM ${t.agents} WHERE id=? AND deleted_at IS NULL`).get(id);
    if (!row) continue;
    collect(row.owned_skills_json);
    for (const r of db.prepare(`SELECT skill_key FROM ${t.agentSkills} WHERE agent_id=?`).all(id)) if (r.skill_key) wanted.add(String(r.skill_key));
  }
  for (const s of embedded) wanted.delete(s);
  return wanted;
}
function publishSkillsCheck(hostCtx, db, scope, versionId, workspacePath) {
  const wanted = publishWantedSkills(db, scope, versionId);
  if (!wanted.size) return null;
  const reserved = new Set(fallbackReservedSkillNames());
  if (scope === "workspace" && workspacePath) for (const s of discoverWorkspaceSkills(findProjectRoot(workspacePath).root)) reserved.add(s.name);
  const pending = [...wanted].filter((n) => !reserved.has(n));
  if (!pending.length) return null;
  const purpose = scope === "global" ? "共享工作流不能发布" : "工作流不能发布";
  return (async () => {
    const avail = await requireSkillCatalog(hostCtx, purpose, scope === "global" ? {} : { cwd: workspacePath }), missing = pending.filter((n) => !avail.has(n));
    assertCond(!missing.length, "skills/missing", `${purpose}：宿主 Skill 清单里找不到以下 Skill：${missing.join("、")}。请先补齐 Skill，或修正节点/Agent 的 Skill 配置。`);
  })();
}
function commitPublishVersion(db, scope, versionId, reservedSkillNames = fallbackReservedSkillNames()) {
  const v = getVersionRow(db, scope, versionId);
  if (v.status === "published") return { graphId: v.graph_id, versionId: v.id, alreadyPublished: true };
  const errors = validateGraphDefinition(loadGraphDefinition(db, scope, v, reservedSkillNames));
  assertCond(!errors.length, "graph/invalid", errors.join("；"));
  withImmediateTx(db, (tx) => tx.prepare(`UPDATE ${SCOPE_TABLES[scope].versions} SET status='published', published_at=?, published_by=? WHERE id=?`).run(Date.now(), scope === "global" ? "global" : "panel", v.id));
  return { graphId: v.graph_id, versionId: v.id, alreadyPublished: false };
}
function archiveGraphDomain(db, scope, p = {}) {
  const raw = String(p.graphId || "");
  assertCond(!(scope === "workspace" && raw.startsWith("clone:")), "graph/shared", "Shared workflow snapshots are read-only; copy the global workflow into the workspace first.", 409);
  const g = getGraphRow(db, scope, raw);
  if (!p.confirm) return { confirmationNeeded: true, message: scope === "global" ? `将归档共享工作流 ${g.name}；请向用户确认后带 confirm:true 重试。` : `将归档工作流 ${g.name}；请确认后带 confirm:true 重试。` };
  const referencedTasks = scope === "workspace" ? db.prepare("SELECT count(*) n FROM tasks WHERE graph_id=?").get(g.id).n : 0, now = Date.now();
  db.prepare(`UPDATE ${SCOPE_TABLES[scope].graphs} SET archived_at=?, updated_at=? WHERE id=?`).run(now, now, g.id);
  return { archived: g.id, key: g.key, referencedTasks, onlyArchive: referencedTasks > 0 };
}
function exportWorkflowDomain(db, scope, graphId) {
  const t = SCOPE_TABLES[scope], g = getGraphRow(db, scope, graphId);
  const v = mustGet(db.prepare(`SELECT * FROM ${t.versions} WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1`).get(g.id) || db.prepare(`SELECT * FROM ${t.versions} WHERE graph_id=? ORDER BY version DESC LIMIT 1`).get(g.id), "version/not-found", scope === "global" ? "No shared workflow version." : "No workflow version.", 400);
  const snap = readVersionExportData(db, scope, v);
  return {
    format: "piline.workflow",
    formatVersion: 1,
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    graph: { key: g.key, name: g.name, description: g.description },
    version: { number: snap.number, defaultL1Agent: snap.defaultL1Agent },
    defaultL1Agent: snap.defaultL1Agent,
    nodes: snap.nodes,
    edges: snap.edges,
    assignments: snap.assignments,
    agents: snap.agents,
    sessions: snap.sessions || [],
    ...scope === "global" ? { sourceScope: "global" } : {}
  };
}
function importWorkflowDomain(db, scope, workspaceId, rawInput) {
  const t = SCOPE_TABLES[scope], data = rawInput?.workflow || rawInput;
  assertCond(data?.format === "piline.workflow" && data.formatVersion === 1, "import/format", "Unsupported workflow file.");
  assertCond(Array.isArray(data.nodes) && Array.isArray(data.edges), "import/nodes", "Workflow has no nodes/edges.");
  assertCond(data.nodes.some((n) => n.nodeRole === "start") && data.nodes.some((n) => n.nodeRole === "end"), "import/endpoints", "Workflow needs exactly one Start and one End.");
  const importedKeys = /* @__PURE__ */ new Set();
  for (const n of data.nodes) {
    assertCond(n.key && KEY_RE.test(String(n.key)) && !importedKeys.has(n.key), "import/key", "Imported node keys must be unique safe 1-64 characters.");
    importedKeys.add(n.key);
  }
  for (const e of data.edges) assertCond(importedKeys.has(e.fromKey) && importedKeys.has(e.toKey), "import/edge", "Imported edge endpoints are missing.");
  const existingKeys = new Set((t.hasWorkspaceId ? db.prepare(`SELECT key FROM ${t.graphs} WHERE workspace_id=?`).all(workspaceId) : db.prepare(`SELECT key FROM ${t.graphs}`).all()).map((x) => x.key));
  let key = String(data.graph?.key || "imported").replace(/[^A-Za-z0-9_-]/g, "-") || "imported";
  if (existingKeys.has(key)) {
    let i = 2;
    while (existingKeys.has(`${key}-${i}`)) i++;
    key = `${key}-${i}`;
  }
  const graphId = randomUUID(), versionId = randomUUID();
  withImmediateTx(db, (tx) => {
    const byName = new Map(tx.prepare(`SELECT * FROM ${t.agents} WHERE deleted_at IS NULL`).all().map((a) => [a.name, a]));
    const human = [...byName.values()].find((a) => a.kind === "human");
    const ensureAgent = (snap, fallbackKind) => {
      if (!snap) return null;
      if (snap.name && byName.has(snap.name)) return byName.get(snap.name);
      if (fallbackKind === "human" && human) return human;
      const id = scope === "workspace" ? `import-${randomUUID()}` : randomUUID(), kind = snap.kind === "human" || fallbackKind === "human" ? "human" : "agent";
      if (scope === "global" && kind === "human") return null;
      const name = snap.name || `${scope === "global" ? "shared-" : ""}agent-${id.slice(-6)}`, models = kind === "human" ? [] : sanitizeModels(snap.models ?? (snap.model ? [snap.model] : []));
      insertRow(tx, t.agents, {
        id,
        ...t.hasWorkspaceId ? { workspace_id: workspaceId } : {},
        kind,
        name,
        display_name: snap.displayName || name,
        role: snap.role || "",
        avatar_color: snap.avatarColor || "#64748b",
        avatar_seed: snap.avatarSeed || name,
        base_prompt: snap.basePrompt || "",
        model: models[0] || "",
        models_json: JSON.stringify(models),
        owned_skills_json: JSON.stringify(parseOwnedSkills(snap.ownedSkills))
      });
      const created = tx.prepare(`SELECT * FROM ${t.agents} WHERE id=?`).get(id);
      return byName.set(name, created), created;
    };
    const defaultAgent = ensureAgent(data.agents?.find((a) => a.name === data.defaultL1Agent), "agent") || [...byName.values()].find((a) => a.kind === "agent");
    assertCond(defaultAgent, "import/l1", scope === "global" ? "导入失败：文件里没有可用的负责人 Agent。请先新建一个共享 Agent，再重新导入。" : "导入失败：文件里没有可用的负责人 Agent，本工作区也没有机器 Agent。请先新建一个 Agent，再重新导入。");
    insertRow(tx, t.graphs, { id: graphId, ...t.hasWorkspaceId ? { workspace_id: workspaceId } : {}, key, name: data.graph?.name || (scope === "global" ? "导入的共享工作流" : "导入的工作流"), description: data.graph?.description || "" });
    insertRow(tx, t.versions, { id: versionId, graph_id: graphId, version: 1, status: "draft", default_l1_agent_id: defaultAgent.id });
    const rawSessions = Array.isArray(data.sessions) ? data.sessions : [];
    const sessByKey = /* @__PURE__ */ new Map();
    for (const x of rawSessions) {
      const key2 = String(x?.key || "").trim();
      if (!key2 || sessByKey.has(key2)) continue;
      const kind = x.kind === "human" ? "human" : x.kind === "agent" ? "agent" : "l1_owner";
      let agentId = null;
      if (kind !== "l1_owner") {
        const snap = data.agents?.find((ag) => ag.name === x.agentName) || (x.agentName ? { name: x.agentName, kind: kind === "human" ? "human" : "agent" } : null);
        const local = ensureAgent(snap, kind === "human" ? "human" : "agent");
        agentId = local?.id ?? null;
      }
      sessByKey.set(key2, { key: key2, name: String(x.name || key2), kind, agentId });
    }
    if (!sessByKey.has("l1")) sessByKey.set("l1", { key: "l1", name: "任务负责人", kind: "l1_owner", agentId: null });
    const importedSessions = [...sessByKey.values()];
    writeVersionContents(tx, scope, versionId, {
      nodes: data.nodes.map((n, i) => toDbNodeRow(n, i)),
      edges: data.edges.map(toDbEdgeRow),
      assignments: (data.assignments || []).map((a) => {
        const agent = a.assigneeKind === "l1_owner" ? null : ensureAgent(data.agents?.find((x) => x.name === a.agentName) || (a.agentName ? { name: a.agentName, kind: a.nodeKind } : null), a.nodeKind);
        return { node_key: a.nodeKey, node_kind: a.nodeKind, assignee_kind: a.assigneeKind, agent_id: agent?.id || null, session_key: a.sessionKey && sessByKey.has(a.sessionKey) ? a.sessionKey : null, agent_snapshot_json: scope === "workspace" && agent ? JSON.stringify({ name: agent.name, avatarSeed: agent.avatar_seed }) : scope === "global" && a.assigneeKind === "human" ? JSON.stringify({ name: a.agentName || "" }) : "{}" };
      }),
      sessions: importedSessions
    });
    if (scope === "global") syncGlobalSkillPackages(tx);
  });
  return { graphId, versionId, key };
}
function instantiateGlobalAgentInTx(tx, globalDb, workspaceId, globalAgentId) {
  const a = mustGet(globalDb.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(globalAgentId), "agent/not-found", `共享 Agent 不存在：${globalAgentId}`);
  assertCond(a.kind !== "human", "agent/human-template", `真人「${a.display_name || a.name}」不是模板，工作区里直接指派即可，不需要复制。`);
  const ownedNames = ownedSkillNames(a.owned_skills_json), gSkillKeys = globalDb.prepare("SELECT skill_key FROM global_agent_skills WHERE agent_id=?").all(a.id).map((r) => r.skill_key), now = Date.now();
  const existing = tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(workspaceId, a.name);
  let targetId, reused = false;
  if (existing && existing.kind === a.kind) {
    reused = true;
    targetId = existing.id;
    tx.prepare("UPDATE agents SET owned_skills_json=?, origin_template_id=COALESCE(origin_template_id,?), origin_synced_at=?, updated_at=? WHERE id=?").run(JSON.stringify([.../* @__PURE__ */ new Set([...ownedSkillNames(existing.owned_skills_json), ...ownedNames])].map((name) => ({ name }))), globalAgentId, now, now, existing.id);
  } else {
    let name = a.name, n = 2;
    while (tx.prepare("SELECT 1 FROM agents WHERE workspace_id=? AND name=? AND deleted_at IS NULL").get(workspaceId, name)) name = `${a.name}_copy${n++}`;
    targetId = randomUUID();
    const models = agentModels(a);
    insertRow(tx, "agents", {
      id: targetId,
      workspace_id: workspaceId,
      kind: a.kind,
      name,
      display_name: a.display_name || name,
      role: a.role || "",
      avatar_color: a.avatar_color || "#64748b",
      avatar_seed: a.avatar_seed || name,
      base_prompt: a.base_prompt || "",
      model: models[0] || a.model || "",
      models_json: JSON.stringify(models),
      owned_skills_json: JSON.stringify(ownedNames.map((on) => ({ name: on }))),
      origin_template_id: globalAgentId,
      origin_synced_at: now
    });
  }
  for (const sk of /* @__PURE__ */ new Set([...gSkillKeys, ...ownedNames])) insertRow(tx, "agent_skills", { id: randomUUID(), agent_id: targetId, skill_key: sk }, true);
  return { agent: tx.prepare("SELECT * FROM agents WHERE id=?").get(targetId), reused };
}
function writeTemplateSkillsToProject(workspacePath, skills) {
  const target = findProjectRoot(workspacePath), written = writeOwnedSkills(target.root, skills);
  return { skills: written.written, skipped: written.skipped, warnings: target.found ? [] : [`未找到含 .git 的项目根，归属 Skill 改用工作区路径落盘：${target.root}`] };
}
async function instantiateWorkflowDomain(hostCtx, wctx, rawGraphId) {
  const globalId = globalBareId(rawGraphId, "shared:graph:");
  const g = mustGet(wctx.globalDb.prepare("SELECT * FROM global_graphs WHERE id=? AND archived_at IS NULL").get(globalId), "graph/not-found", "共享工作流不存在。");
  const v = mustGet(wctx.globalDb.prepare("SELECT * FROM global_graph_versions WHERE graph_id=? AND status='published' ORDER BY version DESC LIMIT 1").get(globalId), "graph/unpublished", "共享工作流还没有已发布版本，不能复制。", 409);
  const gNodes = wctx.globalDb.prepare("SELECT * FROM global_graph_nodes WHERE graph_version_id=? ORDER BY sort_order, id").all(v.id);
  const gAssigns = wctx.globalDb.prepare("SELECT * FROM global_node_assignments WHERE graph_version_id=?").all(v.id);
  const gEdges = wctx.globalDb.prepare("SELECT * FROM global_graph_edges WHERE graph_version_id=?").all(v.id);
  const agentIds = [...new Set([v.default_l1_agent_id, ...gAssigns.filter((a) => a.assignee_kind !== "l1_owner" && a.agent_id).map((a) => a.agent_id)].filter(Boolean))];
  const owners = [...gNodes.map((n) => ({ label: `节点 ${n.key}`, raw: n.owned_skills_json })), ...agentIds.map((aid) => wctx.globalDb.prepare("SELECT name,owned_skills_json FROM global_agents WHERE id=? AND deleted_at IS NULL").get(aid)).filter(Boolean).map((ag) => ({ label: `Agent ${ag.name}`, raw: ag.owned_skills_json }))];
  const validated = [], mergedSkills = /* @__PURE__ */ new Map();
  for (const o of owners) {
    const skills = await validateOwnedSkillListAsync(hostCtx, o.raw, o.label, false, wctx.workspace.path);
    if (skills.length) {
      validated.push({ label: o.label, skills });
      for (const s of skills) if (!mergedSkills.has(s.name)) mergedSkills.set(s.name, s);
    }
  }
  const conflicts = ownedSkillsConflictErrors(validated);
  assertCond(!conflicts.length, "skills/conflict", conflicts.join("；"));
  const copied = /* @__PURE__ */ new Map(), humans = [];
  const localGraphId = randomUUID(), localVersionId = randomUUID(), now = Date.now(), graphName = `${g.name}（工作区副本）`;
  withImmediateTx(wctx.db, (tx) => {
    const agentFor = (gid) => {
      const r = instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, gid);
      if (!copied.has(gid)) copied.set(gid, r);
      return r.agent;
    };
    const defaultAgent = agentFor(v.default_l1_agent_id);
    let key = `shared-${g.key}-copy`, n = 2;
    while (tx.prepare("SELECT 1 FROM graphs WHERE workspace_id=? AND key=?").get(wctx.workspaceId, key)) key = `shared-${g.key}-copy-${n++}`;
    insertRow(tx, "graphs", { id: localGraphId, workspace_id: wctx.workspaceId, key, name: graphName, description: g.description || "", origin_template_id: globalId, origin_template_version: v.version, origin_synced_at: now });
    insertRow(tx, "graph_versions", { id: localVersionId, graph_id: localGraphId, version: v.version, status: "draft", default_l1_agent_id: defaultAgent.id });
    const assignMap = new Map(gAssigns.map((a) => [a.node_key, a])), assignments = [];
    for (const node of gNodes) {
      const a = assignMap.get(node.key), base = { node_key: node.key, node_kind: node.kind };
      if (node.node_role !== "normal" || !a) continue;
      if (a.assignee_kind === "l1_owner") {
        assignments.push({ ...base, assignee_kind: "l1_owner", agent_id: null, session_key: a.session_key || "l1", agent_snapshot_json: "{}" });
        continue;
      }
      const ga = a.agent_id ? wctx.globalDb.prepare("SELECT id,name,kind,display_name FROM global_agents WHERE id=? AND deleted_at IS NULL").get(a.agent_id) : null;
      if (ga?.kind === "human" || a.assignee_kind === "human") {
        let gname = ga?.name || "";
        if (!gname) try {
          gname = JSON.parse(a.agent_snapshot_json || "{}").name || "";
        } catch {
        }
        const disp = ga?.display_name || gname, findH = (c, arg) => tx.prepare(`SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL AND ${c}`).get(wctx.workspaceId, arg);
        const humanFallback = () => tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get(wctx.workspaceId);
        const local = mustGet(ga && findH("id=?", `clone:agent:${ga.id}`) || disp && findH("display_name=?", disp) || gname && findH("name=?", gname) || humanFallback(), "agent/human-missing", `工作区里没有真人「${disp || gname}」，请先在 Agent 页新建该真人，再复制工作流。`, 400);
        humans.push({ name: local.name, agentId: local.id });
        assignments.push({ ...base, assignee_kind: "human", agent_id: local.id, session_key: a.session_key || "human", agent_snapshot_json: JSON.stringify({ name: local.name }) });
      } else {
        const la = agentFor(a.agent_id);
        assignments.push({ ...base, assignee_kind: la?.kind === "human" ? "human" : "agent", agent_id: la?.id || null, session_key: a.session_key || null, agent_snapshot_json: JSON.stringify(la ? { name: la.name } : {}) });
      }
    }
    const gSessions = wctx.globalDb.prepare("SELECT * FROM global_graph_sessions WHERE graph_version_id=? ORDER BY created_at, key").all(v.id);
    const localSessions = gSessions.map((s) => {
      if (s.kind === "l1_owner") return { key: s.key, name: s.name, kind: "l1_owner", agentId: defaultAgent.id };
      if (s.kind === "human") {
        const h = tx.prepare("SELECT * FROM agents WHERE workspace_id=? AND kind='human' AND deleted_at IS NULL ORDER BY created_at LIMIT 1").get(wctx.workspaceId);
        return { key: s.key, name: s.name || h?.display_name || h?.name || "真人", kind: "human", agentId: h?.id || null };
      }
      const local = s.agent_id ? agentFor(s.agent_id) : null;
      return { key: s.key, name: s.name, kind: "agent", agentId: local?.id || null };
    });
    writeVersionContents(tx, "workspace", localVersionId, {
      nodes: gNodes.map((node, i) => toDbNodeRow(node, node.sort_order ?? i, { skills_json: nodeListJson(mergeSkills(nodeSkills(node), ownedSkillNames(node.owned_skills_json))), owned_skills_json: JSON.stringify(ownedSkillNames(node.owned_skills_json).map((name) => ({ name }))) })),
      assignments,
      edges: gEdges.map(toDbEdgeRow),
      sessions: localSessions
    });
  });
  return { graphId: localGraphId, versionId: localVersionId, graphName, humans, agents: [...copied.entries()].map(([templateId, r]) => ({ templateId, agentId: r.agent.id, reused: r.reused, name: r.agent.display_name || r.agent.name })), ...writeTemplateSkillsToProject(wctx.workspace.path, [...mergedSkills.values()]) };
}
async function instantiateAgentDomain(hostCtx, wctx, rawAgentId) {
  const globalId = globalBareId(rawAgentId, "shared:agent:");
  const agent = mustGet(wctx.globalDb.prepare("SELECT * FROM global_agents WHERE id=? AND deleted_at IS NULL").get(globalId), "agent/not-found", "共享 Agent 不存在。");
  const validated = await validateOwnedSkillListAsync(hostCtx, agent.owned_skills_json, `Agent ${agent.name}`, false, wctx.workspace.path);
  const result = withImmediateTx(wctx.db, (tx) => instantiateGlobalAgentInTx(tx, wctx.globalDb, wctx.workspaceId, globalId)), agentName = result.agent.display_name || result.agent.name;
  return { agentId: result.agent.id, agentName, agents: [{ templateId: globalId, agentId: result.agent.id, reused: result.reused, name: agentName }], ...writeTemplateSkillsToProject(wctx.workspace.path, validated) };
}
function applyBuiltinPresetsDomain(globalDb, presetsDir) {
  if (getSetting(globalDb, "global_settings", BUILTIN_PRESETS_KEY)) return null;
  const outcome = { applied: [], skipped: [], at: (/* @__PURE__ */ new Date()).toISOString() };
  for (const file of (existsSync(presetsDir) ? readdirSync(presetsDir) : []).filter((f) => f.endsWith(".json")).sort()) {
    try {
      const workflow = JSON.parse(readFileSync(`${presetsDir}/${file}`, "utf8")), name = String(workflow.graph?.name || "");
      if (!name) throw new Error("preset has no workflow name");
      if (globalDb.prepare("SELECT 1 FROM global_graphs WHERE name=? AND archived_at IS NULL").get(name)) {
        outcome.skipped.push(file);
        continue;
      }
      commitPublishVersion(globalDb, "global", importWorkflowDomain(globalDb, "global", null, { workflow }).versionId);
      outcome.applied.push(file);
    } catch (e) {
      outcome.skipped.push(file);
      console.warn(`[piline] built-in preset ${file} not imported: ${e?.message || e}`);
    }
  }
  setSetting(globalDb, "global_settings", BUILTIN_PRESETS_KEY, JSON.stringify(outcome));
  return outcome;
}
function bootstrapGlobalDb(globalDb, instanceId, presetsDir) {
  const meta = globalDb.prepare("SELECT instance_id, plugin_version FROM global_meta WHERE id=1").get();
  if (meta && String(meta.instance_id || "").startsWith("/")) globalDb.prepare("UPDATE global_meta SET instance_id=? WHERE id=1").run(instanceId);
  if (meta && meta.plugin_version !== "0.3.0") globalDb.prepare(`UPDATE global_meta SET plugin_version='${"0.3.0"}' WHERE id=1`).run();
  return applyBuiltinPresetsDomain(globalDb, presetsDir);
}
function openWorkspaceDomain(storeManager, ws) {
  const store = storeManager.openWorkspace(ws, { ...WORKSPACE_DB_OPTS, onOpened: (s) => {
    reconcileTasks(s.db);
    s.configDiag = { dir: resolveConfigDirs(ws.path).dir, agentFiles: 0, workflowFiles: 0, errors: [], lastExportAt: null, lastImportAt: null, bootstrappedAt: null };
  } });
  try {
    bootstrapConfigImportDomain(storeManager.contextFor(store, null));
  } catch {
  }
  try {
    rebuildConfigMirrorDomain(storeManager.contextFor(store, null));
  } catch {
  }
  return store;
}
function importConfigAgent(wctx, data, overwrite = false) {
  assertCond(data?.format === AGENT_FILE_FORMAT && data.formatVersion === 1, "config/format", "Unsupported agent config file.");
  const a = data.agent || {}, name = String(a.name || "").trim();
  assertCond(name, "config/agent-name", "Agent config file has no name.");
  const fields = {
    name,
    displayName: a.displayName || name,
    role: a.role || "",
    kind: a.kind === "human" ? "human" : "agent",
    avatarColor: a.avatarColor || void 0,
    avatarSeed: a.avatarSeed || void 0,
    basePrompt: a.basePrompt || "",
    models: Array.isArray(a.models) ? a.models : a.model ? [a.model] : [],
    skills: (Array.isArray(a.skills) ? a.skills : []).map((s) => typeof s === "string" ? s : s?.skillKey).filter(Boolean),
    ownedSkills: Array.isArray(a.ownedSkills) ? a.ownedSkills : []
  };
  const existing = wctx.db.prepare("SELECT id FROM agents WHERE name=? AND deleted_at IS NULL").get(name);
  if (existing && !overwrite) return { name, skipped: true };
  if (existing) {
    saveAgentDomain(wctx.db, "workspace", { agentId: existing.id, ...fields });
    return { name, updated: true };
  }
  createAgentDomain(wctx.db, "workspace", wctx.workspaceId, fields);
  return { name, created: true };
}
function importConfigWorkflowFile(wctx, data, overwrite = false) {
  assertCond(data?.format === WORKFLOW_FILE_FORMAT && data.formatVersion === 1, "config/format", "Unsupported workflow config file.");
  const key = String(data.graph?.key || "").trim();
  assertCond(key, "config/graph-key", "Workflow config file has no key.");
  const existing = wctx.db.prepare("SELECT id FROM graphs WHERE workspace_id=? AND key=?").get(wctx.workspaceId, key);
  if (existing && !overwrite) return { key, skipped: true };
  for (const snap of [...data.agents || [], ...data.draft?.agents || []]) importConfigAgent(wctx, { format: AGENT_FILE_FORMAT, formatVersion: 1, agent: snap }, overwrite);
  const graphId = existing ? existing.id : importWorkflowDomain(wctx.db, "workspace", wctx.workspaceId, { workflow: data }).graphId;
  const latest = () => wctx.db.prepare("SELECT * FROM graph_versions WHERE graph_id=? ORDER BY version DESC LIMIT 1").get(graphId);
  const ensureDraftAndSave = (snap, extra = {}) => {
    if (latest().status !== "draft") newDraftDomain(wctx.db, "workspace", graphId);
    const byName = new Map(wctx.db.prepare("SELECT id,name FROM agents WHERE deleted_at IS NULL").all().map((a) => [a.name, a.id])), amap = new Map((snap.assignments || []).map((a) => [a.nodeKey, a]));
    const nodes = (snap.nodes || []).map((n) => {
      const a = amap.get(n.key), ak = a?.assigneeKind || (n.kind === "human" ? "human" : "agent");
      return { ...n, assigneeKind: ak, agentId: a && ak !== "l1_owner" && a.agentName ? byName.get(a.agentName) : void 0 };
    });
    const sessions = (snap.sessions || []).map((x) => x.kind === "l1_owner" ? { ...x, agentId: null } : { ...x, agentId: x.agentName ? byName.get(x.agentName) || null : null });
    saveGraphDomain(wctx.db, "workspace", { versionId: latest().id, nodes, edges: snap.edges || [], defaultL1AgentId: snap.defaultL1Agent ? byName.get(snap.defaultL1Agent) : void 0, sessions, ...extra });
  };
  if (existing) ensureDraftAndSave(data, { name: data.graph.name, description: data.graph.description });
  if (data.status === "published") commitPublishVersion(wctx.db, "workspace", latest().id);
  if (data.draft) ensureDraftAndSave(data.draft);
  return { key, imported: true };
}
function runConfigBatch(wctx, overwrite, onErr) {
  const dirs = resolveConfigDirs(wctx.workspace.path), out = { agents: [], workflows: [] };
  for (const [kind, dir, fn, key] of [["agent", dirs.agents, importConfigAgent, "agents"], ["workflow", dirs.workflows, importConfigWorkflowFile, "workflows"]]) {
    for (const f of listConfigFiles(dir)) {
      try {
        out[key].push(fn(wctx, readConfigFile(dir, f), overwrite));
      } catch (e) {
        onErr(kind, f, e);
      }
    }
  }
  return out;
}
function rebuildConfigMirrorDomain(wctx) {
  if (getSetting(wctx.db, "workspace_settings", "v19_config_mirror_pending") !== "1") return { rebuilt: false };
  try {
    const result = configExportAllDomain(wctx);
    deleteSetting(wctx.db, "workspace_settings", "v19_config_mirror_pending");
    return { rebuilt: true, ...result };
  } catch (e) {
    recordConfigError(wctx.store, "v19.mirror", e);
    return { rebuilt: false, error: String(e?.message || e).slice(0, 300) };
  }
}
function bootstrapConfigImportDomain(wctx) {
  if (wctx.db.prepare("SELECT 1 FROM agents WHERE kind='agent' AND deleted_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get() || wctx.db.prepare("SELECT 1 FROM graphs WHERE archived_at IS NULL AND id NOT LIKE 'clone:%' LIMIT 1").get()) return { bootstrapped: false, reason: "library-not-empty" };
  const dirs = resolveConfigDirs(wctx.workspace.path);
  if (!listConfigFiles(dirs.agents).length && !listConfigFiles(dirs.workflows).length) return { bootstrapped: false, reason: "no-config-files" };
  const summary = runConfigBatch(wctx, false, (kind, _f, e) => recordConfigError(wctx.store, `bootstrap.${kind}`, e));
  if (wctx.store?.configDiag) wctx.store.configDiag.bootstrappedAt = (/* @__PURE__ */ new Date()).toISOString();
  return { bootstrapped: true, ...summary };
}
function configImportAllDomain(wctx, p = {}) {
  const overwrite = p?.overwrite === true, errors = [];
  const summary = runConfigBatch(wctx, overwrite, (kind, file, e) => errors.push({ file: `${kind}s/${file}`, message: String(e?.message || e).slice(0, 300) }));
  if (wctx.store?.configDiag) wctx.store.configDiag.lastImportAt = (/* @__PURE__ */ new Date()).toISOString();
  return { overwrite, ...summary, errors };
}
export {
  BUILTIN_PRESETS_DIR,
  GLOBAL_DB_OPTS,
  WORKSPACE_DB_OPTS,
  applyBuiltinPresetsDomain,
  archiveGraphDomain,
  bootstrapConfigImportDomain,
  bootstrapGlobalDb,
  commitPublishVersion,
  configImportAllDomain,
  createGraphDomain,
  exportWorkflowDomain,
  importWorkflowDomain,
  instantiateAgentDomain,
  instantiateGlobalAgentInTx,
  instantiateWorkflowDomain,
  newDraftDomain,
  openWorkspaceDomain,
  publishSkillsCheck,
  publishWantedSkills,
  rebuildConfigMirrorDomain,
  saveGraphDomain,
  sharedGraphsProjection,
  validateGraphDomain
};
