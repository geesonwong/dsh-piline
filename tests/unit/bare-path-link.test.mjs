/* C-15c（T024-7 Geeson 裁定纳入）：正文中带空格的裸路径可点，普通文本不被误链。
   依据：docs/engineering/architecture.md §1.3「uniform-text-render」附带的裸路径预链（preLink）规则；
   样本与判据照验收契约 C-15c 七组。直接 import src 纯函数（不依赖构建产物与 DOM）。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preLink, linkKindOf } from '../../src/client/lib/text-utils.ts';

test('C-15c-1/2：带空格的绝对与 ~ 路径成链，末尾中文句号不进 href', () => {
  assert.equal(preLink('请看 /Volumes/Work Space/my file.md 这个文件'), '请看 [/Volumes/Work Space/my file.md](/Volumes/Work%20Space/my%20file.md) 这个文件');
  assert.equal(preLink('~/My Docs/a b.txt。'), '[~/My Docs/a b.txt](~/My%20Docs/a%20b.txt)。');
});

test('C-15c-3：带空格的相对路径两个都成链', () => {
  assert.equal(preLink('docs/My File.md 和 ./a b/c.txt'), '[docs/My File.md](docs/My%20File.md) 和 [./a b/c.txt](./a%20b/c.txt)');
});

test('C-15c-4：既有 Markdown 链接写法（href 带空格）不被预链拆坏', () => {
  assert.equal(preLink('[label](/Volumes/My Dir/x.md)'), '[label](/Volumes/My Dir/x.md)');
});

test('C-15c-5/反向：普通文本 0 链接且逐字不变', () => {
  const s = 'A/B 测试 N/A 日期 12/22，比例 3/4 read/write';
  assert.equal(preLink(s), s);
  assert.equal(linkKindOf('12/22'), null);
  assert.equal(linkKindOf('read/write'), null);
  assert.equal(linkKindOf('N/A'), null);
});

test('C-15c-6：代码块与行内代码内不识别', () => {
  assert.equal(preLink('```\n/Volumes/Work Space/my file.md\n```'), '```\n/Volumes/Work Space/my file.md\n```');
  assert.equal(preLink('看 `/Volumes/x y.md` 即可'), '看 `/Volumes/x y.md` 即可');
});

test('C-15c-7：中文标点紧贴不进 href', () => {
  assert.equal(preLink('见 /Volumes/My Dir/x.md，然后'), '见 [/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md)，然后');
});

test('反向：无扩展名的带空格裸路径不识别；含扩展名路径的 href 经 %20 编码后 linkKindOf 仍判 file', () => {
  assert.equal(preLink('看 /Volumes/My Dir 说明'), '看 /Volumes/My Dir 说明');
  assert.equal(linkKindOf('docs/My%20File.md'), 'file');
});

test('C-15c-8/9（L1 复核补样本）：英文句号结尾剥句号；汉字属于路径内容', () => {
  assert.equal(preLink('/Volumes/My Dir/x.md.'), '[/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md)');
  assert.equal(preLink('/Volumes/资料/a b.md'), '[/Volumes/资料/a b.md](/Volumes/资料/a%20b.md)');
  assert.equal(preLink('~/中文 目录/报告.md'), '[~/中文 目录/报告.md](~/中文%20目录/报告.md)');
  assert.equal(preLink('docs/资料/a b.md'), '[docs/资料/a b.md](docs/资料/a%20b.md)');
  assert.equal(preLink('/Volumes/资料 目录'), '/Volumes/资料 目录', '无扩展名的带空格裸路径（含汉字段）不识别');
});

test('C-15c-10（L1 S4 补样本）：句中路径前为中文标点/左开括号/引号时，起点在该标点之后，前缀与括号不进链接', () => {
  // 10a～10g：中文标点（：，；、。！？）后接带空格绝对路径
  for (const p of ['：', '，', '；', '、', '。', '！', '？']) {
    assert.equal(preLink(`前缀${p}/Volumes/My Dir/x.md 后`), `前缀${p}[/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md) 后`, p);
  }
  // 10h～10n：左开括号/引号（全角）后接带空格绝对路径，收尾括号/引号不进 href
  for (const [l, r] of [['（', '）'], ['【', '】'], ['《', '》'], ['「', '」'], ['『', '』'], ['“', '”'], ['‘', '’']]) {
    assert.equal(preLink(`前缀${l}/Volumes/My Dir/x.md${r}`), `前缀${l}[/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md)${r}`, l);
  }
  // 10o：半角左括号
  assert.equal(preLink('前缀(/Volumes/My Dir/x.md 后'), '前缀([/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md) 后');
  // 10p：中文标点后接带空格相对路径
  assert.equal(preLink('前缀：docs/My File.md 后'), '前缀：[docs/My File.md](docs/My%20File.md) 后');
  // 10q（反向）：中文标点后的带空格路径若无扩展名，不识别
  assert.equal(preLink('前缀：/Volumes/My Dir 后'), '前缀：/Volumes/My Dir 后');
});

test('C-16 断言 2（L1 S4 补）：前文已有链接时，后置围栏代码块/行内代码内原文不被改写；对照组（前文无链接）同样不改写', () => {
  const fence = '\n\n```\n/Volumes/My Dir/x.md\n/Volumes/WorkSpace/CodeProjects/dsh-piline/docs/README.md\nhttp://127.0.0.1:54400/x?a=1\n```';
  const linked = '[/Volumes/My Dir/x.md](/Volumes/My%20Dir/x.md)';
  // 前文有链接（曾因替换后索引失配把围栏内路径改写）
  assert.equal(preLink('见 /Volumes/My Dir/x.md 完' + fence), '见 ' + linked + ' 完' + fence);
  // 对照组：前文无链接
  assert.equal(preLink('见 完' + fence), '见 完' + fence);
  // 行内代码：前文有链接时同样不改写
  assert.equal(preLink('见 /Volumes/My Dir/x.md 完，再看 `/Volumes/My Dir/x.md`'), '见 ' + linked + ' 完，再看 `/Volumes/My Dir/x.md`');
  // 既有 Markdown 链接后置代码块：链接本身不被拆、代码块不改写
  assert.equal(preLink('[label](/Volumes/My Dir/x.md)' + fence), '[label](/Volumes/My Dir/x.md)' + fence);
});

test('v2 规则维持：./ ../ 单段可、多级完整、域名不识别、日期与读写词不链', () => {
  assert.equal(preLink('路径 docs/README.md 与 ./x/y.txt'), '路径 [docs/README.md](docs/README.md) 与 [./x/y.txt](./x/y.txt)');
  assert.equal(preLink('../a/b/c.md'), '[../a/b/c.md](../a/b/c.md)');
  assert.equal(preLink('见 example.com/a/b 说明'), '见 example.com/a/b 说明');
});
