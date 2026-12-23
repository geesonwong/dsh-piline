#!/usr/bin/env node
// 门禁 docs-links 入口：只做读参数、打印、退出码。规则在 rule()，纯函数，便于自测。
// 查什么：入口索引类文档里写的仓内路径必须真实存在。依据：kit-docs 入口索引硬规则「入口文件与页面卡路径必须真实存在」。
// 扫描范围：行内反引号与表格单元里以 docs/、src/、gates/、tests/、scripts/、db/ 开头的路径；含 * < { 的示意路径不扫。
// 退出码：0 全部存在；1 有不存在的路径；2 用法错误／扫到 0 条路径（空转）。
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const PREFIX = /(?:^|[(（\s|`])((?:docs|src|gates|tests|scripts|db)\/[A-Za-z0-9_.\/-]+)/g;

/** 从一行文本取出待核路径（返回去重后的路径数组）。 */
export function extractPaths(line) {
  const out = new Set();
  for (const m of line.matchAll(PREFIX)) {
    const p = m[1].replace(/[.,;:]+$/, '').replace(/\/$/, '');
    // 示意／通配路径不扫：自身含 * < {，或匹配之后紧跟这些字符（正则会把它们截掉，只剩目录前缀）
    const next = line[m.index + m[0].length] ?? '';
    if (/[<*{]/.test(p) || /[*{]|</.test(next)) continue;
    if (p.endsWith('/')) continue;
    out.add(p);
  }
  // 相对链接：](../pages/x.md)
  for (const m of line.matchAll(/\]\((\.{1,2}\/[A-Za-z0-9_.\/-]+)\)/g)) out.add(m[1]);
  return [...out];
}

/** 规则：对每个文档逐行取路径并核存在；missing 为 {file,line,path}。
 *  仓根相对路径（docs/、src/…）对 root 解析；./ 与 ../ 相对链接对该文档所在目录解析。 */
export function rule({ docs, exists, root }) {
  if (!root) return { empty: '未提供仓根目录（root）' };
  const missing = [];
  let scanned = 0;
  for (const { file, text, base } of docs) {
    text.split('\n').forEach((line, i) => {
      for (let p of extractPaths(line)) {
        scanned++;
        const abs = p.startsWith('.') ? resolve(base, p) : resolve(root, p);
        if (!exists(abs)) missing.push({ file, line: i + 1, path: p });
      }
    });
  }
  if (scanned === 0) return { empty: '扫到 0 条路径：入口索引里没有可核对的仓内路径' };
  return { scanned, missing };
}

function main(argv) {
  const root = process.env.GATES_ROOT ? resolve(process.env.GATES_ROOT) : process.cwd();
  const files = argv.length ? argv : ['docs/README.md', 'docs/specs/ia/_SITE-IA.md'];
  const docs = [];
  for (const f of files) {
    const abs = resolve(root, f);
    if (!existsSync(abs)) { console.error(`[docs-links] 读不到文档：${f}`); return 2; }
    docs.push({ file: f, text: readFileSync(abs, 'utf8'), base: dirname(abs) });
  }
  const res = rule({ docs, exists: existsSync, root });
  if (res.empty) { console.error(`[docs-links] 空转：${res.empty}`); return 2; }
  for (const m of res.missing) console.error(`[docs-links] 路径不存在：${m.path}（${m.file}:${m.line}）`);
  console.log(`[docs-links] 扫到 ${res.scanned} 条路径，不存在 ${res.missing.length} 个`);
  return res.missing.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  process.exit(main(process.argv.slice(2)));
}
