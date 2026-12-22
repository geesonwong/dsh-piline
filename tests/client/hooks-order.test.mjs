/* 依据：docs/engineering/architecture.md §1.3 守卫规则成文条款「hooks-order」。
   hooks 顺序静态守卫（P0 事故 2026-12-12：WorkflowWorkspace 的 useMemo 位于提前 return 之后，
   编辑器打开时 React #300「Rendered more hooks than during the previous render」）。
   规则：每个函数体（函数声明 / 方法 / 箭头函数 / 函数表达式）的顶层语句里，若第一个 return
   之后仍存在 hook 调用（callee 为 use 开头的标识符直接调用），判违规并报文件与行号。
   「return 在条件分支内、之后没有 hook」不报——只抓 return 后仍有 hook 的真实错序。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { listClientFiles } from '../fixtures/client-source.mjs';

/* hook 调用判定：callee 是 use 开头的标识符且不是本文件声明的局部函数
   （useTemplate 这类以 use 开头的业务函数不算 hook）；
   且不下降进嵌套函数体——内层闭包的调用不属于本组件的渲染 hooks 序列。 */
const isHookCall = (node, localFns) => ts.isCallExpression(node)
  && ts.isIdentifier(node.expression) && /^use[A-Z]/.test(node.expression.text) && !localFns.has(node.expression.text);
const hasHookCall = (stmt, localFns) => {
  let found = false;
  const walk = (n) => {
    if (found) return;
    if (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return;
    if (isHookCall(n, localFns)) { found = true; return; }
    ts.forEachChild(n, walk);
  };
  walk(stmt);
  return found;
};
const functionLikes = (source) => {
  const out = [], localFns = new Set();
  const noteName = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name) localFns.add(n.name.text);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))) localFns.add(n.name.text);
  };
  const walk = (n) => {
    if (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) out.push(n);
    noteName(n);
    ts.forEachChild(n, walk);
  };
  walk(source);
  return { out, localFns };
};

test('hooks 顺序：任何函数体的第一个 return 之后不得再调用 hooks（React #300 静态守卫）', () => {
  const violations = [];
  for (const file of listClientFiles(new Set(['.tsx']))) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const { out: fns, localFns } = functionLikes(source);
    for (const fn of fns) {
      if (!fn.body || !ts.isBlock(fn.body)) continue;
      const stmts = fn.body.statements;
      /* 早退锚点：顶层 ReturnStatement，或「无条件分支、then 直接 return」的 IfStatement
         （含大括号包裹的单 return 块）——`if (editorGraph) return ...` 正是后者。 */
      const isEarlyReturn = (st) => {
        if (ts.isReturnStatement(st)) return true;
        if (ts.isIfStatement(st) && !st.elseStatement) {
          const then = st.thenStatement;
          if (ts.isReturnStatement(then)) return true;
          if (ts.isBlock(then) && then.statements.some((x) => ts.isReturnStatement(x))) return true;
        }
        return false;
      };
      const firstReturn = stmts.findIndex((st) => isEarlyReturn(st));
      if (firstReturn < 0) continue;
      for (const st of stmts.slice(firstReturn + 1)) {
        if (hasHookCall(st, localFns)) {
          const line = source.getLineAndCharacterOfPosition(st.getStart()).line + 1;
          violations.push(`${file.replace(/^.*src\/client\//, 'src/client/')}:${line}`);
        }
      }
    }
  }
  assert.deepEqual(violations, [], `hooks called after an early return (React #300 risk):\n  ${violations.join('\n  ')}`);
});
