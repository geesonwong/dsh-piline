#!/usr/bin/env node
// Architecture & code-weight metrics guard for refactor/v05-vertical-arch.
// Measures: file count, raw lines, SLOC (non-empty non-comment), avg line length, : any / as any counts.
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

const files = walk('src');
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

const BASE_RAW = 13827;
const BASE_SLOC = 12214;
const avgLen = +(charsTotal / Math.max(1, rawTotal)).toFixed(1);
const rawDeltaPct = +(((rawTotal - BASE_RAW) / BASE_RAW) * 100).toFixed(2);
const slocDeltaPct = +(((slocTotal - BASE_SLOC) / BASE_SLOC) * 100).toFixed(2);

console.log(JSON.stringify({
  files: files.length,
  rawTotal,
  rawDelta: rawTotal - BASE_RAW,
  rawDeltaPct: `${rawDeltaPct}%`,
  slocTotal,
  slocDelta: slocTotal - BASE_SLOC,
  slocDeltaPct: `${slocDeltaPct}%`,
  targetSloc20: Math.round(BASE_SLOC * 0.8),
  avgLineLen: avgLen,
  avgLineOk: avgLen <= 85,
  over140,
  anyCount,
  asAnyCount,
}, null, 2));
if (process.argv.includes('--detail')) {
  console.table(Object.entries(byArea).sort((a, b) => b[1].sloc - a[1].sloc).map(([area, v]) => ({ area, ...v })));
}
