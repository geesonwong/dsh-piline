// Shared helper for client source-level tests.
// Reads and joins all client files recursively in deterministic order so
// source guards stay intact when src/client/ is split into submodules.

import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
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
