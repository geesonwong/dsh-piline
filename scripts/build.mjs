/* Build script for dsh-piline.
   Host: transform src/shared/**\/*.ts and src/host/**\/*.ts (plus src/entry.ts)
   -> lib/*.js per-file (no bundling) so node --test can import individual modules.
   Client: bundle src/client/index.tsx -> lib/client.js as CJS with react
   resolved ONCE from the host factory require('react'), classic JSX runtime,
   inline .css text + .json, wrapped in window.__ModuleLoader__.load(...). */
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inputHashes } from './build-inputs.mjs';

/* 版本号唯一真身是 package.json；构建期把它替换进 __PLUGIN_VERSION__，
   避免 Host 里再硬编码一份（历史上 0.9.0 散落四处，改版本必漏）。 */
const PLUGIN_VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
const define = { __PLUGIN_VERSION__: JSON.stringify(PLUGIN_VERSION) };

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
  define,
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
  define,
});

/* Client 纯逻辑（无 React / DOM 依赖）：单独产出 ESM，供 tests/unit 从 lib/ 产物导入；
   client 主入口仍由下方 single-host-react 打包为 lib/client.js。 */
await build({
  entryPoints: ['src/client/bridge/autoOpen.ts'],
  outfile: 'lib/client/bridge/autoOpen.js',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

/* 任务页流水线视图的纯逻辑（列顺序 / 可选环节 / 任务落列 / 列内排序），同样单独产出供 tests/unit 引用。 */
await build({
  entryPoints: ['src/client/features/tasks/pipelineLayout.ts'],
  outfile: 'lib/client/features/tasks/pipelineLayout.js',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

/* 客户端纯逻辑三合一份：画布几何、任务筛选/视图/diff、文本/时间/归属解析。 */
await build({
  entryPoints: ['src/client/lib/canvas-math.ts', 'src/client/lib/task-logic.ts', 'src/client/lib/text-utils.ts', 'src/client/lib/node-track.ts', 'src/client/lib/row-track.ts', 'src/client/lib/runner-moves.ts', 'src/client/lib/inbox-dock.ts', 'src/client/lib/avatar-palette.ts', 'src/client/features/shells/localAddress.ts', 'src/client/runner-clips.ts'],
  outdir: 'lib',
  outbase: 'src',
  entryNames: '[dir]/[name]',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

/* 决策弹框的纯逻辑（成功提示拼接；裁决证据 / 通用备注行 / 受阻原因的结构化取值），单独产出供单测引用。 */
for (const name of ['decisionMessage', 'gateEvidence']) await build({
  entryPoints: [`src/client/features/gate/${name}.ts`],
  outfile: `lib/client/features/gate/${name}.js`,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  bundle: false,
  sourcemap: false,
  logLevel: 'info',
});

/* Agent 直接对话的纯逻辑（agentRef 归一 / 入参 / 状态词 / 模型分组），单独产出供 tests/client 引用。 */
await build({
  entryPoints: ['src/client/features/agents/agentChatLogic.ts'],
  outfile: 'lib/client/features/agents/agentChatLogic.js',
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

/* TD-T024-05：esbuild 为第三方依赖写的来源注释以解析后的真实路径为前缀（node_modules 软链会解析成
   // ../../..../node_modules/... 或 // ../../../Volumes/.../node_modules/...），随检出深度与环境变化。
   把第一个 node_modules/ 之前的任意前缀剥掉，归一为 // node_modules/，产物与检出位置无关。 */
{
  const clientPath = 'lib/client.js';
  const raw = readFileSync(clientPath, 'utf8');
  const normalized = raw.replace(/^\/\/ \S*?node_modules\//gm, '// node_modules/');
  if (normalized !== raw) writeFileSync(clientPath, normalized);
}

/* 构建新鲜度戳（commit 档门禁 lib-fresh 的事实源）：对全部构建输入算哈希写入
   lib/.build-stamp.json；门禁重算比对，改源码未重建的提交会被拦截。
   输入清单与哈希逻辑在 scripts/build-inputs.mjs，与门禁检查器共用同一正本。 */
const inputs = inputHashes();
writeFileSync('lib/.build-stamp.json', `${JSON.stringify({
  version: PLUGIN_VERSION,
  builtAt: new Date().toISOString(),
  inputs: { algorithm: 'sha256', files: inputs },
}, null, 2)}\n`);
console.log(`build stamp: ${Object.keys(inputs).length} input files -> lib/.build-stamp.json`);
