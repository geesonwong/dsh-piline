// 平台层（T023 TD-T020-01）：唯一允许引入 node:child_process 的 host 模块。
// 只做「用系统默认程序打开」，不含业务判定（协议、路径、类型拦截、平台是否支持都留在 domain）。
// 两种失败语义不得合并：同步版等待结果、失败抛错；分离版（macOS open）不等待、不检查失败。
import { spawn, spawnSync } from 'node:child_process';
import { assertCond } from '../core/errors.js';

/** 按平台取「系统默认打开」命令：macOS → open，Linux → xdg-open，其余平台 null。 */
const systemOpenCommand = (): string | null => (process.platform === 'darwin' ? 'open' : process.platform === 'linux' ? 'xdg-open' : null);

/** 用系统默认程序打开 target，同步等待结果；平台不支持抛 link.open/unsupported，打开失败抛 link.open/failed。 */
export function openWithSystemSync(target: string): void {
  const cmd = systemOpenCommand();
  assertCond(cmd, 'link.open/unsupported', `当前平台（${process.platform}）不支持系统打开。`);
  const r = spawnSync(cmd!, [target], { stdio: 'ignore', timeout: 8000 });
  assertCond(!r.error && r.status === 0, 'link.open/failed', `系统打开失败（${cmd} ${r.error ? r.error.message : 'exit ' + r.status}）：${target}`);
}

/** 用系统默认程序打开 target，不等待、不检查失败（进程分离后立即返回）。 */
export function openWithSystemDetached(target: string): void {
  spawn('open', [target], { detached: true, stdio: 'ignore' }).unref();
}

/** 读 Tailscale IPv4 地址（T024 M5 / ST-07 适配）：调 `tailscale ip -4`，命令不存在/超时/失败一律返回空数组（无 Tailscale 属正常环境，不抛错）。
 *  过滤成 100.64.0.0/10 段的判定留在 domain（业务判定不下沉）。 */
export function readTailscaleIPv4(): string[] {
  try {
    const r = spawnSync('tailscale', ['ip', '-4'], { encoding: 'utf8', timeout: 2000 });
    return String(r.stdout || '').split('\n').map((l) => l.trim()).filter(Boolean);
  } catch { return []; }
}
