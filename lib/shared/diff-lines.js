const DIFF_MAX_LINES = 2e3;
function diffLines(aText, bText) {
  const a = String(aText ?? "").split("\n");
  const b = String(bText ?? "").split("\n");
  const left = [], right = [];
  let added = 0, removed = 0, coarse = false, start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    left.push({ text: a[start], kind: "equal" });
    right.push({ text: b[start], kind: "equal" });
    start++;
  }
  let endA = a.length - 1, endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA + 1), midB = b.slice(start, endB + 1);
  const n = midA.length, m = midB.length;
  if (n > 0 && m > 0 && n + m <= DIFF_MAX_LINES) {
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i2 = n - 1; i2 >= 0; i2--) {
      for (let j2 = m - 1; j2 >= 0; j2--) {
        dp[i2][j2] = midA[i2] === midB[j2] ? dp[i2 + 1][j2 + 1] + 1 : Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        left.push({ text: midA[i++], kind: "equal" });
        right.push({ text: midB[j++], kind: "equal" });
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        left.push({ text: midA[i++], kind: "del" });
        removed++;
      } else {
        right.push({ text: midB[j++], kind: "add" });
        added++;
      }
    }
    while (i < n) {
      left.push({ text: midA[i++], kind: "del" });
      removed++;
    }
    while (j < m) {
      right.push({ text: midB[j++], kind: "add" });
      added++;
    }
  } else if (n > 0 || m > 0) {
    coarse = n + m > DIFF_MAX_LINES;
    for (const text of midA) {
      left.push({ text, kind: "del" });
      removed++;
    }
    for (const text of midB) {
      right.push({ text, kind: "add" });
      added++;
    }
  }
  for (let k = endA + 1; k < a.length; k++) left.push({ text: a[k], kind: "equal" });
  for (let k = endB + 1; k < b.length; k++) right.push({ text: b[k], kind: "equal" });
  return { left, right, added, removed, coarse };
}
export {
  DIFF_MAX_LINES,
  diffLines
};
