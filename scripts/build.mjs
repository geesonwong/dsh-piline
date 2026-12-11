/* Build script for dsh-piline.
   Host: transform src/shared/**\/*.ts and src/host/**\/*.ts (plus src/entry.ts)
   -> lib/*.js per-file (no bundling) so node --test can import individual modules.
   Client: bundle src/client/index.ts -> lib/client.js as CJS with react
   external, wrapped in the window.__ModuleLoader__.load(...) envelope the DSH
   web host expects (shape matches dsh-better-sidebar's lib/client.js). */
import { build } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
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

const hostEntryPoints = [
  ...collectTsFiles('src/shared'),
  ...collectTsFiles('src/host'),
];

await build({
  outdir: 'lib',
  outbase: 'src',
  entryNames: '[dir]/[name]',
  entryPoints: hostEntryPoints,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});
/* entry.ts output keeps './host/plugin.js' relative to lib/, so it lands at
   lib/index.js via outfile. */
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

/* The client factory body uses a top-level `return`, which is only valid CJS.
   The package.json sets "type": "module", so esbuild would parse the source as
   ESM; build from a shadow dir whose package.json says "commonjs". The output
   bytes are identical to building in place, only the parse mode differs. */
rmSync('.build-client', { recursive: true, force: true });
mkdirSync('.build-client', { recursive: true });
cpSync('src/client', '.build-client/client', { recursive: true });
cpSync('src/shared', '.build-client/shared', { recursive: true });
writeFileSync('.build-client/package.json', JSON.stringify({ type: 'commonjs' }));
try {
  await build({
    entryPoints: ['.build-client/client/index.ts'],
    outfile: 'lib/client.js',
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    external: ['react'],
    charset: 'utf8',
    sourcemap: false,
    banner: { js: "window.__ModuleLoader__.load({\n  id: 'dsh-piline',\n  factory(require) {\n    var module = { exports: {} };\n    var exports = module.exports;\n    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });" },
    footer: { js: '\n    return pilineClientFactory(require);\n  },\n});' },
    logLevel: 'info',
  });
} finally {
  rmSync('.build-client', { recursive: true, force: true });
}
