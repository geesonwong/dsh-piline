/* 行级 diff 纯函数（提示词编辑弹框的实时对照）。
   输入两段原文，输出左右各一份「行 + 变化标记」列表：
   左侧删除行标 del（红），右侧新增行标 add（绿），其余 equal。
   先剥公共前后缀再对中段做 LCS；中段过大时退化为「整段替换并告警」，
   保证任意长度输入都是常数级可控的状态更新（不阻塞编辑）。

   为什么放 src/shared：无 React、无 DOM，node --test 直接测 lib/shared 产物
   （与 wf-coords / canvas-fit 同一套构建方式）。 */

export type DiffKind = 'equal' | 'add' | 'del';

export interface DiffLine {
  text: string;
  kind: DiffKind;
}

export interface LineDiff {
  left: DiffLine[];
  right: DiffLine[];
  added: number;
  removed: number;
  /** 中段超过 LCS 上限、退化为整段替换时为 true（UI 可据此提示「差异过大」）。 */
  coarse: boolean;
}

/* LCS DP 的规模上限：两侧中段行数之和超过它就不再逐行对齐。
   2000 行的 DP 是 400 万格，已经会让一次按键掉帧；提示词实际远小于此。 */
export const DIFF_MAX_LINES = 2000;

function splitLines(text: any): string[] {
  const s = typeof text === 'string' ? text : String(text == null ? '' : text);
  return s.split('\n');
}

export function diffLines(aText: any, bText: any): LineDiff {
  const a = splitLines(aText);
  const b = splitLines(bText);
  const left: DiffLine[] = [];
  const right: DiffLine[] = [];
  let added = 0;
  let removed = 0;
  let coarse = false;

  /* 公共前缀 */
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: 'equal' });
    right.push({ text: b[start], kind: 'equal' });
    start += 1;
  }
  /* 公共后缀（两侧同步收缩，保证后缀长度一致） */
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) { endA -= 1; endB -= 1; }

  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const n = midA.length;
  const m = midB.length;

  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    /* 从尾部向前填 LCS 长度表，再从头部回溯，得到稳定的「先删后加」次序。 */
    const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = midA[i] === midB[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        left.push({ text: midA[i], kind: 'equal' });
        right.push({ text: midB[j], kind: 'equal' });
        i += 1; j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        left.push({ text: midA[i], kind: 'del' });
        removed += 1;
        i += 1;
      } else {
        right.push({ text: midB[j], kind: 'add' });
        added += 1;
        j += 1;
      }
    }
    for (; i < n; i += 1) { left.push({ text: midA[i], kind: 'del' }); removed += 1; }
    for (; j < m; j += 1) { right.push({ text: midB[j], kind: 'add' }); added += 1; }
  } else if (n > 0 || m > 0) {
    /* 一侧整体为空时照常逐行标注；两侧都超限则退化为整段替换。 */
    coarse = n + m > DIFF_MAX_LINES;
    for (let i = 0; i < n; i += 1) { left.push({ text: midA[i], kind: 'del' }); removed += 1; }
    for (let j = 0; j < m; j += 1) { right.push({ text: midB[j], kind: 'add' }); added += 1; }
  }

  for (let k = endA + 1; k < a.length; k += 1) left.push({ text: a[k], kind: 'equal' });
  for (let k = endB + 1; k < b.length; k += 1) right.push({ text: b[k], kind: 'equal' });

  return { left, right, added, removed, coarse };
}