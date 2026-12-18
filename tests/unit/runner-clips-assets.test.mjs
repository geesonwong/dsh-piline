/* v0.5 调整 15：墨笔小人素材守卫。
   HEX 匹配残留色值（#191512 这种），不匹配 url(#plrc-run-scarf) 这类片段引用。锁住 scripts/gen-runner-clips.mjs 的产物与调度层参数一致、
   换色后零残留色值、类名与 keyframes 全部带片段前缀（多段同时内联不串台）、体积上限（防止重导出时无意涨回去）。
   读 lib/ 产物（runner-clips.ts 单独编译）与 assets/runner/*.svg。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { RUNNER_CHEER_APEX_FRAME, RUNNER_PANT_CROUCH_FRAME, RUNNER_RUN_CLIP, RUNNER_STAND_FRAME, RUNNER_VIEW_BOX } from '../../lib/client/runner-clips.js';
import { RUNNER_CLIP_FILES, RUNNER_MOVE_PARAMS, RUNNER_RUN_CYCLE_MS, runnerClipAssetPath, runnerClipSource } from '../../lib/client/lib/runner-moves.js';
import {
  RUNNER_ACTION_CLIP_NAMES,
  RUNNER_ASSET_ROUTE_PREFIX,
  RUNNER_EXTERNAL_CLIP_FILES,
  RUNNER_EXTERNAL_CLIP_NAMES,
  RUNNER_LOOP_CLIP_NAMES,
  runnerAssetFileName,
  runnerAssetPath,
} from '../../lib/shared/runner-assets.js';

const ACTION_CLIPS = ['pant', 'cheer', 'wipe', 'drink'];
const LOOP_CLIPS = ['summit', 'meditate'];
const ALL_CLIPS = ['pant', 'cheer', 'wipe', 'drink', 'summit', 'meditate'];
const HEX = /#[0-9a-fA-F]{3,8}(?![\w-])/;
const asset = (name) => readFileSync(new URL(`../../assets/runner/ink-runner-${name}.svg`, import.meta.url), 'utf8');

test('runner clips ①: the inlined run loop is prefixed, token-coloured and has the expected frames/duration', () => {
  assert.equal(RUNNER_RUN_CLIP.name, 'run');
  assert.equal(RUNNER_RUN_CLIP.frames, 24);
  assert.equal(RUNNER_RUN_CLIP.durationMs, RUNNER_RUN_CYCLE_MS, 'run cycle must match the scheduler constant');
  assert.equal(RUNNER_VIEW_BOX, '392 100 308 290', 'viewBox is cropped to the figure');
  assert.match(RUNNER_RUN_CLIP.css, /^\.plrc-run-root\{--plrc-dur:0\.847s\}/);
  assert.ok(RUNNER_RUN_CLIP.css.includes('@keyframes plrc-run-kf{'));
  const frames = [...RUNNER_RUN_CLIP.body.matchAll(/<g class="plrc-run-f plrc-run-f(\d+)">/g)].map((m) => +m[1]);
  assert.deepEqual(frames, Array.from({ length: 24 }, (_, i) => i), 'frames are numbered 0..23 in order');
  const delays = [...RUNNER_RUN_CLIP.css.matchAll(/\.plrc-run-f(\d+)\{animation-delay:calc\(var\(--plrc-dur,0\.847s\)\*(-?[\d.]+)\)\}/g)];
  assert.equal(delays.length, 24, 'every frame has a calc()-based negative delay');
  assert.equal(delays[0][2], '-1.0000');
  assert.equal(delays[23][2], '-0.0417', 'last frame shows during the final 1/24 of the cycle');
  assert.ok(!/NaN|undefined/.test(RUNNER_RUN_CLIP.css + RUNNER_RUN_CLIP.body), 'no NaN/undefined leaked from the generator');
  assert.ok(!HEX.test(RUNNER_RUN_CLIP.css + RUNNER_RUN_CLIP.body), 'no raw hex colour left in the inlined run loop');
  assert.ok(RUNNER_RUN_CLIP.body.includes('fill="currentColor"'), 'body follows currentColor');
  assert.ok(RUNNER_RUN_CLIP.body.includes('var(--pl-runner-far)'), 'far limbs use --pl-runner-far');
  assert.ok(RUNNER_RUN_CLIP.body.includes('var(--pl-runner-accent)'), 'scarf/arc accent uses --pl-runner-accent');
  assert.ok(RUNNER_RUN_CLIP.body.includes('var(--pl-runner-dust)'), 'dust uses --pl-runner-dust');
  assert.ok(!RUNNER_RUN_CLIP.body.includes('inkRough') && !RUNNER_RUN_CLIP.body.includes('dustBlur'), 'filters removed');
  assert.ok(!RUNNER_RUN_CLIP.body.includes('url(#bgGrad)') && !RUNNER_RUN_CLIP.body.includes('url(#sunGlow)'), 'background removed');
  assert.ok(!/ opacity="0"/.test(RUNNER_RUN_CLIP.body), 'invisible baked particles removed (stop-opacity="0" of the shadow gradient is legit)');
  assert.ok(!/<(?:rect|line)[^>]*width="960"|<line x1="20"/.test(RUNNER_RUN_CLIP.body), 'no background rect or ground line');
  assert.ok(RUNNER_RUN_CLIP.body.length < 230_000, `run body must stay under 230KB (now ${RUNNER_RUN_CLIP.body.length})`);
});

test('runner clips ②: still frames are token-coloured and prefixed', () => {
  for (const [label, body, prefix] of [['stand', RUNNER_STAND_FRAME, 'plrc-stand'], ['apex', RUNNER_CHEER_APEX_FRAME, 'plrc-apex'], ['crouch', RUNNER_PANT_CROUCH_FRAME, 'plrc-crouch']]) {
    assert.ok(body.startsWith(`<defs><linearGradient id="${prefix}-scarf"`), `${label} frame carries its own prefixed defs`);
    assert.ok(body.includes(`<g class="${prefix}-still">`));
    assert.ok(!HEX.test(body), `${label} frame has no raw hex`);
    assert.ok(body.length < 15_000, `${label} frame is small`);
  }
});

test('runner clips ③: the six external clips match the shared manifest, disk assets, scheduler durations and the static-route whitelist', () => {
  assert.deepEqual([...RUNNER_ACTION_CLIP_NAMES], ACTION_CLIPS);
  assert.deepEqual([...RUNNER_LOOP_CLIP_NAMES], LOOP_CLIPS);
  assert.deepEqual([...RUNNER_EXTERNAL_CLIP_NAMES], ALL_CLIPS, 'external clips = four scheduled actions + two terminal loops');
  assert.deepEqual([...RUNNER_EXTERNAL_CLIP_FILES], ALL_CLIPS.map((c) => `ink-runner-${c}.svg`));
  assert.deepEqual([...RUNNER_CLIP_FILES], [...RUNNER_EXTERNAL_CLIP_FILES], 'client clip files = shared external clip files');
  assert.equal(RUNNER_ASSET_ROUTE_PREFIX, '/api/piline/assets/runner/');
  const diskFiles = readdirSync(new URL('../../assets/runner/', import.meta.url)).sort();
  assert.deepEqual(diskFiles, [...RUNNER_EXTERNAL_CLIP_FILES].sort(), 'assets/runner has exactly the six external clip files');

  assert.deepEqual(runnerClipSource('run'), { name: 'run', inline: true, path: null }, 'run stays inlined');
  assert.equal(runnerClipAssetPath('run'), null);
  for (const name of ALL_CLIPS) {
    assert.equal(runnerAssetFileName(name), `ink-runner-${name}.svg`);
    assert.equal(runnerAssetPath(name), `/api/piline/assets/runner/ink-runner-${name}.svg`);
    assert.deepEqual(runnerClipSource(name), { name, inline: false, path: runnerAssetPath(name) }, `${name}: client path derives from shared manifest`);
    assert.equal(runnerClipAssetPath(name), runnerAssetPath(name));
  }

  for (const name of ALL_CLIPS) {
    const svg = asset(name);
    const dur = Number(svg.match(new RegExp(`\\.plrc-${name}-root\\{--plrc-dur:([\\d.]+)s\\}`))?.[1]);
    assert.ok(Number.isFinite(dur) && dur > 0, `${name}: asset declares a --plrc-dur`);
    if (ACTION_CLIPS.includes(name)) {
      assert.equal(Math.round(dur * 1000), RUNNER_MOVE_PARAMS.clipMs[name], `${name}: asset duration must equal RUNNER_MOVE_PARAMS.clipMs`);
      const frames = [...svg.matchAll(new RegExp(`<g class="plrc-${name}-f plrc-${name}-f(\\d+)">`, 'g'))].length;
      assert.equal(frames, Math.round(dur * 10), `${name}: 10 fps after resampling`);
    } else {
      const frames = [...svg.matchAll(new RegExp(`<g class="plrc-${name}-f plrc-${name}-f(\\d+)">`, 'g'))].length;
      assert.equal(frames, 24, `${name}: terminal loop keeps its 24 source frames`);
    }
    assert.ok(svg.includes(`@keyframes plrc-${name}-kf{`), `${name}: prefixed keyframes`);
    assert.equal((svg.match(/<style>/g) || []).length, 1);
    assert.ok(svg.includes(`viewBox="${RUNNER_VIEW_BOX}"`), `${name}: shares the run viewBox`);
    assert.ok(!HEX.test(svg), `${name}: no raw hex colour`);
    assert.ok(!/NaN|undefined/.test(svg), `${name}: no NaN/undefined`);
    assert.ok(!svg.includes('inkRough') && !svg.includes('dustBlur') && !svg.includes('url(#bgGrad)'), `${name}: filters/background removed`);
    assert.ok(svg.trim().endsWith('</svg>'), `${name}: closed document`);
    assert.ok(Buffer.byteLength(svg) < 300_000, `${name}: under 300KB (now ${Buffer.byteLength(svg)})`);
  }
});

test('runner clips ④: every static clip class/keyframe/id is namespaced — no two clips share an identifier', () => {
  const ids = (svg) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]).concat([...svg.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  const seen = new Map();
  for (const name of ALL_CLIPS) {
    for (const id of ids(asset(name))) {
      assert.ok(id.startsWith(`plrc-${name}-`), `${name}: identifier ${id} is not prefixed`);
      assert.ok(!seen.has(id), `identifier ${id} collides between ${seen.get(id)} and ${name}`);
      seen.set(id, name);
    }
  }
  for (const id of ids(RUNNER_RUN_CLIP.body + RUNNER_RUN_CLIP.css)) assert.ok(id.startsWith('plrc-run-'), `run identifier ${id} is not prefixed`);
});

test('runner clips ⑤: RunnerClip only injects clip bodies via dangerouslySetInnerHTML and hoists styles once', () => {
  const src = readFileSync(new URL('../../src/client/features/tasks/RunnerClip.tsx', import.meta.url), 'utf8');
  assert.equal((src.match(/dangerouslySetInnerHTML=\{/g) || []).length, 1, 'exactly one injection point (the <svg> body)');
  assert.ok(!/\.innerHTML\s*=/.test(src), 'never assigns innerHTML directly');
  assert.ok(src.includes('runnerClipParts(') || src.includes('runnerClipParts,'), 'fetched text goes through runnerClipParts validation');
  assert.ok(src.includes('ensureStyle(') && src.includes("document.getElementById(id)"), 'styles are hoisted to <head> once per clip');
  assert.ok(src.includes("prefers-reduced-motion: reduce"), 'reduced motion is honoured');
  assert.ok(!/['"]#(?:191512|312a24|cf4824|fbf7ee)['"]/.test(src), 'no asset hex leaks into the component');
  assert.ok(src.includes('runnerClipContainerClass('), 'off-screen pause goes through the shared class helper');
  assert.ok(src.includes('paused = false'), 'paused prop defaults to false (in view)');
  assert.ok(/paused\?: boolean/.test(src), 'paused is an optional prop');
});

test('runner clips ⑥ (stage 2): NodeTrack renders RunnerClip, the legacy figure and its transition mapping are gone', () => {
  const nodeTrack = readFileSync(new URL('../../src/client/features/tasks/NodeTrack.tsx', import.meta.url), 'utf8');
  assert.ok(nodeTrack.includes("from './RunnerClip'"), 'NodeTrack imports RunnerClip');
  assert.ok(nodeTrack.includes('<RunnerClip move={move.move}'), 'the runner container renders RunnerClip');
  assert.ok(!nodeTrack.includes('runner-poses'), 'no runner-poses import left');
  assert.ok(!nodeTrack.includes('RunnerFigure') && !nodeTrack.includes('runnerPath') && !nodeTrack.includes('runnerFootPath'), 'legacy joint figure removed');
  assert.ok(!nodeTrack.includes('过渡映射'), 'transition mapping removed');
  assert.ok(!nodeTrack.includes('pl-dust') && !nodeTrack.includes('pl-jet') && !nodeTrack.includes('showDust'), 'CSS dust removed from the track');
  assert.ok(nodeTrack.includes('runnerClipStatusFor(taskStatus)'), 'status mapping goes through runnerClipStatusFor');
  assert.ok(nodeTrack.includes('useInViewport') && nodeTrack.includes('paused={!runnerInView}'), 'off-screen pause wired');
  assert.equal(existsSync(new URL('../../src/client/lib/runner-poses.ts', import.meta.url)), false, 'runner-poses.ts retired');
  assert.equal(existsSync(new URL('../../tests/unit/runner-poses.test.mjs', import.meta.url)), false, 'its test retired with it');
  const build = readFileSync(new URL('../../scripts/build.mjs', import.meta.url), 'utf8');
  assert.ok(!build.includes('runner-poses'), 'build list no longer compiles runner-poses');
});

test('runner clips ⑦ (stage 2 + 调整 7): container height token is 43px and the old joint-figure styles are gone', () => {
  const tokens = readFileSync(new URL('../../src/client/styles/tokens.css', import.meta.url), 'utf8');
  assert.match(tokens, /--pl-runner-h:43px/, '调整 7: runner height 64px × 2/3 ≈ 43px');
  assert.match(tokens, /--pl-runner-w:45\.6px/, 'width = height × 308/290 ≈ 45.6px');
  const css = readFileSync(new URL('../../src/client/styles/tasks.css', import.meta.url), 'utf8');
  for (const gone of ['.pl-dust', '.pl-jet', '@keyframes pl-dust-puff', '@keyframes pl-dust-jet', '.pl-track-fx', '.pl-run-far', '.pl-run-bottle', '.pl-track-runner-figure', '.pl-track-runner-pose']) {
    assert.equal(css.includes(gone), false, `${gone} must be deleted (mention-only comments are not allowed either)`);
  }
  assert.match(css, /\.pl-track-runner\{[^}]*height:var\(--pl-runner-h\)/, 'track runner container uses the height token');
  assert.match(css, /\.pl-runclip\{[^}]*height:var\(--pl-runner-h\)/, 'clip layer uses the height token');
  assert.match(css, /\.pl-runclip-paused \.pl-runclip-svg \[class\*="-f "\]\{animation-play-state:paused\}/, 'off-screen pause rule present');
  assert.match(css, /\.pl-track-runway\{/, 'runway grass/sand band is kept (independent feature)');
  assert.match(tokens, /--pl-runway-grass:/, 'runway tokens kept');
  const HEX = /#[0-9a-fA-F]{3,8}(?![\w-])/;
  const runclipBlock = css.slice(css.indexOf('/* v0.5 调整 15：墨笔小人片段层'));
  assert.ok(!HEX.test(runclipBlock), 'no raw hex in the runclip block');
});

test('runner clips ⑧: shared manifest, generator source metadata, client and host sources stay in lockstep', () => {
  const gen = readFileSync(new URL('../../scripts/gen-runner-clips.mjs', import.meta.url), 'utf8');
  const block = gen.match(/const CLIPS = \{([\s\S]*?)\n\};/)?.[1];
  assert.ok(block, 'generator CLIPS table exists');
  const entries = [...block.matchAll(/^\s*(\w+):\s*\{ file: '(ink-runner-([\w-]+)\.svg)'/gm)].map((m) => ({ key: m[1], file: m[2], fileKey: m[3] }));
  assert.deepEqual(entries.map((e) => e.key), ['run', ...RUNNER_EXTERNAL_CLIP_NAMES], 'generator clips = inline run + shared external clips');
  assert.deepEqual(entries.filter((e) => e.key !== 'run').map((e) => e.file), [...RUNNER_EXTERNAL_CLIP_FILES], 'generator external filenames = shared manifest');
  for (const e of entries) assert.equal(e.file, `ink-runner-${e.fileKey}.svg`);
  assert.deepEqual(readdirSync(new URL('../../assets/runner/', import.meta.url)).sort(), [...RUNNER_EXTERNAL_CLIP_FILES].sort(), 'generated assets and manifest do not drift');

  const moves = readFileSync(new URL('../../src/client/lib/runner-moves.ts', import.meta.url), 'utf8');
  const routes = readFileSync(new URL('../../src/host/transport/routes.ts', import.meta.url), 'utf8');
  assert.ok(moves.includes("from '../../shared/runner-assets.js'"), 'client clip source imports the shared manifest');
  assert.ok(routes.includes("from '../../shared/runner-assets.js'"), 'host routes import the shared manifest');
  assert.ok(!moves.includes('ink-runner-'), 'client does not hardcode runner filenames (only shared helper composes them)');
  assert.ok(!routes.includes('ink-runner-'), 'host does not hardcode runner filenames');
  assert.ok(!/四个白名单|白名单内的四个|白名单 4 个/.test(routes), 'stale "four files" host wording is gone');
});
