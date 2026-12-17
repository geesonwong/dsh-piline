// 工作空间文件浏览器：文件类型图标纯函数与文案字典守卫
// （A6 校准：源码形状断言已退役，见 R3/shape-guard-ledger.md）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

const here = new URL('../..', import.meta.url).pathname;
const icons = readFileSync(`${here}src/client/file-icons.ts`, 'utf8');
const dict = JSON.parse(readFileSync(`${here}docs/i18n-dictionary-v1.json`, 'utf8'));

test('file-type icons: folders are monochrome, files map by extension', async () => {
  const js = (await transform(icons, { loader: 'ts', format: 'esm', target: 'es2022' })).code;
  const mod = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  assert.equal(mod.iconKeyFor('S2.md'), 'markdown');
  assert.equal(mod.iconKeyFor('a.json'), 'json');
  assert.equal(mod.iconKeyFor('run.log'), 'log');
  assert.equal(mod.iconKeyFor('notes', 'dir'), 'folder');
  assert.equal(mod.iconKeyFor('unknown.xyz'), 'file');
  assert.match(mod.fileIconSvg('a.md'), /^<svg/);
  assert.match(mod.fileIconSvg('dir', 'dir'), /^<svg/);
});

test('round-21 strings exist in both languages', () => {
  for (const key of ['tasks.detail.groupBasic', 'tasks.detail.groupExt', 'tasks.detail.extEmpty', 'tasks.detail.copyRelPath', 'tasks.detail.copyAbsPath', 'tasks.detail.addToInput', 'tasks.detail.sortName', 'tasks.detail.sortTime', 'tasks.detail.dynMore', 'toast.pathAddedToInput', 'toast.pathAddFailed', 'toast.pathNoSession']) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en ${key}`);
    assert.ok(String(dict.zh[key]).trim() && String(dict.en[key]).trim(), `empty ${key}`);
  }
});
