// Shared helper for client source-level tests.
// Reads and joins all client files recursively in deterministic order so
// source guards stay intact when src/client/ is split into submodules.

import { readdirSync, readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT_DIR = fileURLToPath(new URL('../../src/client', import.meta.url));
const ALL_EXTS = new Set(['.ts', '.tsx', '.css']);
const TS_EXTS = new Set(['.ts', '.tsx']);
const CSS_EXTS = new Set(['.css']);

function collectFiles(dir, exts) {
  const out = [];
  const walk = cur => {
    const entries = readdirSync(cur, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && exts.has(extname(entry.name)) && !entry.name.endsWith('.d.ts')) {
        out.push(full);
      }
    }
  };
  walk(dir);
  return out;
}

export function listClientFiles(exts = ALL_EXTS) {
  return collectFiles(CLIENT_DIR, exts);
}

export function readClientSource() {
  return collectFiles(CLIENT_DIR, ALL_EXTS)
    .map(file => readFileSync(file, 'utf8'))
    .join('\n');
}

export function readClientTs() {
  return collectFiles(CLIENT_DIR, TS_EXTS)
    .map(file => readFileSync(file, 'utf8'))
    .join('\n');
}

export function readClientCss() {
  const cssFiles = collectFiles(CLIENT_DIR, CSS_EXTS);
  if (cssFiles.length) return cssFiles.map(file => readFileSync(file, 'utf8')).join('\n');
  const ts = readClientTs();
  const marker = 'const CSS = `';
  const start = ts.indexOf(marker);
  if (start === -1) return '';
  const begin = start + marker.length;
  const end = ts.indexOf('`;', begin);
  return end > begin ? ts.slice(begin, end) : '';
}

// ---- v0.2 模块化迁移（src/client/index.ts 单文件 → index.tsx + 子模块）新增 ----

const CLIENT_ROOT = CLIENT_DIR + '/';
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 读取单个客户端模块（相对 src/client 的路径，如 'features/tasks/TasksView.tsx'）；路径不得逃出 src/client。 */
export function readClientFile(relPath) {
  const full = normalize(join(CLIENT_DIR, relPath));
  assert.ok(full.startsWith(CLIENT_ROOT), `client file path escapes src/client: ${relPath}`);
  return readFileSync(full, 'utf8');
}

/** 按起止锚点切片；锚点缺失时给出带标签的断言失败（不再返回空串让后续断言静默失效）。 */
export function sliceBetween(source, start, end, label = start) {
  const a = source.indexOf(start);
  assert.ok(a >= 0, `slice start marker missing: ${label}`);
  const b = source.indexOf(end, a + start.length);
  assert.ok(b > a, `slice end marker missing: ${label} → ${end}`);
  return source.slice(a, b);
}

/** 从 start 处的 `tr(` 起扫到配对的右括号，返回实参文本（跳过字符串字面量；模板插值里的括号天然配对，无需特殊处理）；不是 tr( 调用返回 null。 */
function trArgsAt(source, start) {
  if (!/^tr\s*\(/.test(source.slice(start, start + 6))) return null;
  let depth = 0, i = start + source.slice(start).indexOf('(');
  for (; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') { i++; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      for (; j < source.length && source[j] !== c; j++) { if (source[j] === '\\') j++; }
      i = j; continue;
    }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (!depth) return source.slice(start, i + 1); }
  }
  return null;
}

/** 文案键经 tr() 使用：兼容 tr('k')、tr(cond ? 'k' : 'k2')、tr(k) 三种形态，键必须是 tr(...) 实参里的字符串字面量。 */
export const usesI18nKey = (source, key) => {
  const lit = `['"\`]${escapeRe(key)}['"\`]`;
  const re = new RegExp(`\\btr\\s*\\(`, 'g');
  let m;
  while ((m = re.exec(source))) {
    const args = trArgsAt(source, m.index);
    if (args && new RegExp(lit).test(args)) return true;
    if (args) re.lastIndex = m.index + args.length - 1;
  }
  return false;
};
