#!/usr/bin/env node
// Architecture & code-weight metrics for dsh-piline.
// Measures: file count, raw lines, SLOC (non-empty non-comment), avg line length, : any / as any counts.
// Generated files (scripts/gen-*.mjs output) are excluded from line/SLOC/length stats and reported as generatedFiles.
// legacy* fields compare against the v0.4 vertical-arch refactor baseline (raw 13827 / SLOC 12214) and its old −20% target;
// they are historical reference only, NOT a current target. Current readings are files / rawTotal / slocTotal / avgLineLen / avgLineOk.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out.sort();
}

/* 生成物（scripts/gen-*.mjs 的输出）不计入行数/SLOC/平均行长/超长行：它们是数据，不是手写代码。 */
const GENERATED = new Set(['src/client/runner-clips.ts', 'src/client/file-icons.ts']);
const allFiles = walk('src');
const generatedFiles = allFiles.filter((f) => GENERATED.has(f)).length;
const files = allFiles.filter((f) => !GENERATED.has(f));
const byArea = {};
let rawTotal = 0, slocTotal = 0, charsTotal = 0, anyCount = 0, asAnyCount = 0, over140 = 0;

for (const f of files) {
  const txt = readFileSync(f, 'utf8');
  const lines = txt.split('\n');
  if (txt.endsWith('\n')) lines.pop();
  let sloc = 0, inBlock = false;
  for (const l of lines) {
    charsTotal += l.length;
    if (l.length > 140) over140++;
    const s = l.trim();
    if (!s) continue;
    if (inBlock) { if (s.includes('*/')) inBlock = false; continue; }
    if (s.startsWith('//')) continue;
    if (s.startsWith('/*')) { if (!s.includes('*/')) inBlock = true; continue; }
    sloc++;
  }
  const a = (txt.match(/:\s*any\b/g) || []).length;
  const aa = (txt.match(/\bas\s+any\b/g) || []).length;
  rawTotal += lines.length;
  slocTotal += sloc;
  anyCount += a;
  asAnyCount += aa;
  const parts = f.split('/');
  const area = parts.length >= 3 ? parts.slice(0, 3).join('/') : parts.slice(0, 2).join('/');
  byArea[area] = byArea[area] || { files: 0, raw: 0, sloc: 0, any: 0 };
  byArea[area].files++;
  byArea[area].raw += lines.length;
  byArea[area].sloc += sloc;
  byArea[area].any += a;
}

/* 历史参考：v0.4 架构重构基线（非当前目标）。 */
const LEGACY_BASE_RAW = 13827;
const LEGACY_BASE_SLOC = 12214;
const avgLen = +(charsTotal / Math.max(1, rawTotal)).toFixed(1);
const rawDeltaPct = +(((rawTotal - LEGACY_BASE_RAW) / LEGACY_BASE_RAW) * 100).toFixed(2);
const slocDeltaPct = +(((slocTotal - LEGACY_BASE_SLOC) / LEGACY_BASE_SLOC) * 100).toFixed(2);

console.log(JSON.stringify({
  files: allFiles.length,
  generatedFiles,
  rawTotal,
  slocTotal,
  avgLineLen: avgLen,
  avgLineOk: avgLen <= 85,
  over140,
  anyCount,
  asAnyCount,
  legacyNote: 'v0.4 vertical-arch refactor baseline — historical reference only, not a current target',
  legacyBaseRaw: LEGACY_BASE_RAW,
  legacyBaseSloc: LEGACY_BASE_SLOC,
  legacyRawDelta: rawTotal - LEGACY_BASE_RAW,
  legacyRawDeltaPct: `${rawDeltaPct}%`,
  legacySlocDelta: slocTotal - LEGACY_BASE_SLOC,
  legacySlocDeltaPct: `${slocDeltaPct}%`,
  legacyTargetSloc20: Math.round(LEGACY_BASE_SLOC * 0.8),
}, null, 2));
if (process.argv.includes('--detail')) {
  console.table(Object.entries(byArea).sort((a, b) => b[1].sloc - a[1].sloc).map(([area, v]) => ({ area, ...v })));
}
