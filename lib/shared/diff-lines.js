const DIFF_MAX_LINES = 2e3;
function splitLines(text) {
  const s = typeof text === "string" ? text : String(text == null ? "" : text);
  return s.split("\n");
}
function diffLines(aText, bText) {
  const a = splitLines(aText);
  const b = splitLines(bText);
  const left = [];
  const right = [];
  let added = 0;
  let removed = 0;
  let coarse = false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: "equal" });
    right.push({ text: b[start], kind: "equal" });
    start += 1;
  }
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  const n = midA.length;
  const m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2 -= 1) {
      for (let j2 = m - 1; j2 >= 0; j2 -= 1) {
        dp[i2][j2] = midA[i2] === midB[j2] ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        left.push({ text: midA[i], kind: "equal" });
        right.push({ text: midB[j], kind: "equal" });
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        left.push({ text: midA[i], kind: "del" });
        removed += 1;
        i += 1;
      } else {
        right.push({ text: midB[j], kind: "add" });
        added += 1;
        j += 1;
      }
    }
    for (; i < n; i += 1) {
      left.push({ text: midA[i], kind: "del" });
      removed += 1;
    }
    for (; j < m; j += 1) {
      right.push({ text: midB[j], kind: "add" });
      added += 1;
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (let i = 0; i < n; i += 1) {
      left.push({ text: midA[i], kind: "del" });
      removed += 1;
    }
    for (let j = 0; j < m; j += 1) {
      right.push({ text: midB[j], kind: "add" });
      added += 1;
    }
  }
  for (let k = endA + 1; k < a.length; k += 1) left.push({ text: a[k], kind: "equal" });
  for (let k = endB + 1; k < b.length; k += 1) right.push({ text: b[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}
export {
  DIFF_MAX_LINES,
  diffLines
};
