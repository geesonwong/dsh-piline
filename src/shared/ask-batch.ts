import type { Row } from './action-contracts.js';
// 提问成组（工作区 v26）：题目结构、清单正文与回执文本。Host 与测试共用，Client 不依赖。
// 文字补充属于回答（answer 中的「补充：」段），不属于题目。
/* 题数不设上限（Geeson 2026-12-13 S1：实际会一次问 9、10 道）。此前 ASK_MAX_QUESTIONS=5 且是静默 slice——
 * 超出的题被丢掉、清单却照写，用户答了也不存在，比报错更糟。选项仍上限 8 个：作答格式用字母 1-A，而字母表只有 A–H。 */

export const ASK_MAX_OPTIONS = 8;

export const ASK_LETTERS = 'ABCDEFGH';

export interface AskOption { label: string; description: string; recommended: boolean }

export interface AskQuestion { title: string; detail: string; multi: boolean; options: AskOption[] }

const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
/* Agent 有时把选项序号也写进标题（「A. 收口」「B、xxx」），插件又按位置统一生成 A–H 字母，
   原文照排会变成「- A. A. 收口」。只剥掉与本项应得字母一致的前缀；裸字母（「A 股」）和异位前缀是正文，不动。 */

const SELF_NUMBER_RE = /^([A-Ha-h])\s*[.．、)）:：]\s*/;

export function stripOptionLetter(label: string, index: number): string {
  const m = SELF_NUMBER_RE.exec(label);
  if (!m || m[1].toUpperCase() !== ASK_LETTERS[index]) return label;
  return label.slice(m[0].length).trim() || label;
}
/** 把工具入参（单题旧形态或 questions 数组）归一为题目数组；标题与选项文字为空的项由调用方判错。 */

export function normalizeAskQuestions(p: Row): AskQuestion[] {
  const list = Array.isArray(p?.questions) && p.questions.length ? p.questions : [p];
  return list.map((qq: Row) => ({
    title: clip(qq?.title ?? qq?.question, 500),
    detail: clip(qq?.detail ?? qq?.description ?? qq?.note, 2000),
    multi: qq?.multi === true || qq?.multi === 1,
    options: (Array.isArray(qq?.options) ? qq.options : []).map((o: string | Row, i: number) => (typeof o === 'string'
      ? { label: stripOptionLetter(clip(o, 200), i), description: '', recommended: false }
      : { label: stripOptionLetter(clip((o as Row)?.label ?? (o as Row)?.title, 200), i), description: clip((o as Row)?.description, 500), recommended: (o as Row)?.recommended === true }))
      .filter((o: AskOption) => o.label).slice(0, ASK_MAX_OPTIONS),
  }));
}
/** 读取落库的 options_json：v26 起为对象数组，历史行为字符串数组。 */

export function parseStoredOptions(json: unknown): AskOption[] {
  let raw: unknown = json;
  if (typeof raw === 'string') { try { raw = JSON.parse(raw || '[]'); } catch { return []; } }
  if (!Array.isArray(raw)) return [];
  return raw.map((o: string | Row, i: number) => (typeof o === 'string' ? { label: stripOptionLetter(String(o).trim(), i), description: '', recommended: false }
    : { label: stripOptionLetter(String((o as Row)?.label ?? '').trim(), i), description: String((o as Row)?.description ?? ''), recommended: (o as Row)?.recommended === true })).filter((o: AskOption) => o.label);
}
/** 组内序号（从 1 起） → 选项字母。 */

export const letterOf = (_q: AskQuestion, index: number) => ASK_LETTERS[index] || String(index + 1);
/** 选项字母或选项文字 → 选项文字；找不到返回空串。 */

export function labelOfToken(q: AskQuestion, token: unknown): string {
  const t = String(token ?? '').trim();
  if (!t) return '';
  const up = t.toUpperCase();
  if (up.length === 1 && ASK_LETTERS.includes(up)) { const hit = q.options[ASK_LETTERS.indexOf(up)]; return hit?.label || ''; }
  return q.options.find((o: AskOption) => o.label === t)?.label || '';
}
/** 回复里的选项串 → 选项文字数组：字母（多选连写 AC）、选项文字、单字选项连写（如「大小」）皆可，分隔符可有可无。 */

export function parseOptionTokens(q: AskQuestion, raw: unknown): string[] {
  const whole = String(raw ?? '').trim();
  if (!whole) return [];
  /* 整串先按完整标签匹配：标签本身可能含空格、顿号、逗号（如「B. 继续攻 30%：授权…」），
     先按分隔符拆会把标签拆碎，选中的答案被判成空（T014-3）。 */
  const exact = labelOfToken(q, whole);
  if (exact) return [exact];
  /* 标签入库前已剥掉自带序号；聊天里仍照原样回「B. 到此 为止」（标签内部还有空格）时，
     去掉一个 A–H 编号前缀再按完整标签认一次，别把它拆碎成缺答。 */
  const cut = SELF_NUMBER_RE.exec(whole);
  if (cut) {
    const rest = whole.slice(cut[0].length).trim();
    const hit = rest ? q.options.find((o: AskOption) => o.label === rest)?.label : '';
    if (hit) return [hit];
  }
  const out: string[] = [], labels = q.options.map((o: AskOption) => o.label).sort((a, b) => b.length - a.length);
  for (const part of whole.split(/[、,，\s]+/).filter(Boolean)) {
    const direct = labelOfToken(q, part);
    if (direct) { out.push(direct); continue; }
    if (/^[A-Ha-h]+$/.test(part) && [...part.toUpperCase()].every((c) => 'ABCDEFGH'.indexOf(c) < q.options.length)) { out.push(...[...part.toUpperCase()].map((c) => q.options['ABCDEFGH'.indexOf(c)].label)); continue; }
    let rest = part; const got: string[] = [];
    while (rest) { const hit = labels.find((l) => l && rest.startsWith(l)); if (!hit) break; got.push(hit); rest = rest.slice(hit.length); }
    if (got.length && !rest) out.push(...got);
  }
  return [...new Set(out)];
}
/** 一组回答里某题的答案文字（落库与回执共用）：选项在前，文字补充在后。 */

export function askAnswerText(selected: string[], text: string): string {
  const sel = selected.filter(Boolean), tx = String(text ?? '').trim();
  return [sel.length ? sel.join('；') : '', tx ? `补充：${tx}` : ''].filter(Boolean).join('｜');
}
/** 答案文字 → { selected, text }（选项文字与「补充：」段分离）。 */

export function splitAskAnswer(answer: string, _multi: boolean): { selected: string[]; text: string } {
  const raw = String(answer ?? ''), [head, ...rest] = raw.split('｜补充：');
  let selected: string[] = [];
  if (head.trim()) { try { const p = JSON.parse(head); if (Array.isArray(p)) selected = p.map(String); } catch { selected = head.split('；').map((x) => x.trim()).filter(Boolean); } }
  return { selected, text: rest.join('｜补充：').trim() };
}

const CN_ORD = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

export const cnOrdinal = (n: number) => (n >= 1 && n <= 10 ? CN_ORD[n - 1] : String(n));
/** Agent 回复正文里原样输出的「下一步」清单：一组一个编号，逐题给选项与建议。 */

export function formatAskList(batchLabel: string, qs: Array<AskQuestion & { seq?: number }>): string {
  const lines = [`需要你决策 · ${batchLabel}（共 ${qs.length} 题）`, `请直接在本对话回复，格式：${batchLabel}：1-A、2-BC、3 你的文字说明`, ''];
  qs.forEach((q, i) => {
    const n = q.seq || i + 1;
    lines.push(`**第${cnOrdinal(n)}、${q.title}**`);
    if (q.detail) lines.push(q.detail);
    if (q.options.length) q.options.forEach((o, j) => {
      const label = stripOptionLetter(o.label, j);
      lines.push(`- ${letterOf(q, j)}. ${label}${o.description ? ` —— ${o.description}` : ''}${o.recommended ? '（建议）' : ''}`);
    });
    else lines.push('（无选项，请直接文字回答）');
    lines.push('');
  });
  return lines.join('\n').trimEnd();
}
/** 一组答案的回执：Agent 入账后在回复正文里原样输出。 */

export function formatAskReceipt(batchLabel: string, answers: Array<{ seq: number; selected: string[]; text: string }>, qs: AskQuestion[] = []): string {
  const part = answers.slice().sort((a, b) => a.seq - b.seq).map((a) => {
    const q = qs[a.seq - 1];
    const letters = q ? a.selected.map((s) => letterOf(q, q.options.findIndex((o: AskOption) => o.label === s))).filter((l: string) => l).join('') : '';
    return `${a.seq}-${letters || a.selected.join('、') || '—'}${a.text ? `（${a.text.slice(0, 60)}）` : ''}`;
  });
  return `已记录 ${batchLabel}：${part.join('、')}`;
}