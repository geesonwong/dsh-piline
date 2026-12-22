/* 构建输入清单与哈希：build.mjs（写入 lib/.build-stamp.json）与门禁 lib-fresh（gates/node/lib-fresh.mjs）
   共用这一份正本，两边不得各写一份。哈希只依赖「仓内相对路径 + 文件内容」，与检出绝对路径无关（TD-T024-05）。 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/* 构建实际读取的全部输入：src/**（TS/TSX/CSS 全部文件）、构建脚本本身、
   package.json（version 与依赖都会影响产物）、tsconfig.json（esbuild 会自动读取）、
   i18n 字典（构建期内联进 client bundle）。 */
const INPUT_DIRS = ['src'];
const INPUT_FILES = ['scripts/build.mjs', 'package.json', 'tsconfig.json', 'docs/i18n-dictionary-v1.json'];

function walkFiles(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

/** 构建输入文件的仓内相对路径列表（posix 分隔符，排序确定）。 */
export function collectInputFiles(root = process.cwd()) {
  const files = [];
  for (const d of INPUT_DIRS) walkFiles(join(root, d), files);
  for (const f of INPUT_FILES) files.push(join(root, f));
  return files
    .map((p) => relative(root, p).split('\\').join('/'))
    .sort();
}

/** 对单个输入文件算 sha256。 */
export function fileSha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

/** 全部输入的 { 相对路径: sha256 } 映射。 */
export function inputHashes(root = process.cwd()) {
  const map = {};
  for (const rel of collectInputFiles(root)) map[rel] = fileSha256(join(root, rel));
  return map;
}
