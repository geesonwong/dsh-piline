import { withImmediateTx } from "./db.js";
import { ensureTaskDir } from "./tasks.js";
function seedDemo(db) {
  const has = db.prepare("SELECT count(*) n FROM graphs").get().n;
  if (has > 0) return false;
  const workspaceId = db.prepare("SELECT workspace_id FROM workspace_meta WHERE id=1").get()?.workspace_id;
  if (!workspaceId) return false;
  const now = Date.now();
  withImmediateTx(db, (tx) => {
    tx.prepare("INSERT INTO graphs (id,workspace_id,key,name,description) VALUES (?,?,?,?,?)").run("demo-graph", workspaceId, "dev", "\u5F00\u53D1", "PiLine \u793A\u4F8B\u5DE5\u4F5C\u6D41");
    tx.prepare(`INSERT INTO graph_versions
      (id,graph_id,version,status,default_l1_agent_id)
      VALUES (?,?,?,?,?)`).run("demo-graph-v1", "demo-graph", 1, "draft", "auditor");
    const node = tx.prepare(`INSERT INTO graph_nodes
      (id,graph_version_id,key,name,kind,node_role,layout_x,layout_y,prompt,config_json)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    node.run("demo-start", "demo-graph-v1", "start", "\u5F00\u59CB", "marker", "start", 180, 0, "", "{}");
    node.run("demo-n1", "demo-graph-v1", "research", "\u7B5B\u9009\u4E0E\u6F84\u6E05", "agent", "normal", 180, 90, "\u628A\u4EFB\u52A1\u76EE\u6807\u3001\u7EA6\u675F\u548C\u9A8C\u6536\u8FB9\u754C\u95EE\u6E05\u695A\u3002", "{}");
    node.run("demo-n2", "demo-graph-v1", "review", "\u4EBA\u5DE5\u8BC4\u5BA1", "human", "normal", 180, 180, "\u786E\u8BA4\u8303\u56F4\u4E0E\u98CE\u9669\u3002", "{}");
    node.run("demo-end", "demo-graph-v1", "end", "\u5B8C\u6210", "marker", "end", 180, 270, "", "{}");
    const assign = tx.prepare(`INSERT INTO node_assignments
      (id,graph_version_id,node_key,node_kind,assignee_kind,agent_id,agent_snapshot_json)
      VALUES (?,?,?,?,?,?,?)`);
    assign.run("demo-a1", "demo-graph-v1", "research", "agent", "agent", "auditor", '{"name":"auditor"}');
    assign.run("demo-a2", "demo-graph-v1", "review", "human", "human", "Geeson", '{"name":"Geeson"}');
    const edge = tx.prepare(`INSERT INTO graph_edges
      (id,graph_version_id,from_key,to_key,kind,label) VALUES (?,?,?,?,?,?)`);
    edge.run("demo-e1", "demo-graph-v1", "start", "research", "flow", "");
    edge.run("demo-e2", "demo-graph-v1", "research", "review", "flow", "");
    edge.run("demo-e3", "demo-graph-v1", "review", "end", "flow", "");
    tx.prepare("UPDATE graph_versions SET status='published', published_at=?, published_by='seed' WHERE id='demo-graph-v1'").run(now);
    tx.prepare(`INSERT INTO tasks
      (id,workspace_id,display_id,root_session_id,source_session_id,graph_id,graph_version_id,title,description,l1_agent_id,status,priority,cycle,temp_dir,revision)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      "demo-task",
      workspaceId,
      "T01",
      "demo",
      "",
      "demo-graph",
      "demo-graph-v1",
      "PiLine \u4EFB\u52A1\u9762\u677F",
      "\u628A\u4EFB\u52A1\u3001\u5DE5\u4F5C\u6D41\u548C Agent \u653E\u8FDB DSH \u9762\u677F\u3002",
      "auditor",
      "running",
      2,
      "",
      "",
      1
    );
    const wsPath = tx.prepare("SELECT workspace_path FROM workspace_meta WHERE id=1").get()?.workspace_path;
    const demoDir = wsPath ? ensureTaskDir(wsPath, { id: "demo-task", display_id: "T01", title: "PiLine \u4EFB\u52A1\u9762\u677F", graph_version_id: "demo-graph-v1", temp_dir: null }) : "";
    tx.prepare("UPDATE tasks SET temp_dir=? WHERE id=?").run(demoDir, "demo-task");
    const taskNode = tx.prepare(`INSERT INTO nodes
      (id,task_id,display_id,template_node_key,name,kind,node_role,status,is_ready,assignee_agent_id,layout_x,layout_y,prompt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    taskNode.run("demo-tn-start", "demo-task", "S", "start", "\u5F00\u59CB", "marker", "start", "completed", 0, null, 180, 0, "");
    taskNode.run("demo-tn-1", "demo-task", "1", "research", "\u7B5B\u9009\u4E0E\u6F84\u6E05", "agent", "normal", "running", 0, "auditor", 180, 90, "\u628A\u4EFB\u52A1\u76EE\u6807\u3001\u7EA6\u675F\u548C\u9A8C\u6536\u8FB9\u754C\u95EE\u6E05\u695A\u3002");
    taskNode.run("demo-tn-2", "demo-task", "2", "review", "\u4EBA\u5DE5\u8BC4\u5BA1", "human", "normal", "not_started", 1, "Geeson", 180, 180, "\u786E\u8BA4\u8303\u56F4\u4E0E\u98CE\u9669\u3002");
    taskNode.run("demo-tn-end", "demo-task", "E", "end", "\u5B8C\u6210", "marker", "end", "not_started", 0, null, 180, 270, "");
    const taskEdge = tx.prepare("INSERT INTO node_edges (id,task_id,from_node_id,to_node_id,kind,label) VALUES (?,?,?,?,?,?)");
    taskEdge.run("demo-te1", "demo-task", "demo-tn-start", "demo-tn-1", "flow", "");
    taskEdge.run("demo-te2", "demo-task", "demo-tn-1", "demo-tn-2", "flow", "");
    taskEdge.run("demo-te3", "demo-task", "demo-tn-2", "demo-tn-end", "flow", "");
    tx.prepare("UPDATE workspace_meta SET next_task_seq=2, updated_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE id=1").run();
    tx.prepare("INSERT INTO events (id,task_id,subject_kind,type,note) VALUES (?,?,?,?,?)").run("demo-event", "demo-task", "task", "task.seeded", "\u793A\u4F8B\u4EFB\u52A1");
  });
  return true;
}
export {
  seedDemo
};
