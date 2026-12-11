-- PiLine workspace migration v15 -> v16: explicit node order.
-- 节点列表此前按 `node_role='start' DESC, layout_y, created_at` 排序：横向布局时全
-- 节点 layout_y 相同、created_at 又落在同一毫秒，排序退化成物理顺序，结束节点会
-- 飘到第二位。这里加一列显式顺序，写入按提交数组下标，读取按 (sort_order, id)。
ALTER TABLE graph_nodes ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- 存量回填要 UPDATE 已发布版本的节点行，会撞上发布不可变守卫
-- （trg_gn_published_upd）。先摘掉守卫、回填完立刻按 schema.sql 原文重建，
-- 全程在本事务内，不存在空窗（同 010_collab_node_kind.sql 的处理方式）。
DROP TRIGGER IF EXISTS trg_gn_published_upd;

-- 存量回填：老图没有提交顺序可依，按旧排序规则算一次
-- （起点最前 → layout_y → layout_x → id），保证升级后顺序合理且稳定。
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (
    PARTITION BY graph_version_id
    ORDER BY (node_role = 'start') DESC, layout_y, layout_x, id
  ) - 1 AS rn
  FROM graph_nodes
)
UPDATE graph_nodes
   SET sort_order = (SELECT rn FROM ranked WHERE ranked.id = graph_nodes.id);

CREATE TRIGGER trg_gn_published_upd
BEFORE UPDATE ON graph_nodes
FOR EACH ROW WHEN OLD.graph_version_id <> NEW.graph_version_id
  OR (SELECT status FROM graph_versions WHERE id = OLD.graph_version_id) = 'published'
  OR (SELECT status FROM graph_versions WHERE id = NEW.graph_version_id) = 'published'
BEGIN
  SELECT RAISE(ABORT, 'published graph_version is immutable');
END;