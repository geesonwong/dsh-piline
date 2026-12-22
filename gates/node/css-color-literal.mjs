#!/usr/bin/env node
// 门禁 css-color-literal 入口：只做读参数、打印、退出码。规则在 rule()/scanLines()，纯函数，便于自测。
// 查什么：src/client/styles/ 下 5 份非令牌样式表（primitives/tasks/workflow/agents-skills/settings-gate）中，
//   令牌块（:root / [data-pl-theme…] 花括号块）以外的硬编码色值行：#rgb/#rrggbb/#rrggbbaa、rgb()/rgba()、hsl()/hsla()。
//   tokens.css 整份是令牌层，不扫（依据：AGENTS.md §5-R10「样式只用 --pl-* 令牌，禁硬编码色值与字号」；.tsx 内联色值归 TD-T022-01）。
// 存量基线：gates/gates.yaml waivers 里本门禁按文件登记「基线 N 行」，只减不增；超出基线即红并点名「文件:行」，
//   低于基线时绿但明示「基线可下调」。豁免读法：从 ../run.mjs 的 parseRegistry 取本 id 的 waivers，rule 字段须含数字。
// 退出码：0 在基线内；1 有文件超出基线；2 用法错误／登记里缺本门禁豁免／文件缺失（空转）。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { parseRegistry } from '../run.mjs';

export const GATE_ID = 'css-color-literal';
export const SCAN_FILES = [
  'src/client/styles/primitives.css',
  'src/client/styles/tasks.css',
  'src/client/styles/workflow.css',
  'src/client/styles/agents-skills.css',
  'src/client/styles/settings-gate.css',
];
const COLOR = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/;
const TOKEN_BLOCK_START = /(^|\s)(:root|html)\s*[,{]|^\[data-pl-theme[^\n]*[,{]/;
/* [data-pl-theme] 开头的行只有在声明自定义属性（--x: …）时才算令牌块；
   主题作用下的普通规则（如 [data-pl-theme="light"] .foo{color:#fff}）不豁免。 */
const TOKEN_DECL = /--[A-Za-z][\w-]*\s*:/;

/** 令牌块行判定：从 :root / [data-pl-theme…] 块的起始行到花括号配平为止，块内行不扫。 */
export function scanLines(lines) {
  const out = [];
  let inBlock = false, depth = 0, inComment = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (inComment) { if (line.includes('*/')) inComment = false; continue; }
    const code = line.replace(/\/\*[\s\S]*?\*\//g, '');
    if (line.includes('/*') && !line.includes('*/')) { inComment = true; continue; }
    if (inBlock) {
      depth += (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
      if (depth <= 0) inBlock = false;
      continue;
    }
    const isTokenStart = TOKEN_BLOCK_START.test(code) && (/^\[data-pl-theme/.test(line.trim()) ? TOKEN_DECL.test(code) : true);
    if (isTokenStart) {
      depth = (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
      if (depth > 0) { inBlock = true; continue; }
      continue; // 单行令牌块
    }
    if (COLOR.test(code)) out.push({ line: i + 1, snippet: line.trim().slice(0, 160) });
  }
  return out;
}

/** 基线解析：waivers 里 gate===GATE_ID 的条目，rule 字段须含「基线 N 行」。返回 {path: n}。 */
export function parseBaselines(waivers) {
  const out = {};
  for (const w of waivers || []) {
    if (w.gate !== GATE_ID) continue;
    const m = /基线 (\d+) 行/.exec(w.rule || '');
    if (!m) return { error: `waiver 的 rule 缺「基线 N 行」：${w.path} → ${w.rule}` };
    out[w.path] = Number(m[1]);
  }
  return out;
}

/** 规则：逐文件比计数。超出基线 → violations（点名超出部分）；低于基线 → reducible 提示。 */
export function rule({ scanned, baselines }) {
  if (!scanned || scanned.length === 0) return { empty: '扫描到 0 份样式表' };
  if (!baselines || typeof baselines !== 'object' || baselines.error) return { empty: baselines?.error || '基线解析失败' };
  const violations = [], reducible = [], missing = [];
  for (const { file, hits } of scanned) {
    const base = baselines[file];
    if (base === undefined) { missing.push(file); continue; }
    if (hits.length > base) {
      for (const h of hits.slice(base)) violations.push({ file, line: h.line, snippet: h.snippet, over: hits.length - base });
    } else if (hits.length < base) {
      reducible.push({ file, from: base, to: hits.length });
    }
  }
  if (missing.length) return { empty: `登记里没有这些文件的基线：${missing.join(', ')}` };
  return { violations, reducible, counts: scanned.map(s => `${s.file.replace('src/client/styles/', '')} ${s.hits.length}/${baselines[s.file]}`) };
}

function main(argv) {
  const root = process.env.GATES_ROOT ? resolve(process.env.GATES_ROOT) : process.cwd();
  const yamlPath = join(root, 'gates', 'gates.yaml');
  let baselines;
  try {
    const reg = parseRegistry(readFileSync(yamlPath, 'utf8'));
    baselines = parseBaselines(reg.waivers);
  } catch (e) { console.error(`[css-color-literal] 读登记失败：${e.message}`); return 2; }
  const scanned = [];
  for (const rel of SCAN_FILES) {
    const p = join(root, rel);
    let text;
    try { text = readFileSync(p, 'utf8'); } catch { console.error(`[css-color-literal] 文件缺失：${rel}`); return 2; }
    scanned.push({ file: rel, hits: scanLines(text.split('\n')) });
  }
  const r = rule({ scanned, baselines });
  if (r.empty) { console.error(`[css-color-literal] 空转：${r.empty}`); return 2; }
  console.log(`[css-color-literal] ${r.counts.join(' · ')}（现值/基线，只减不增）`);
  for (const x of r.reducible) console.log(`[css-color-literal] 提示：${x.file} 现有 ${x.to} 行存量，基线可下调到 ${x.to}（waivers 里改「基线 ${x.to} 行」）`);
  if (r.violations.length) {
    for (const v of r.violations) console.error(`[css-color-literal] 硬编码色值超出基线：${v.file}:${v.line}（该文件超出 ${v.over} 行）→ ${v.snippet}`);
    console.error(`[css-color-literal] 共 ${r.violations.length} 行超出基线；先改用 --pl-* 令牌，或经 Geeson 拍板后调基线`);
    return 1;
  }
  return 0;
}

/* 入口比较须解码：含中文/空格的检出里 argv[1] 是解码路径，pathname 是 percent-encoded，
   不解码时 main() 不执行、检查器静默 rc=0（C-9b 退回项，T024 修复）。 */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
