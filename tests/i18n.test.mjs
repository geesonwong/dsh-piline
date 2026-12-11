/* B3 i18n 守护：字典正本（docs/i18n-dictionary-v1.json）与客户端内嵌副本必须一致，
   键集/占位符/核心键可用，且 index.ts 里的 tr('key') 不得引用字典外的键。
   纯文件读取，不依赖构建产物与第三方库（docs/ux-global-spec-v1.md §3）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const dictPath = new URL('../docs/i18n-dictionary-v1.json', import.meta.url);
const clientPath = new URL('../src/client/index.ts', import.meta.url);
const dict = JSON.parse(readFileSync(dictPath, 'utf8'));
const source = readFileSync(clientPath, 'utf8');

const placeholders = value => {
  const out = [];
  for (const m of String(value).matchAll(/\{([a-zA-Z]+)\}/g)) out.push(m[1]);
  return out;
};

test('dictionary: zh and en key sets are identical and totals match meta', () => {
  const zh = Object.keys(dict.zh).sort();
  const en = Object.keys(dict.en).sort();
  assert.deepEqual(en, zh);
  assert.equal(zh.length, dict.meta.totals.zh);
  assert.equal(en.length, dict.meta.totals.en);
  assert.ok(zh.length >= 400, 'dictionary should keep the full v1 inventory');
});

test('dictionary: every placeholder in zh exists in en with the same name', () => {
  for (const key of Object.keys(dict.zh)) {
    const zhVars = placeholders(dict.zh[key]).sort();
    const enVars = placeholders(dict.en[key]).sort();
    assert.deepEqual(enVars, zhVars, `placeholder drift at ${key}`);
  }
});

test('dictionary: core keys are non-empty in both languages', () => {
  const core = [
    'nav.tabTasks', 'nav.tabWorkflows', 'nav.tabSettings', 'common.cancel', 'common.save',
    'tasks.newTask', 'agents.newAgent', 'workflows.editor.saveDraft', 'settings.instanceSection',
    'gate.approve', 'live.badge.live', 'theme.auto', 'lang.button', 'error.notFound',
    'validation.requiredField', 'time.minutesAgo', 'canvas.nodeStatus.done', 'pri.p2',
  ];
  for (const key of core) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.zh, key), `missing zh key ${key}`);
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `missing en key ${key}`);
    assert.ok(String(dict.zh[key]).trim().length > 0, `empty zh value ${key}`);
    assert.ok(String(dict.en[key]).trim().length > 0, `empty en value ${key}`);
  }
});

test('client embeds the dictionary verbatim (single source of truth)', () => {
  const marker = 'const I18N_SOURCE = `';
  const at = source.indexOf(marker);
  assert.ok(at > 0, 'I18N_SOURCE constant not found in src/client/index.ts');
  const begin = at + marker.length;
  const end = source.indexOf('`', begin);
  assert.ok(end > begin, 'I18N_SOURCE template literal is not terminated');
  const embedded = JSON.parse(source.slice(begin, end));
  assert.deepEqual(embedded, dict);
});

test('client tr() calls only reference keys defined in the dictionary', () => {
  const keys = new Set(Object.keys(dict.zh));
  const problems = [];
  for (const m of source.matchAll(/\btr\('([^']+)'/g)) {
    const literal = m[1];
    if (/[\u4e00-\u9fff]/.test(literal)) continue;   // 中文源串回退形态
    if (!/^[a-zA-Z][\w]*\./.test(literal)) continue; // 非 key 形态
    if (literal.endsWith('.')) continue;              // 动态前缀：tr('time.weekday.' + n)
    if (!keys.has(literal)) problems.push(literal);
  }
  assert.deepEqual(problems, []);
  // Host 错误码映射的目标键也必须存在（errText）。
  for (const m of source.matchAll(/'([a-z]+\/[a-z-]+)': '([a-zA-Z][\w.]*)'/g)) {
    assert.ok(keys.has(m[2]), `error code mapping targets unknown key ${m[2]}`);
  }
});

test('language store defaults to zh and persists under piline.lang', () => {
  assert.match(source, /const PL_LANG_KEY = 'piline\.lang'/);
  assert.match(source, /const PL_LANGS = \['zh', 'en'\]/);
  assert.match(source, /return PL_LANGS\.includes\(v\) \? v : 'zh'/);
  assert.equal(dict.zh['lang.button'], '中文 / EN');
});

test('every key used by the client has an English value without Chinese text', () => {
  const exempt = new Set(['lang.button']);   // 按钮本体自带双语形态，不翻译自身
  const used = new Set();
  for (const m of source.matchAll(/\btr\('([^']+)'/g)) {
    const literal = m[1];
    if (/\u4e00-\u9fff/.test(literal)) continue;
    if (!/^[a-zA-Z][\w]*\./.test(literal) || literal.endsWith('.')) continue;
    used.add(literal);
  }
  assert.ok(used.size > 300, 'client should reference a broad slice of the dictionary');
  for (const key of used) {
    assert.ok(Object.prototype.hasOwnProperty.call(dict.en, key), `no English value for ${key}`);
    const en = String(dict.en[key]);
    assert.ok(en.trim().length > 0, `empty English value for ${key}`);
    if (!exempt.has(key)) assert.ok(!/[\u4e00-\u9fff]/.test(en), `Chinese residue in English value for ${key}: ${en}`);
  }
});
