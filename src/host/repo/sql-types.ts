// Repo 层 SQL 连接与行类型（T014 S2）：结构化 db/tx，行统一 SqlRow（动态行，语义同 any 的别名，集中在此一处声明）。
export type SqlRow = any;
export type SqlArgs = unknown[];
export interface SqlStatement {
  get(...params: SqlArgs): SqlRow;
  all(...params: SqlArgs): SqlRow[];
  run(...params: SqlArgs): SqlRow;
}
export interface SqlDb { prepare(sql: string): SqlStatement; }
