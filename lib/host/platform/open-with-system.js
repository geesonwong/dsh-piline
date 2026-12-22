import { spawn, spawnSync } from "node:child_process";
import { assertCond } from "../core/errors.js";
const systemOpenCommand = () => process.platform === "darwin" ? "open" : process.platform === "linux" ? "xdg-open" : null;
function openWithSystemSync(target) {
  const cmd = systemOpenCommand();
  assertCond(cmd, "link.open/unsupported", `当前平台（${process.platform}）不支持系统打开。`);
  const r = spawnSync(cmd, [target], { stdio: "ignore", timeout: 8e3 });
  assertCond(!r.error && r.status === 0, "link.open/failed", `系统打开失败（${cmd} ${r.error ? r.error.message : "exit " + r.status}）：${target}`);
}
function openWithSystemDetached(target) {
  spawn("open", [target], { detached: true, stdio: "ignore" }).unref();
}
function readTailscaleIPv4() {
  try {
    const r = spawnSync("tailscale", ["ip", "-4"], { encoding: "utf8", timeout: 2e3 });
    return String(r.stdout || "").split("\n").map((l) => l.trim()).filter(Boolean);
  } catch {
    return [];
  }
}
export {
  openWithSystemDetached,
  openWithSystemSync,
  readTailscaleIPv4
};
