import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
function openDatabase(dbPath, { readOnly = false } = {}) {
  if (typeof dbPath !== "string" || dbPath.trim() === "") throw new Error("dbPath is required");
  if (!readOnly && dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath, { readOnly });
  db.exec("PRAGMA busy_timeout=5000");
  if (!readOnly) {
    db.exec("PRAGMA journal_mode=WAL");
    db.exec("PRAGMA synchronous=NORMAL");
  }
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
const META_TABLES = /* @__PURE__ */ new Set(["global_meta", "workspace_meta"]);
function readSchemaVersion(db, table = "workspace_meta") {
  if (!META_TABLES.has(table)) throw new Error(`unsupported meta table: ${table}`);
  const row = db.prepare(`SELECT schema_version FROM ${table} WHERE id = 1`).get();
  return row ? Number(row.schema_version) : null;
}
function backupDatabase(db, targetPath) {
  if (typeof targetPath !== "string" || targetPath.trim() === "") throw new Error("targetPath is required");
  mkdirSync(dirname(targetPath), { recursive: true });
  db.prepare("VACUUM INTO ?").run(targetPath);
  return targetPath;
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
        const res = check.prepare("PRAGMA quick_check").get();
        if (res?.quick_check === "ok") return true;
      } finally {
        check.close();
      }
      try {
        unlinkSync(tmpPath);
      } catch {
      }
    } catch {
      try {
        src?.close();
      } catch {
      }
      try {
        if (existsSync(tmpPath)) unlinkSync(tmpPath);
      } catch {
      }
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
    copyFileSync(legacyPath, targetPath);
    const siblings = ["-wal", "-shm"].filter((suffix) => existsSync(legacyPath + suffix));
    for (const suffix of siblings) copyFileSync(legacyPath + suffix, targetPath + suffix);
    const verified = [legacyPath, ...siblings.map((s) => legacyPath + s)].every((src) => existsSync(targetPath + src.slice(legacyPath.length)) && readFileSync(src).equals(readFileSync(targetPath + src.slice(legacyPath.length))));
    return { ok: true, verified, method: "copy" };
  } catch {
    try {
      if (existsSync(tmpPath)) unlinkSync(tmpPath);
    } catch {
    }
    return { ok: false, verified: false, method: "none" };
  }
}
export {
  backupDatabase,
  openDatabase,
  readSchemaVersion,
  safeVacuumAdopt,
  withImmediateTx
};
