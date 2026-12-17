import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
const META_TABLES = /* @__PURE__ */ new Set(["global_meta", "workspace_meta"]);
const rmQuiet = (p) => {
  try {
    if (existsSync(p)) unlinkSync(p);
  } catch {
  }
};
function openDatabase(dbPath, { readOnly = false } = {}) {
  if (typeof dbPath !== "string" || !dbPath.trim()) throw new Error("dbPath is required");
  if (!readOnly && dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { readOnly });
  db.exec("PRAGMA busy_timeout=5000");
  if (!readOnly) db.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL");
  db.exec("PRAGMA foreign_keys=ON");
  return db;
}
function withImmediateTx(db, fn) {
  if (typeof fn !== "function") throw new Error("transaction body is required");
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
    }
    throw error;
  }
}
function readSchemaVersion(db, table2 = "workspace_meta") {
  if (!META_TABLES.has(table2)) throw new Error(`unsupported meta table: ${table2}`);
  const row = db.prepare(`SELECT schema_version FROM ${table2} WHERE id = 1`).get();
  return row ? Number(row.schema_version) : null;
}
function backupDatabase(db, targetPath) {
  if (typeof targetPath !== "string" || !targetPath.trim()) throw new Error("targetPath is required");
  mkdirSync(dirname(targetPath), { recursive: true });
  db.prepare("VACUUM INTO ?").run(targetPath);
  return targetPath;
}
const ident = (s) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(s)) throw new Error(`invalid SQL identifier: ${s}`);
  return s;
};
function insertRow(tx, name, row, orIgnore = false) {
  const keys = Object.keys(row).filter((k) => row[k] !== void 0);
  return tx.prepare(`${orIgnore ? "INSERT OR IGNORE INTO" : "INSERT INTO"} ${ident(name)} (${keys.map(ident).join(",")}) VALUES (${keys.map(() => "?").join(",")})`).run(...keys.map((k) => row[k]));
}
function table(db, name) {
  const t = ident(name), get = (sql, ...p) => db.prepare(sql).get(...p);
  const setClause = (fields) => {
    const keys = Object.keys(fields).filter((k) => fields[k] !== void 0);
    if (!keys.length) throw new Error("patch requires at least one field");
    return { keys, sql: keys.map((k) => `${ident(k)}=?`).join(",") };
  };
  const update = (where, fields, params) => {
    const s = setClause(fields);
    return db.prepare(`UPDATE ${t} SET ${s.sql} WHERE ${where}`).run(...s.keys.map((k) => fields[k]), ...params);
  };
  return {
    byId: (id) => get(`SELECT * FROM ${t} WHERE id=?`, id),
    findOne: (where = "1=1", ...p) => get(`SELECT * FROM ${t} WHERE ${where}`, ...p),
    findAll: (where = "1=1", ...p) => db.prepare(`SELECT * FROM ${t} WHERE ${where}`).all(...p),
    exists: (where = "1=1", ...p) => !!get(`SELECT 1 FROM ${t} WHERE ${where}`, ...p),
    count: (where = "1=1", ...p) => Number(get(`SELECT count(*) n FROM ${t} WHERE ${where}`, ...p)?.n || 0),
    insert: (row, orIgnore = false) => insertRow(db, t, row, orIgnore),
    patch: (id, fields) => update("id=?", fields, [id]),
    patchWhere: (where, fields, ...p) => update(where, fields, p),
    delById: (id) => db.prepare(`DELETE FROM ${t} WHERE id=?`).run(id),
    delWhere: (where, ...p) => db.prepare(`DELETE FROM ${t} WHERE ${where}`).run(...p)
  };
}
function tryVacuumCopy(legacyPath, tmpPath) {
  for (const readOnly of [false, true]) {
    let src = null;
    try {
      src = new DatabaseSync(legacyPath, { readOnly });
      src.exec("PRAGMA busy_timeout=5000");
      src.prepare("VACUUM INTO ?").run(tmpPath);
      src.close();
      src = null;
      const check = new DatabaseSync(tmpPath, { readOnly: true });
      try {
        if (check.prepare("PRAGMA quick_check").get()?.quick_check === "ok") return true;
      } finally {
        check.close();
      }
      rmQuiet(tmpPath);
    } catch {
      try {
        src?.close();
      } catch {
      }
      rmQuiet(tmpPath);
    }
  }
  return false;
}
function safeVacuumAdopt(legacyPath, targetPath) {
  mkdirSync(dirname(targetPath), { recursive: true });
  const tmpPath = `${targetPath}.adopt-${process.pid}-${Date.now()}.tmp`;
  try {
    if (tryVacuumCopy(legacyPath, tmpPath)) {
      renameSync(tmpPath, targetPath);
      return { ok: true, verified: existsSync(targetPath), method: "vacuum" };
    }
    const suffixes = ["", ...["-wal", "-shm"].filter((s) => existsSync(legacyPath + s))];
    for (const s of suffixes) copyFileSync(legacyPath + s, targetPath + s);
    return { ok: true, verified: suffixes.every((s) => existsSync(targetPath + s) && readFileSync(legacyPath + s).equals(readFileSync(targetPath + s))), method: "copy" };
  } catch {
    rmQuiet(tmpPath);
    return { ok: false, verified: false, method: "none" };
  }
}
export {
  backupDatabase,
  insertRow,
  openDatabase,
  readSchemaVersion,
  safeVacuumAdopt,
  table,
  withImmediateTx
};
