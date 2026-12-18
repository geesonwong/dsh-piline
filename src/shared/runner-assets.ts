/* v0.5.1 收口：Runner 外部片段清单唯一真身（Host 静态路由白名单 / Client 片段源 / 守卫测试同源）。
   run（奔跑常态循环）内联在 client bundle（src/client/runner-clips.ts），不属于外部片段；
   其余 6 个外部片段 = 4 个调度动作（pant/cheer/wipe/drink）+ 2 个终态稳态循环（summit/meditate），
   由 scripts/gen-runner-clips.mjs 产出 assets/runner/ink-runner-<name>.svg，经 Host 精确 GET/HEAD 路由按需取。
   生成器是独立 Node .mjs，无法直接 import TS；它的 CLIPS 源素材元数据与文件名不漂移由
   tests/unit/runner-clips-assets.test.mjs 守卫。本文件双端编译，禁止依赖 DOM/Node 专有 API。 */

export const RUNNER_ACTION_CLIP_NAMES = ['pant', 'cheer', 'wipe', 'drink'] as const;
export const RUNNER_LOOP_CLIP_NAMES = ['summit', 'meditate'] as const;
/** 外部片段名（不含内联的 run），顺序即路由/清单顺序。 */
export const RUNNER_EXTERNAL_CLIP_NAMES = [...RUNNER_ACTION_CLIP_NAMES, ...RUNNER_LOOP_CLIP_NAMES] as const;

export type RunnerActionClipName = (typeof RUNNER_ACTION_CLIP_NAMES)[number];
export type RunnerLoopClipName = (typeof RUNNER_LOOP_CLIP_NAMES)[number];
export type RunnerExternalClipName = (typeof RUNNER_EXTERNAL_CLIP_NAMES)[number];

/** 静态资源路由前缀；每个外部片段注册一条精确路由（前缀 + 文件名）。 */
export const RUNNER_ASSET_ROUTE_PREFIX = '/api/piline/assets/runner/';

/** 外部片段的资产文件名（assets/runner/ 下的基名）。 */
export function runnerAssetFileName(name: RunnerExternalClipName): string {
  return `ink-runner-${name}.svg`;
}

/** 全部外部片段文件名；Host 白名单与 Client RUNNER_CLIP_FILES 共用。 */
export const RUNNER_EXTERNAL_CLIP_FILES: readonly string[] = RUNNER_EXTERNAL_CLIP_NAMES.map(runnerAssetFileName);

/** 外部片段的静态路由路径（前端 fetch 与 Host 路由注册共用）。 */
export function runnerAssetPath(name: RunnerExternalClipName): string {
  return `${RUNNER_ASSET_ROUTE_PREFIX}${runnerAssetFileName(name)}`;
}
