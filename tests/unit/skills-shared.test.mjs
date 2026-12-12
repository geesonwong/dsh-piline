/* 归属技能纯规则（src/shared/owned-skills.ts）：宿主与浏览器客户端共用同一份。
   这里只测「弹框会用到」的那几条：上传目录拼装、引用栏合并、工作区只记名字的落库形态。
   渲染层没有 DOM 测试装置，交互由 tests/client-bundle.test.mjs 之外的人工走查覆盖。 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  skillFromUpload, mergeSkillSelection, validateOwnedSkillRefs, validateOwnedSkills,
  compactOwnedSkills, ownedSkillsNameJson, parseOwnedSkills, resolveSkillsStats,
} from '../../lib/shared/owned-skills.js';

const skillFile = (name, description = 'fixture') => `---\nname: ${name}\ndescription: ${description}\n---\nbody of ${name}`;

test('skillFromUpload: 剥掉目录根名，name 取 SKILL.md 文件头，参考文件按相对路径收进 files', () => {
  const built = skillFromUpload([
    { path: 'my-folder/SKILL.md', content: skillFile('picked-skill', '来自目录') },
    { path: 'my-folder/references/a.md', content: 'A' },
    { path: 'my-folder/scripts/run.sh', content: 'echo hi' },
  ]);
  assert.equal(built.ok, true, built.errors.join('；'));
  assert.equal(built.name, 'picked-skill', '目录名不参与技能名');
  assert.deepEqual(Object.keys(built.files).sort(), ['SKILL.md', 'references/a.md', 'scripts/run.sh']);
  assert.equal(built.files['references/a.md'], 'A');
});

test('skillFromUpload: 没有共同根目录时不剥前缀；平铺文件也接受', () => {
  const built = skillFromUpload([
    { path: 'SKILL.md', content: skillFile('flat-skill') },
    { path: 'notes.md', content: 'n' },
  ]);
  assert.equal(built.ok, true, built.errors.join('；'));
  assert.deepEqual(Object.keys(built.files).sort(), ['SKILL.md', 'notes.md']);
});

test('skillFromUpload: 系统垃圾文件（.DS_Store / Thumbs.db）跳过，不算进技能文件', () => {
  const built = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillFile('junk-skill') },
    { path: 'dir/.DS_Store', content: '\u0000junk' },
    { path: 'dir/Thumbs.db', content: '\u0000junk' },
    { path: 'dir/.gitignore', content: 'node_modules\n' },
  ]);
  assert.equal(built.ok, true, built.errors.join('；'));
  assert.deepEqual(Object.keys(built.files).sort(), ['.gitignore', 'SKILL.md']);
});

test('skillFromUpload: 缺 SKILL.md / 缺文件头 / 名字不合法 / 路径穿越 / 缺简介一律拒绝', () => {
  const missing = skillFromUpload([{ path: 'dir/readme.md', content: 'x' }]);
  assert.equal(missing.ok, false);
  assert.match(missing.errors.join('；'), /没有顶层的 SKILL\.md/);

  const noHeader = skillFromUpload([{ path: 'dir/SKILL.md', content: 'no frontmatter' }]);
  assert.match(noHeader.errors.join('；'), /YAML 文件头/);

  const badName = skillFromUpload([{ path: 'dir/SKILL.md', content: skillFile('Bad_Name') }]);
  assert.match(badName.errors.join('；'), /不合法/);

  const noDesc = skillFromUpload([{ path: 'dir/SKILL.md', content: '---\nname: ok-skill\n---\n' }]);
  assert.match(noDesc.errors.join('；'), /缺少 description/);

  const traversal = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillFile('ok-skill') },
    { path: 'dir/../evil.md', content: 'x' },
  ]);
  assert.equal(traversal.ok, false);
  assert.match(traversal.errors.join('；'), /路径穿越|“\.\.”/);

  assert.equal(skillFromUpload([]).ok, false);

  const binary = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillFile('ok-skill') },
    { path: 'dir/assets/logo.png', content: '\u0000PNG' },
  ]);
  assert.equal(binary.ok, false);
  assert.match(binary.errors.join('；'), /二进制/);
});

test('skillFromUpload: 二进制判定加固——控制字符占比超 10% 与常见二进制扩展名都拒绝，正常文本不受影响', () => {
  const skillMd = skillFile('ok-skill');
  /* 控制字符（除 \t \n \r）占比 > 10%，但不含空字节：也要拒。 */
  const noisy = 'ok '.repeat(20) + '\u0001\u0002\u0003\u0004\u0005\u0006\u0007\u000b\u000c\u000e\u000f\u0010\u0011\u0012\u0013';
  const byRatio = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillMd },
    { path: 'dir/data/dump.txt', content: noisy },
  ]);
  assert.equal(byRatio.ok, false);
  assert.match(byRatio.errors.join('；'), /二进制/);

  /* 常见二进制扩展名（png），内容里没有空字节：按扩展名拒绝。 */
  const byExt = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillMd },
    { path: 'dir/assets/logo.png', content: 'plain text, no null byte at all' },
  ]);
  assert.equal(byExt.ok, false);
  assert.match(byExt.errors.join('；'), /二进制/);

  /* 正常文本（含 \t \n \r，占比零控制字符）不受影响。 */
  const okText = skillFromUpload([
    { path: 'dir/SKILL.md', content: skillMd },
    { path: 'dir/notes.md', content: '正文\n制表符\t缩进\r\n结尾' },
  ]);
  assert.equal(okText.ok, true, okText.errors.join('；'));
  assert.equal(okText.name, 'ok-skill');
});

test('resolveSkillsStats: 全局作用域绑定会话被宿主拒绝时退回全局路由；工作区作用域失败不退回', async () => {
  const system = { system: [{ name: 'kit-x', refs: [] }], workspace: null };
  const rejected = async () => ({ ok: false, error: 'This session is not attached to a workspace.' });

  /* 全局作用域：绑定会话被拒 → 自动退回全局路由，标记 workspaceFallback。 */
  const r1 = await resolveSkillsStats({ scope: 'global', boundSessionId: 's1', workspaceStats: rejected, globalStats: async () => system });
  assert.equal(r1.ok, true);
  assert.equal(r1.workspaceFallback, true);
  assert.deepEqual(r1.data, system);

  /* 工作区作用域：失败照旧把错误交回（不退全局路由）。 */
  const r2 = await resolveSkillsStats({ scope: 'workspace', sessionId: 's1', boundSessionId: 's1', workspaceStats: rejected, globalStats: async () => system });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /not attached/);
  assert.equal(r2.workspaceFallback, false);

  /* 没有绑定会话 → 直接走全局路由，无退回标记。 */
  const r3 = await resolveSkillsStats({ scope: 'global', boundSessionId: null, globalStats: async () => system });
  assert.equal(r3.ok, true);
  assert.equal(r3.workspaceFallback, false);
  assert.deepEqual(r3.data, system);
});

test('mergeSkillSelection: 底座技能按勾选替换，历史名字与归属技能名保留', () => {
  const merged = mergeSkillSelection({
    skills: ['piline', 'kit-git-ops', 'legacy-skill', 'my-own', 'removed-own'],
    selectedBase: ['kit-git-ops', 'kit-browser-qa'],
    ownedNames: ['my-own'],
    baseNames: ['kit-git-ops', 'kit-browser-qa'],
    previousOwnedNames: ['my-own', 'removed-own'],
  });
  assert.deepEqual(merged, ['piline', 'legacy-skill', 'kit-git-ops', 'kit-browser-qa', 'my-own'], '取消勾选的底座技能与被删掉的归属技能都移除，历史名字原样保留');
});

test('validateOwnedSkillRefs: 只记名字的条目合法；名字不合法/重复拒绝；带全文的仍走完整校验', () => {
  const ok = validateOwnedSkillRefs([{ name: 'a-skill' }, { name: 'b-skill', files: {} }]);
  assert.equal(ok.ok, true, ok.errors.join('；'));
  assert.deepEqual(ok.skills.map(skill => skill.name), ['a-skill', 'b-skill']);
  assert.deepEqual(ok.skills[0].files, {});

  assert.match(validateOwnedSkillRefs([{ name: 'Bad_Name' }]).errors.join('；'), /不合法/);
  assert.match(validateOwnedSkillRefs([{ name: 'a-skill' }, { name: 'a-skill' }]).errors.join('；'), /重复/);
  assert.match(validateOwnedSkillRefs([{ name: '-lead' }]).errors.join('；'), /不合法/);

  const full = validateOwnedSkillRefs([{ name: 'alias', files: { 'SKILL.md': skillFile('real-name') } }], { reservedNames: ['real-name'] });
  assert.equal(full.ok, false);
  assert.match(full.errors.join('；'), /与宿主已有 Skill 同名/);
  assert.equal(validateOwnedSkills([{ name: 'alias', files: { 'SKILL.md': skillFile('real-name') } }]).skills[0].name, 'real-name');
});

test('compactOwnedSkills / ownedSkillsNameJson: 有全文的保留，只记名字的压成 { name }', () => {
  const compact = compactOwnedSkills([
    { name: 'with-files', files: { 'SKILL.md': skillFile('with-files') } },
    { name: 'name-only', files: {} },
  ]);
  assert.deepEqual(compact, [{ name: 'with-files', files: { 'SKILL.md': skillFile('with-files') } }, { name: 'name-only' }]);
  assert.equal(ownedSkillsNameJson(compact), JSON.stringify([{ name: 'with-files' }, { name: 'name-only' }]));
  assert.deepEqual(parseOwnedSkills(JSON.stringify([{ name: 'name-only' }])), [{ name: 'name-only', files: {} }]);
});
