/* Build script for dsh-piline.
   Host: transform src/shared/**\/*.ts and src/host/**\/*.ts (plus src/entry.ts)
   -> lib/*.js per-file (no bundling) so node --test can import individual modules.
   Client: bundle src/client/index.tsx -> lib/client.js as CJS with react
   resolved ONCE from the host factory require('react'), classic JSX runtime,
   inline .css text + .json, wrapped in window.__ModuleLoader__.load(...). */
import { build } from 'esbuild';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

function collectTsFiles(dir) {
  const out = [];
  const walk = cur => {
    const entries = readdirSync(cur, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
        out.push(full);
      }
    }
  };
  walk(dir);
  return out;
}

rmSync('lib', { recursive: true, force: true });
mkdirSync('lib', { recursive: true });

await build({
  outdir: 'lib',
  outbase: 'src',
  entryNames: '[dir]/[name]',
  entryPoints: [...collectTsFiles('src/shared'), ...collectTsFiles('src/host')],
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

await build({
  entryPoints: ['src/entry.ts'],
  outfile: 'lib/index.js',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

const singleReactPlugin = {
  name: 'single-host-react',
  setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'host-react' }));
    b.onLoad({ filter: /.*/, namespace: 'host-react' }, () => ({
      contents: 'module.exports = __hostReact;',
      loader: 'js',
    }));
  },
};

await build({
  entryPoints: ['src/client/index.tsx'],
  outfile: 'lib/client.js',
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  jsx: 'transform',
  jsxFactory: 'React.createElement',
  jsxFragment: 'React.Fragment',
  loader: { '.css': 'text' },
  plugins: [singleReactPlugin],
  charset: 'utf8',
  sourcemap: false,
  banner: {
    js: [
      'window.__ModuleLoader__.load({',
      "  id: 'dsh-piline',",
      '  factory(require) {',
      '    var module = { exports: {} };',
      '    var exports = module.exports;',
      "    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });",
      "    var __hostReact = require('react');",
    ].join('\n'),
  },
  footer: {
    js: '\n    return module.exports.default || module.exports;\n  },\n});',
  },
  logLevel: 'info',
});
