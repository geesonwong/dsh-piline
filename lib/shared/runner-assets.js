const RUNNER_ACTION_CLIP_NAMES = ["pant", "cheer", "wipe", "drink"];
const RUNNER_LOOP_CLIP_NAMES = ["summit", "meditate"];
const RUNNER_EXTERNAL_CLIP_NAMES = [...RUNNER_ACTION_CLIP_NAMES, ...RUNNER_LOOP_CLIP_NAMES];
const RUNNER_ASSET_ROUTE_PREFIX = "/api/piline/assets/runner/";
function runnerAssetFileName(name) {
  return `ink-runner-${name}.svg`;
}
const RUNNER_EXTERNAL_CLIP_FILES = RUNNER_EXTERNAL_CLIP_NAMES.map(runnerAssetFileName);
function runnerAssetPath(name) {
  return `${RUNNER_ASSET_ROUTE_PREFIX}${runnerAssetFileName(name)}`;
}
export {
  RUNNER_ACTION_CLIP_NAMES,
  RUNNER_ASSET_ROUTE_PREFIX,
  RUNNER_EXTERNAL_CLIP_FILES,
  RUNNER_EXTERNAL_CLIP_NAMES,
  RUNNER_LOOP_CLIP_NAMES,
  runnerAssetFileName,
  runnerAssetPath
};
