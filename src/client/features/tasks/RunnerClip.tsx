/* v0.5 调整 15：墨笔小人片段层。按调度层给的 move 与任务/环节状态显示：
   - running：奔跑循环（内联常量）；move 切到四个动作片段之一时，首次经 Host 静态路由取回、之后用模块级缓存，
     片段播完由调度层（runner-moves.ts 的 duration 定时）切回 run，本组件只负责渲染与切换处的交叉淡入。
   - 没有稳态循环时：paused → 站姿单帧；prefers-reduced-motion → 奔跑第 0 帧停帧。
   - 稳态循环（调整 7，loop 给出片段名）：completed 循环欢呼、terminated 循环喘气；片段加载完成前显示代表单帧，
     加载完成后直接替换、不做交叉淡入（交叉淡入只用于「进行中随机切入」）；prefers-reduced-motion → 停在代表单帧（喘气半蹲 / 欢呼腾空）。
   SVG 帧体不进 React 树（一次性 dangerouslySetInnerHTML 注入），样式按片段名上提到 <head> 只注入一份。
   已接进 NodeTrack.tsx（替换旧的关节坐标小人）；离开视口时由 paused 暂停动画。 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { RUNNER_CHEER_APEX_FRAME, RUNNER_MEDITATE_STILL_FRAME, RUNNER_PANT_CROUCH_FRAME, RUNNER_RUN_CLIP, RUNNER_SUMMIT_STILL_FRAME, RUNNER_STAND_FRAME, RUNNER_VIEW_BOX } from '../../runner-clips';
import type { RunnerClipName } from '../../runner-clips';
import { runnerClipContainerClass, runnerClipDurationMs, runnerClipLoadReduce, runnerClipParts, runnerClipSource } from '../../lib/runner-moves';
import type { RunnerClipLoadState, RunnerClipParts, RunnerClipStatus, RunnerMoveName } from '../../lib/runner-moves';

export type { RunnerClipStatus };
export interface RunnerClipProps {
  move: RunnerMoveName;
  status: RunnerClipStatus;
  /** 速度系数（1 = 素材原速）；片段时长按它缩放。 */
  speed?: number;
  /** 离开视口时置 true：只暂停 CSS 动画（animation-play-state），不卸载、不丢片段进度。 */
  paused?: boolean;
  /** 稳态循环的外取片段（见 runnerLoopMoveFor）；null / undefined = 没有稳态循环，按 move 调度播放。 */
  loop?: RunnerClipName | null;
  className?: string;
}

/** 稳态循环在减少动态效果（或片段未就绪）时的代表单帧。 */
export function runnerLoopStillFrame(loop: RunnerClipName): string {
  if (loop === 'summit') return RUNNER_SUMMIT_STILL_FRAME;
  if (loop === 'meditate') return RUNNER_MEDITATE_STILL_FRAME;
  return loop === 'pant' ? RUNNER_PANT_CROUCH_FRAME : RUNNER_CHEER_APEX_FRAME;
}

/** 一个可见层：奔跑循环 / 外取片段 / 单帧。 */
interface Layer {
  kind: 'run' | 'clip' | 'still';
  /** 变化即重建 DOM：同一段再次进入时从头播。 */
  key: string;
  /** 片段名（run 层与单帧为 run）。 */
  name: RunnerClipName;
  /** 层内变体：clip = 片段名，still = 状态词，run = 空串。 */
  variant: string;
  /** 只对 clip 有效（外取片段的帧体）。 */
  parts: RunnerClipParts | null;
  /** 只对 still 有效（单帧帧体）。 */
  body: string;
  /** 停帧（减少动态效果下的奔跑第 0 帧）。 */
  still: boolean;
  /** 稳态层（单帧或稳态循环片段）：进入它不从旧层交叉淡入，直接替换。 */
  steady: boolean;
}

/* 模块级缓存：同一片段全页面只取一次；失败不缓存，下次用到再试。 */
const clipCache = new Map<RunnerClipName, Promise<RunnerClipParts | null>>();

function loadClip(name: RunnerClipName): Promise<RunnerClipParts | null> {
  const hit = clipCache.get(name);
  if (hit) return hit;
  const source = runnerClipSource(name);
  const p = fetch(source.path as string, { credentials: 'same-origin', headers: { accept: 'image/svg+xml' } })
    .then((res) => (res.ok ? res.text() : null))
    .then((text) => (text === null ? null : runnerClipParts(text, name)))
    .catch(() => null);
  clipCache.set(name, p);
  void p.then((parts) => { if (!parts) clipCache.delete(name); });
  return p;
}

/* 样式只注入一份：同一 id 已存在就跳过。幂等，可在渲染期调用（首帧即有样式，避免帧组叠影闪一下）。 */
function ensureStyle(id: string, css: string): void {
  if (typeof document === 'undefined' || !css || document.getElementById(id)) return;
  const el = document.createElement('style');
  el.id = id;
  el.textContent = css;
  document.head.appendChild(el);
}

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);
  return reduce;
}

/** 层的身份：身份不变就不重建 DOM；身份变了就新建一层并把旧层淡出。 */
const layerIdentity = (l: Layer): string => `${l.kind}:${l.variant}:${l.still ? 'still' : 'play'}`;

const RUN: RunnerClipName = 'run';

export function RunnerClip({ move, status, speed = 1, paused = false, loop = null, className }: RunnerClipProps) {
  const reduceMotion = useReducedMotion();
  /* 归约器用 setState 的函数式更新串行应用（宿主 React 类型不导出 useReducer），保证并发事件按序归约、迟到的结果被丢弃。 */
  const [load, setLoad] = useState<RunnerClipLoadState>({ move: RUN, status: 'inline', parts: null });
  const seq = useRef(0);
  const [visible, setVisible] = useState<{ current: Layer; previous: Layer | null }>(() => ({
    current: { kind: 'run', key: 'run-0', name: RUN, variant: '', parts: null, body: '', still: false, steady: false },
    previous: null,
  }));

  /* 外取片段按需加载：move 是外取片段时发起；结果经归约，迟到的（片段已切走）一律丢弃。 */
  useEffect(() => {
    const name = (loop ?? move) as RunnerClipName;
    if (runnerClipSource(name).inline) return;
    setLoad((prev) => runnerClipLoadReduce(prev, { type: 'start', move: name }));
    void loadClip(name).then((parts) => setLoad((prev) => runnerClipLoadReduce(prev, parts ? { type: 'loaded', move: name, parts } : { type: 'failed', move: name })));
  }, [move, loop]);

  /* 目标层：按状态与加载结果决定显示什么；外取片段未就绪时继续显示奔跑层。 */
  const target: Layer = (() => {
    if (loop) {
      if (!reduceMotion && load.move === loop && load.status === 'ready' && load.parts) return { kind: 'clip', key: '', name: loop, variant: `loop:${loop}`, parts: load.parts, body: '', still: false, steady: true };
      return { kind: 'still', key: '', name: RUN, variant: `loop:${loop}:still`, parts: null, body: runnerLoopStillFrame(loop), still: true, steady: true };
    }
    if (status !== 'running') return { kind: 'still', key: '', name: RUN, variant: status, parts: null, body: RUNNER_STAND_FRAME, still: true, steady: true };
    const name = move as RunnerClipName;
    if (!reduceMotion && name !== RUN && load.move === name && load.status === 'ready' && load.parts) return { kind: 'clip', key: '', name, variant: name, parts: load.parts, body: '', still: false, steady: false };
    return { kind: 'run', key: '', name: RUN, variant: '', parts: null, body: '', still: reduceMotion, steady: false };
  })();
  const identity = layerIdentity(target);
  const identityRef = useRef(identity);
  const mountedRef = useRef(false);
  const prevLayerRef = useRef<Layer | null>(null);

  /* 切换处：只有「进行中随机切入」的片段层（非稳态 clip）参与时才交叉淡入（新层立即出现，旧层带 .pl-runclip-out 在 80ms 内淡出后卸载）；
     其余（奔跑、站姿、稳态循环 summit / meditate 及其代表单帧之间）直接替换，终态不入场、不交叉淡入。 */
  useLayoutEffect(() => {
    if (identityRef.current === identity) { prevLayerRef.current = target; return; }
    identityRef.current = identity;
    const transient = (l: Layer | null) => !!l && l.kind === 'clip' && !l.steady;
    const cross = mountedRef.current && (transient(target) || transient(prevLayerRef.current));
    mountedRef.current = true;
    prevLayerRef.current = target;
    seq.current += 1;
    const next = { ...target, key: `${identity}-${seq.current}` };
    if (!cross) { setVisible({ current: next, previous: null }); return; }
    setVisible((prev) => ({ current: next, previous: prev.current }));
    const timer = setTimeout(() => setVisible((prev) => (prev.previous ? { current: prev.current, previous: null } : prev)), 80);
    return () => clearTimeout(timer);
  }, [identity]); // target 的内容只随 identity 变化

  const layers = [visible.previous, visible.current];
  for (const layer of layers) {
    if (layer && layer.kind === 'run') ensureStyle('pl-runclip-style-run', RUNNER_RUN_CLIP.css);
    if (layer && layer.kind === 'clip' && layer.parts) ensureStyle(`pl-runclip-style-${layer.name}`, layer.parts.css);
  }

  const renderLayer = (layer: Layer | null, out: boolean) => {
    if (!layer) return null;
    const cls = 'pl-runclip-svg' + (out ? ' pl-runclip-out' : '') + (layer.still ? ' pl-runclip-still' : '');
    /* 终态循环片段（summit / meditate）不参与调度，按素材自带时长播放；只有调度动作才按速度系数缩放。 */
    const duration = layer.kind === 'still' || layer.name === 'summit' || layer.name === 'meditate' ? {} : { '--plrc-dur': `${runnerClipDurationMs(layer.name, speed)}ms` } as React.CSSProperties;
    const html = layer.kind === 'run' ? RUNNER_RUN_CLIP.body : layer.kind === 'clip' ? (layer.parts as RunnerClipParts).body : layer.body;
    return <svg key={layer.key} className={cls} viewBox={RUNNER_VIEW_BOX} aria-hidden="true" focusable="false" style={duration} dangerouslySetInnerHTML={{ __html: html }} />;
  };

  return (
    <span className={runnerClipContainerClass(paused, className)} aria-hidden="true">
      {renderLayer(visible.previous, true)}
      {renderLayer(visible.current, false)}
    </span>
  );
}
