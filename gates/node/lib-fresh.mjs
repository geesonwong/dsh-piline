#!/usr/bin/env node
// 门禁 lib-fresh 入口：只做读参数、打印、退出码。规则在 rule()，纯函数，便于自测。
// 查什么：lib/.build-stamp.json 是否存在、是否与当前构建输入哈希一致。依据：AGENTS.md §5-R11（lib/ 为本地构建产物，改源码必须重建）与 docs/engineering/gates.md 守卫规则索引表 lib-fresh 行。
// 退出码：0 新鲜；1 戳缺失／不可读／输入不一致；2 用法错误或空转（无 lib/ 目录视为未构建，同 1 红并提示先跑 node scripts/build.mjs）。
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inputHashes } from '../../scripts/build-inputs.mjs';

export const STAMP_HINT = '先跑 node scripts/build.mjs 重建 lib/ 再提交';

/** 规则：stamp（解析后的对象或 null）与实际输入哈希 actualFiles 比对，返回问题列表（空数组＝新鲜）。 */
export function rule({ stamp, actualFiles }) {
  if (!stamp) return [`lib/.build-stamp.json 缺失或不可读：${STAMP_HINT}`];
  if (stamp.inputs?.algorithm !== 'sha256' || typeof stamp.inputs?.files !== 'object') {
    return ['lib/.build-stamp.json 缺 inputs.files（旧格式戳）：' + STAMP_HINT];
  }
  const recorded = stamp.inputs.files;
  const problems = [];
  const paths = [...new Set([...Object.keys(recorded), ...Object.keys(actualFiles)])].sort();
  for (const p of paths) {
    if (recorded[p] === undefined) problems.push(`构建后新增的输入未入戳：${p}`);
    else if (actualFiles[p] === undefined) problems.push(`戳里的输入文件已不存在：${p}`);
    else if (recorded[p] !== actualFiles[p]) problems.push(`输入已改动但产物未重建：${p}`);
  }
  if (problems.length) problems.push(STAMP_HINT);
  return problems;
}

function main() {
  const root = process.env.GATES_ROOT ? resolve(process.env.GATES_ROOT) : process.cwd();
  const stampPath = join(root, 'lib', '.build-stamp.json');
  let stamp = null;
  if (existsSync(stampPath)) {
    try { stamp = JSON.parse(readFileSync(stampPath, 'utf8')); } catch { stamp = null; }
  }
  let actualFiles;
  try { actualFiles = inputHashes(root); } catch (e) {
    console.error(`[lib-fresh] 读取构建输入失败：${e.message}；${STAMP_HINT}`);
    return 1;
  }
  const problems = rule({ stamp, actualFiles });
  if (problems.length) {
    for (const p of problems) console.error(`[lib-fresh] ${p}`);
    console.error(`[lib-fresh] FAIL：${problems.length - (problems.length > 1 ? 1 : 0)} 处不一致`);
    return 1;
  }
  console.log(`[lib-fresh] lib/.build-stamp.json 与 ${Object.keys(actualFiles).length} 个构建输入一致，产物新鲜`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  process.exit(main());
}
