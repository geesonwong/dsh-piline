import { PilineError } from "../core/errors.js";
import { normalizeScope } from "../domain/agent.js";
import {
  archiveTaskDomain,
  pauseTaskDomain,
  resumeTaskDomain,
  taskNoteGetDomain,
  taskNoteSetDomain
} from "../domain/task-engine.js";
import {
  buildTaskDirsView,
  configExportAllDomain,
  configStatusView,
  fileOpenDomain,
  previewProjectPromptDomain,
  setProjectPromptDomain,
  skillReadGlobal,
  skillReadWorkspace,
  skillsStats,
  taskDirListingDomain,
  writeTaskColumns
} from "../domain/skills-config.js";
import {
  archiveGraphDomain,
  commitPublishVersion,
  createGraphDomain,
  newDraftDomain,
  publishSkillsCheck,
  saveGraphDomain,
  validateGraphDomain
} from "../domain/workflow.js";
import { createAgentDomain, deleteAgentDomain, saveAgentDomain, setAvatarDomain, setDefaultL1AgentDomain } from "../domain/agent.js";
import { configImportAllDomain } from "../domain/workflow.js";
import { buildDiagnostics } from "./tools.js";
const GLOBAL = {
  "skills.stats": (_s, g) => skillsStats(g, null),
  "skill.read": (_s, g, _c, p) => skillReadGlobal(g, p),
  "agent.avatar": (s, g, _c, p) => {
    setAvatarDomain(g, "global", p);
    return s.globalDesignState();
  },
  "agent.save": (s, g, _c, p) => {
    saveAgentDomain(g, "global", p);
    return s.globalDesignState();
  },
  "agent.create": (s, g, _c, p) => {
    createAgentDomain(g, "global", null, p);
    return s.globalDesignState();
  },
  "agent.delete": (s, g, _c, p) => {
    const r = deleteAgentDomain(g, "global", p);
    return r.confirmationNeeded ? r : { ...s.globalDesignState(), deleted: r.deleted };
  },
  "graph.create": (s, g, _c, p) => {
    createGraphDomain(g, "global", null, p);
    return s.globalDesignState();
  },
  "graph.newDraft": (s, g, _c, p) => {
    newDraftDomain(g, "global", p.graphId);
    return s.globalDesignState();
  },
  "graph.save": (s, g, _c, p) => {
    saveGraphDomain(g, "global", p);
    return s.globalDesignState();
  },
  "graph.publish": (s, g, _c, p) => {
    const reserved = Array.isArray(p.reservedSkillNames) ? p.reservedSkillNames : void 0;
    const vid = String(p.versionId || "").replace(/^shared:version:/, "");
    const v = g.prepare("SELECT status FROM global_graph_versions WHERE id=?").get(vid);
    if (!v) throw new PilineError("version/not-found", "Shared version not found.", 404);
    if (v.status === "published") return s.globalDesignState();
    const val = validateGraphDomain(g, "global", vid, reserved);
    if (!val.ok) throw new PilineError("graph/invalid", val.errors.join("；"));
    const check = publishSkillsCheck(s.ctx, g, "global", vid);
    const commit = () => {
      commitPublishVersion(g, "global", vid, reserved);
      return s.globalDesignState();
    };
    return check ? check.then(commit) : commit();
  },
  "graph.archive": (_s, g, _c, p) => {
    const r = archiveGraphDomain(g, "global", p);
    return r.confirmationNeeded ? r : { archived: r.archived, referencedTasks: 0, onlyArchive: false };
  }
};
const WORKSPACE = {
  "piline.diagnostics": (s, _d, _c, p, b) => buildDiagnostics(s, p?.sessionId || b?.sessionId || null),
  "task.create": (s, _d, w, p) => {
    s.createTaskRow(p, w);
    return s.stateForContext(w);
  },
  "task.run": (s, _d, w, p, b) => {
    const live = s.runtime?.agents?.get?.(b?.sessionId) || null;
    return s.runTask(p, live, null, w).then((run) => ({ ...s.stateForContext(w), run }));
  },
  "task.start": (s, _d, w, p) => s.taskPendingSkills(p.taskId, w).length ? s.assertTaskSkillsAvailable(p.taskId, w).then(() => s.startTask(p, w)) : s.startTask(p, w),
  "task.update": (s, _d, _w, p) => s.updateTaskUI(p),
  "task.dir": (_s, _d, w, p) => taskDirListingDomain(w, p),
  "task.note.get": (_s, _d, w, p) => taskNoteGetDomain(w, p),
  "task.note.set": (_s, _d, w, p) => taskNoteSetDomain(w, p),
  "file.open": (_s, _d, w, p) => fileOpenDomain(w, p),
  "task.columns.get": (s, _d, w) => s.stateForContext(w),
  "task.columns.set": (s, _d, w, p) => {
    writeTaskColumns(w, p);
    return s.stateForContext(w);
  },
  "workspace.prompt.save": (s, _d, w, p) => {
    setProjectPromptDomain(w, p);
    s.noteChange();
    return s.stateForContext(w);
  },
  "workspace.prompt.preview": (_s, _d, w, p) => previewProjectPromptDomain(w, p),
  "skill.save": (s, _d, _w, p, b) => s.saveWorkspaceSkill(p, b?.sessionId),
  "skill.delete": (s, _d, _w, p, b) => s.deleteWorkspaceSkill(p, b?.sessionId),
  "skill.list": (s, _d, w) => ({ skills: s.workspaceSkillList(w) }),
  "config.status": (_s, _d, w) => configStatusView(w, true),
  "config.export": (_s, _d, w) => configExportAllDomain(w),
  "config.import": (_s, _d, w, p) => configImportAllDomain(w, p),
  "skills.stats": (_s, _d, w) => skillsStats(w.globalDb, w),
  "skill.get": (s, _d, _w, p) => s.readWorkspaceSkill(p),
  "skill.read": (_s, _d, w, p) => skillReadWorkspace(w, p),
  "workspace.defaultL1Agent.set": (s, _d, w, p) => {
    setDefaultL1AgentDomain(w, p);
    s.noteChange();
    return s.stateForContext(w);
  },
  "workspace.taskDirs.get": (_s, _d, w) => buildTaskDirsView(w),
  "task.archive": (s, _d, w, p) => {
    archiveTaskDomain(w, p.taskId);
    return s.stateForContext(w);
  },
  "task.pause": (s, _d, w, p) => {
    pauseTaskDomain(w, p.taskId);
    return s.stateForContext(w);
  },
  "task.resume": (s, _d, w, p) => {
    resumeTaskDomain(w, p.taskId);
    return s.stateForContext(w);
  },
  "task.gate": (s, _d, _w, p, b) => s.applyHumanGate({ ...p, sessionId: b?.sessionId || null }),
  "ask.answer": (s, _d, w, p, b) => ({ ...s.stateForContext(w), result: s.answerAsk(p.messageId, p.answer, b?.sessionId || null, w) }),
  "task.complete": (s, _d, _w, p) => s.completeTask(p),
  "task.terminate": (s, _d, w, p, b) => s.terminateTask({ ...p, actorSession: b?.sessionId || w.sessionId || null, actorKind: "human" }, w),
  "task.rework": (s, _d, _w, p) => s.reworkTask(p),
  "agent.avatar": (s, _d, _w, p) => s.setAvatar(p),
  "agent.save": (s, _d, _w, p) => s.setAgent(p),
  "agent.create": (s, _d, _w, p) => s.createAgent(p),
  "agent.delete": (s, _d, _w, p) => s.deleteAgent(p),
  "graph.create": (s, _d, _w, p) => s.createGraph(p),
  "graph.save": (s, _d, _w, p) => s.saveGraph(p),
  "graph.newDraft": (s, _d, _w, p) => s.newDraft(p),
  "graph.archive": (s, _d, _w, p) => s.archiveGraph(p),
  "graph.publish": (s, _d, w, p) => {
    const check = publishSkillsCheck(s.ctx, w.db, "workspace", p.versionId, w.workspace.path);
    return check ? check.then(() => s.publishGraph(p, null, w)) : s.publishGraph(p, null, w);
  },
  "workflow.instantiate": async (s, _d, w, p) => {
    const result = await s.instantiateWorkflow(p.graphId ?? p.globalId, w.sessionId ?? void 0, w);
    return { ...s.stateForContext(w), result };
  },
  "agent.instantiate": async (s, _d, w, p) => {
    const result = await s.instantiateAgent(p.agentId ?? p.globalId, w.sessionId ?? void 0, w);
    return { ...s.stateForContext(w), result };
  }
};
function dispatchGlobalAction(svc, body) {
  const h = GLOBAL[body?.type];
  if (!h) throw new PilineError(body?.type ? "action/unknown" : "action/missing", body?.type ? `Unknown shared action: ${body.type}` : "Missing action type.");
  return h(svc, svc.ensureGlobalDb(), null, body?.payload || {}, body);
}
function dispatchWorkspaceAction(svc, body) {
  const h = WORKSPACE[body?.type];
  if (!h) throw new PilineError(body?.type ? "action/unknown" : "action/missing", body?.type ? `Unknown action: ${body.type}` : "Missing action type.");
  return h(svc, null, svc.resolveContext(body?.sessionId), body?.payload || {}, body);
}
function createAgentStore(svc, rawScope = "workspace", sessionId) {
  const global = normalizeScope(rawScope) === "global", sid = sessionId ?? svc.currentSessionId;
  const all = () => global ? svc.globalAgentsRaw() : svc.state(sid).agents;
  const bare = (r) => global ? String(r ?? "").replace(/^shared:agent:/, "") : String(r ?? "");
  const summary = (a) => ({ id: a.id, name: a.name, displayName: a.displayName, role: a.role, kind: a.kind, model: a.model, models: a.models, skills: a.skills });
  const normOwned = async (p, label) => p?.ownedSkills === void 0 ? p || {} : { ...p, ownedSkills: await svc.validateOwnedSkillListAsync(p.ownedSkills, label, !global, sid) };
  const dispatch = (type, payload) => {
    if (global) {
      svc.globalAction({ type, payload });
      svc.noteChange();
      return { agents: all() };
    }
    return { agents: svc.action({ sessionId: sid, type, payload }).agents };
  };
  return {
    scope: global ? "global" : "workspace",
    list: () => ({ agents: all().map((a) => global ? { ...summary(a), scope: "global", shared: true } : summary(a)) }),
    get: (p) => {
      const id = bare(p?.agentId);
      return { agent: all().find((a) => a.id === id || a.name === id || !global && a.sourceId === id) || null };
    },
    create: async (p) => dispatch("agent.create", await normOwned(p, `Agent ${p?.name || ""}`)),
    update: async (p) => dispatch("agent.save", { ...await normOwned(p, `Agent ${p?.name || p?.agentId || ""}`), ...global ? { agentId: bare(p?.agentId) } : {} }),
    remove: (p) => {
      const r = global ? svc.globalAction({ type: "agent.delete", payload: { ...p || {}, agentId: bare(p?.agentId) } }) : svc.action({ sessionId: sid, type: "agent.delete", payload: p || {} });
      if (r?.confirmationNeeded) return r;
      if (global) svc.noteChange();
      return { deleted: bare(p?.agentId) };
    },
    validate: (p) => {
      const id = bare(p?.agentId), a = all().find((x) => x.id === id || x.name === id);
      if (!a) throw new PilineError("agent/not-found", "Agent not found.", 404);
      const issues = [];
      if (!a.name) issues.push("name missing");
      if (!["agent", "human"].includes(a.kind)) issues.push(`invalid kind ${a.kind}`);
      return { agentId: a.id, ok: !issues.length, issues };
    }
  };
}
function createGraphStore(svc, rawScope = "workspace", sessionId) {
  const global = normalizeScope(rawScope) === "global", sid = sessionId ?? svc.currentSessionId;
  const all = () => global ? svc.globalGraphsRaw(false) : svc.state(sid).graphs;
  const gid = (r) => global ? String(r ?? "").replace(/^shared:graph:/, "") : String(r ?? "");
  const vid = (r) => global ? String(r ?? "").replace(/^shared:version:/, "") : String(r ?? "");
  const summary = (g) => ({ id: g.id, key: g.key, name: g.name, versionId: g.versionId, version: g.version, status: g.versionStatus, nodes: g.nodes?.length || 0 });
  const list = () => ({ graphs: all().map((g) => global ? { ...summary(g), scope: "global", shared: true } : summary(g)) });
  const dispatch = async (type, p) => {
    const nodes = Array.isArray(p?.nodes) && p.nodes.some((n) => n?.ownedSkills !== void 0) ? await Promise.all(p.nodes.map(async (n) => n?.ownedSkills === void 0 ? n : { ...n, ownedSkills: await svc.validateOwnedSkillListAsync(n.ownedSkills, `节点 ${n.key}`, !global, sid) })) : p?.nodes;
    const payload = nodes === p?.nodes ? p || {} : { ...p || {}, nodes };
    if (global) {
      svc.globalAction({ type, payload });
      svc.noteChange();
      return list();
    }
    return { graphs: svc.action({ sessionId: sid, type, payload }).graphs };
  };
  const archiveNote = (r) => r.referencedTasks ? `该工作流被 ${r.referencedTasks} 个 Task 引用，只能归档（软删除），不能彻底删除。` : "已归档（软删除）。";
  return {
    scope: global ? "global" : "workspace",
    list,
    get: (p) => {
      const id = gid(p?.graphId);
      return { graph: all().find((g) => g.id === id || g.key === id) || null };
    },
    create: (p) => dispatch("graph.create", p || {}),
    update: (p) => dispatch("graph.save", global ? { ...p, versionId: vid(p?.versionId) } : p),
    draft: (p) => dispatch("graph.newDraft", { ...p || {}, graphId: gid(p?.graphId) }),
    publish: async (p) => {
      const reserved = await svc.hostReservedSkillNamesFor(sid);
      if (global) {
        await svc.globalAction({ type: "graph.publish", payload: { ...p || {}, versionId: vid(p?.versionId), reservedSkillNames: reserved } });
        svc.noteChange();
        return list();
      }
      const w = svc.resolveContext(sid);
      await svc.publishSkillsCheck(p?.versionId, "workspace", w);
      return { graphs: svc.publishGraph(p || {}, reserved, w).graphs };
    },
    archive: (p) => {
      const r = global ? svc.globalAction({ type: "graph.archive", payload: { ...p || {}, graphId: gid(p?.graphId) } }) : svc.archiveGraph({ ...p || {}, graphId: gid(p?.graphId) });
      return r?.confirmationNeeded ? r : { archived: r.archived, referencedTasks: r.referencedTasks, note: archiveNote(r) };
    },
    clone: (p) => {
      if (global) {
        svc.importGlobalWorkflow({ workflow: svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) });
        svc.noteChange();
        return list();
      }
      return { graphs: svc.importWorkflow({ workflow: svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid }), sessionId: sid }).graphs };
    },
    import: (p) => {
      if (global) {
        svc.importGlobalWorkflow({ workflow: p?.workflow });
        svc.noteChange();
        return list();
      }
      return { graphs: svc.importWorkflow({ workflow: p?.workflow, sessionId: sid }).graphs };
    },
    export: (p) => global ? svc.exportGlobalWorkflow({ graphId: gid(p?.graphId) }) : svc.exportWorkflow({ graphId: p?.graphId, sessionId: sid }),
    validate: async (p) => svc.validateGraph(vid(p?.versionId), global ? "global" : "workspace", await svc.hostReservedSkillNamesFor(sid))
  };
}
export {
  createAgentStore,
  createGraphStore,
  dispatchGlobalAction,
  dispatchWorkspaceAction
};
