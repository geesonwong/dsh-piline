#!/usr/bin/env node
// 门禁 repo-shape 入口：只做读参数、打印、退出码。规则在 rule()，纯函数，便于自测。
// 查什么：仓根一级条目是否都在 docs/engineering/repo-layout.md 红线节的白名单里。依据：repo-layout.md「三、红线」。
// 退出码：0 合规；1 有白名单外条目；2 用法错误／白名单解析为空／扫描到 0 条（空转）。
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

/** 从目录正典解析仓根一级条目白名单。解析出 0 条返回空数组（由调用方判空转）。 */
export function parseWhitelist(markdown) {
  const line = markdown.split('\n').find((l) => l.includes('仓根只允许（一级条目白名单）'));
  if (!line) return [];
  const after = line.slice(line.indexOf('仓根只允许（一级条目白名单）'));
  return [...after.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim().replace(/\/$/, '')).filter(Boolean);
}

/** 规则：entries 中不在 whitelist 的逐个点名。 */
export function rule({ entries, whitelist }) {
  if (!Array.isArray(whitelist) || whitelist.length === 0) return { empty: '白名单解析出 0 条：检查 docs/engineering/repo-layout.md 红线节的「仓根只允许（一级条目白名单）」行' };
  if (!Array.isArray(entries) || entries.length === 0) return { empty: '仓根扫描到 0 个一级条目' };
  const allowed = new Set(whitelist.map((w) => w.replace(/\/$/, '')));
  const outside = entries.filter((e) => !allowed.has(e)).sort();
  return { outside };
}

function listRoot(root) {
  const all = readdirSync(root).filter((n) => n !== '.git');
  // gitignored 的目录与文件不属长期结构（node_modules、.piline、.agents、.worktrees 等）；
  // 符号链接（如任务工作树把 node_modules 软链到仓根）同理——git 的 node_modules/ 模式不匹配软链，这里显式跳过。
  return all.filter((n) => !lstatSync(join(root, n)).isSymbolicLink())
    .filter((n) => spawnSync('git', ['check-ignore', '-q', '--', n], { cwd: root }).status !== 0);
}

function main(argv) {
  const root = process.env.GATES_ROOT ? resolve(process.env.GATES_ROOT) : process.cwd();
  let args;
  try {
    args = argv.map((a, i) => (i % 2 ? resolve(a) : a));
    if (args.length % 2) throw new Error('参数须成对：<白名单来源 markdown> <仓根目录>');
  } catch (e) { console.error(`[repo-shape] 用法错误：${e.message}`); return 2; }
  const pairs = [];
  for (let i = 0; i < args.length; i += 2) pairs.push([args[i], args[i + 1]]);
  if (pairs.length === 0) pairs.push([join(root, 'docs', 'engineering', 'repo-layout.md'), root]);

  let bad = 0;
  for (const [mdPath, dir] of pairs) {
    let md;
    try { md = readFileSync(mdPath, 'utf8'); } catch (e) { console.error(`[repo-shape] 读不到白名单来源：${mdPath}（${e.code}）`); return 2; }
    const whitelist = parseWhitelist(md);
    const res = rule({ entries: listRoot(dir), whitelist });
    if (res.empty) { console.error(`[repo-shape] 空转：${res.empty}`); return 2; }
    if (res.outside.length) {
      bad += res.outside.length;
      for (const n of res.outside) console.error(`[repo-shape] 白名单外一级条目：${n}（${dir}）——新目录先改 docs/engineering/repo-layout.md 并追加决策`);
    }
    console.log(`[repo-shape] ${dir}：一级条目 ${res.outside.length ? '' : '全部在白名单内，'}白名单外 ${res.outside.length} 个`);
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  process.exit(main(process.argv.slice(2)));
}
