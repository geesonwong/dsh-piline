// Shared fixture for the task-page test suites:
// repo reads, CSS/rule lookups, i18n dictionary, esbuild module loading and the
// single headless-Chromium render/read implementation (skip when unavailable).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
export const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
export const readSrc = (rel) => read(`src/${rel}`);
export const exists = (rel) => existsSync(join(ROOT, rel));
export const readJson = (rel) => JSON.parse(read(rel));

export const tasksCss = read('src/client/styles/tasks.css');
export const tokensCss = read('src/client/styles/tokens.css');
export const primitivesCss = read('src/client/styles/primitives.css');
export const dict = readJson('docs/i18n-dictionary-v1.json');

export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Rule body (prefer a line-start selector, fall back to same-line rules), or '' when absent. */
export const cssRule = (name, css = tasksCss) => {
  const esc = escapeRe(name);
  return new RegExp(`(?:^|\\n)\\.${esc}\\{([^}]*)\\}`).exec(css)?.[1]
    || new RegExp(`\\.${esc}\\{([^}]*)\\}`).exec(css)?.[1] || '';
};
/** Rule body; asserts the rule exists first. */
export const rule = (name, css = tasksCss) => { const body = cssRule(name, css); assert.ok(body, `.${name} rule exists`); return body; };
export const theme = (name, css = tokensCss) => new RegExp(`\\[data-pl-theme="${name}"\\]\\{([^}]*)\\}`).exec(css)?.[1] || '';
export const mustTheme = (name, css = tokensCss) => { const body = theme(name, css); assert.ok(body, `${name} theme block exists`); return body; };
export const hoverRule = (css = tasksCss) => /\.pl-track-cell.is-hot,\.pl-track-cell:focus-within,\.pl-track-cell\.is-active\{([^}]*)\}/.exec(css)?.[1] || '';
export const has = (s, re, what = '') => assert.ok(re.test(s), `缺少：${what}`);
export const num = (re, css = tokensCss) => Number(re.exec(css)?.[1]);

/** All .ts/.tsx files under src/ joined, deterministic order (recursive walk). */
export function readSrcTsTree() {
  const files = [];
  const walk = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${ent.name}`;
      if (ent.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(ent.name)) files.push(readFileSync(p, 'utf8'));
    }
  };
  walk(join(ROOT, 'src'));
  return files.join('\n');
}

let resourcePromise;
/** Bundle and import src/client/bridge/resource.tsx with a stubbed i18n module. */
export function loadResourceModule() {
  if (!resourcePromise) {
    resourcePromise = build({
      entryPoints: [join(ROOT, 'src/client/bridge/resource.tsx')],
      bundle: true, write: false, format: 'esm', platform: 'node', target: 'node22', jsx: 'transform',
      plugins: [{
        name: 'stub-i18n',
        setup(b) {
          b.onResolve({ filter: /^\.\.\/i18n$/ }, () => ({ path: 'i18n', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: "export const tr = (key, vars) => vars ? key + ':' + JSON.stringify(vars) : key;", loader: 'js' }));
        },
      }],
    }).then((out) => import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')));
  }
  return resourcePromise;
}

const CHROMIUM_CANDIDATES = [
  process.env.CHROME_HEADLESS_PATH,
  '/Users/geeson/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

/** Resolve the headless Chromium binary (CHROME_HEADLESS_PATH first). */
export function chromiumPath() {
  return CHROMIUM_CANDIDATES.find((p) => existsSync(p)) || null;
}

/**
 * Render a temporary HTML page with headless Chromium --dump-dom and parse the
 * JSON written into <pre id=preId>. Missing Chromium skips the calling test.
 * The temp directory is always removed.
 */
export function renderReadings(html, preId, t, label = '渲染实测') {
  const chromium = chromiumPath();
  if (!chromium) { t.skip(`未找到 headless Chromium，跳过${label}`); return null; }
  const dir = mkdtempSync(join(tmpdir(), 'piline-task-page-'));
  try {
    const file = join(dir, 'fixture.html');
    writeFileSync(file, html);
    const dump = execFileSync(chromium, ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] });
    const raw = new RegExp(`<pre id="${preId}">([\\s\\S]*?)</pre>`).exec(dump)?.[1];
    assert.ok(raw && raw.trim(), `未能从 Chromium dump-dom 取到读数（输出长度 ${dump.length}）`);
    return JSON.parse(raw);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
