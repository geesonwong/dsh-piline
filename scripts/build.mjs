/* Build script for dsh-piline.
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
  outdir: 'lib',
  outbase: 'src',
  entryNames: '[dir]/[name]',
  entryPoints: ['src/shared/wf-coords.ts', 'src/shared/canvas-fit.ts', 'src/shared/ui-format.ts', 'src/shared/time-format.ts', 'src/shared/diff-lines.ts', 'src/shared/l1-owner.ts', 'src/shared/owned-skills.ts', 'src/host/db.ts', 'src/host/skills.ts', 'src/host/owned-skills.ts', 'src/host/dispatch.ts', 'src/host/lifecycle.ts', 'src/host/lock.ts', 'src/host/paths.ts', 'src/host/plugin.ts', 'src/host/prompt-section.ts', 'src/host/config-files.ts', 'src/host/routes.ts', 'src/host/service.ts', 'src/host/tasks.ts', 'src/host/tools.ts', 'src/host/tree.ts'],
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
import { cpSync, readdirSync } from 'node:fs';
rmSync('.build-client', { recursive: true, force: true });
mkdirSync('.build-client', { recursive: true });
mkdirSync('.build-client/client', { recursive: true });
/* Every file under src/client must travel: the client imports ./file-icons
   (generated icon table) beside index.ts; copying index.ts alone leaves an
   unresolvable relative import and the panel goes blank. */
for (const f of readdirSync('src/client')) cpSync(`src/client/${f}`, `.build-client/client/${f}`);
/* The client imports geometry helpers from src/shared; the shadow dir must
   carry them too, otherwise esbuild leaves a relative require() that the
   browser module loader cannot resolve and the whole panel goes blank. */
for (const f of readdirSync('src/shared')) cpSync(`src/shared/${f}`, `.build-client/shared/${f}`);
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
