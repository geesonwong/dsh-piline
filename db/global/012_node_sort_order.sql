-- PiLine global migration v11 -> v12: explicit node order for shared workflows.
-- 与工作区 016 同构：节点顺序改成库里的显式字段，读取按 (sort_order, id)，不再
-- 依赖 `node_role='start' DESC, layout_y, created_at`（横向布局下会退化）。
ALTER TABLE global_graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- 存量回填会 UPDATE 已发布版本的节点行，撞发布不可变守卫
-- （trg_global_gn_published_upd，由 design.sql 建）；摘掉→回填→按 design.sql
-- 原文重建，全程同一事务，无空窗（同 010_collab_node_kind.sql 的处理方式）。
DROP TRIGGER IF EXISTS trg_global_gn_published_upd;

-- 存量回填：按旧排序规则（起点最前 → layout_y → layout_x → id）算一次。
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY graph_version_id
    ORDER BY (node_role = 'start') DESC, layout_y, layout_x, id
  ) - 1 AS rn
  FROM global_graph_nodes
)
UPDATE global_graph_nodes
   SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = global_graph_nodes.id);

CREATE TRIGGER IF NOT EXISTS trg_global_gn_published_upd
BEFORE UPDATE ON global_graph_nodes
WHEN (SELECT status FROM global_graph_versions WHERE id = OLD.graph_version_id) = 'published'
BEGIN SELECT RAISE(ABORT, 'published global graph_node is immutable'); END;