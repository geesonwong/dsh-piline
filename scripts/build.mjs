/* Build script for @local/piline.
   Host: transform src/host/*.ts (plus src/entry.ts) -> lib/*.js per-file (no
   bundling) so node --test can import individual modules.
   Client: bundle src/client/index.ts -> lib/client.js as CJS with react
   external, wrapped in the window.__ModuleLoader__.load(...) envelope the DSH
   web host expects (shape matches dsh-better-sidebar's lib/client.js). */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

rmSync('lib', { recursive: true, force: true });
mkdirSync('lib', { recursive: true });

await build({
  entryPoints: ['src/host/db.ts', 'src/host/demo.ts', 'src/host/dispatch.ts', 'src/host/lifecycle.ts', 'src/host/lock.ts', 'src/host/paths.ts', 'src/host/plugin.ts', 'src/host/routes.ts', 'src/host/service.ts', 'src/host/tasks.ts', 'src/host/tools.ts', 'src/host/tree.ts'],
  outdir: 'lib',
  outbase: 'src',
  entryNames: '[dir]/[name]',
  format: 'esm',
  target: 'es2022',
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
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

/* The client factory body uses a top-level `return`, which is only valid CJS.
   The package.json sets "type": "module", so esbuild would parse the source as
   ESM; build from a shadow dir whose package.json says "commonjs". The output
   bytes are identical to building in place, only the parse mode differs. */
import { cpSync } from 'node:fs';
rmSync('.build-client', { recursive: true, force: true });
mkdirSync('.build-client', { recursive: true });
cpSync('src/client/index.ts', '.build-client/index.ts');
writeFileSync('.build-client/package.json', JSON.stringify({ type: 'commonjs' }));
try {
  await build({
    entryPoints: ['.build-client/index.ts'],
    outfile: 'lib/client.js',
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    external: ['react'],
    charset: 'utf8',
    sourcemap: false,
    banner: { js: "window.__ModuleLoader__.load({\n  id: '@local/piline',\n  factory(require) {\n    var module = { exports: {} };\n    var exports = module.exports;\n    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });" },
    footer: { js: '\n    return pilineClientFactory(require);\n  },\n});' },
    logLevel: 'info',
  });
} finally {
  rmSync('.build-client', { recursive: true, force: true });
}
