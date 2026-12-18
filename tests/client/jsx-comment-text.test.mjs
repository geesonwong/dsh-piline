import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

/* 事故（2026-12-18）：JSX 子节点位置写了裸的 /* … *​/（没包在 {} 里），它不是注释而是文本，
   整段中文注释原样渲染到了任务页底部的待决策栏里。这里用 TypeScript 语法树找「JSX 文本里含注释符」的节点。 */
const ROOT = new URL('../../src/client/', import.meta.url).pathname;

function tsxFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? tsxFiles(p) : /\.tsx$/.test(name) ? [p] : [];
  });
}

function jsxTextWithComment(file) {
  const out = [];
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    if (ts.isJsxText(node)) {
      const text = node.getText(source);
      if (text.includes('/*') || /(^|[^:])\/\//.test(text)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
        out.push(`${file}:${line + 1} ${text.trim().slice(0, 60)}`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

test('JSX 子节点位置不出现裸注释（会当成文本渲染到界面上）', () => {
  const files = tsxFiles(ROOT);
  assert.ok(files.length > 10, `扫描到 ${files.length} 个 tsx 文件`);
  const bad = files.flatMap(jsxTextWithComment);
  assert.deepEqual(bad, [], '以下位置的注释没有包在 {} 里，会原样显示在界面上：\n' + bad.join('\n'));
});
