const ASK_MAX_OPTIONS = 8;
const ASK_LETTERS = "ABCDEFGH";
const clip = (v, n) => String(v ?? "").trim().slice(0, n);
const SELF_NUMBER_RE = /^([A-Ha-h])\s*[.．、)）:：]\s*/;
function stripOptionLetter(label, index) {
  const m = SELF_NUMBER_RE.exec(label);
  if (!m || m[1].toUpperCase() !== ASK_LETTERS[index]) return label;
  return label.slice(m[0].length).trim() || label;
}
function normalizeAskQuestions(p) {
  const list = Array.isArray(p?.questions) && p.questions.length ? p.questions : [p];
  return list.map((qq) => ({
    title: clip(qq?.title ?? qq?.question, 500),
    detail: clip(qq?.detail ?? qq?.description ?? qq?.note, 2e3),
    multi: qq?.multi === true || qq?.multi === 1,
    options: (Array.isArray(qq?.options) ? qq.options : []).map((o, i) => typeof o === "string" ? { label: stripOptionLetter(clip(o, 200), i), description: "", recommended: false } : { label: stripOptionLetter(clip(o?.label ?? o?.title, 200), i), description: clip(o?.description, 500), recommended: o?.recommended === true }).filter((o) => o.label).slice(0, ASK_MAX_OPTIONS)
  }));
}
function parseStoredOptions(json) {
  let raw = json;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw || "[]");
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw.map((o, i) => typeof o === "string" ? { label: stripOptionLetter(String(o).trim(), i), description: "", recommended: false } : { label: stripOptionLetter(String(o?.label ?? "").trim(), i), description: String(o?.description ?? ""), recommended: o?.recommended === true }).filter((o) => o.label);
}
const letterOf = (_q, index) => ASK_LETTERS[index] || String(index + 1);
function labelOfToken(q, token) {
  const t = String(token ?? "").trim();
  if (!t) return "";
  const up = t.toUpperCase();
  if (up.length === 1 && ASK_LETTERS.includes(up)) {
    const hit = q.options[ASK_LETTERS.indexOf(up)];
    return hit?.label || "";
  }
  return q.options.find((o) => o.label === t)?.label || "";
}
function parseOptionTokens(q, raw) {
  const whole = String(raw ?? "").trim();
  if (!whole) return [];
  const exact = labelOfToken(q, whole);
  if (exact) return [exact];
  const cut = SELF_NUMBER_RE.exec(whole);
  if (cut) {
    const rest = whole.slice(cut[0].length).trim();
    const hit = rest ? q.options.find((o) => o.label === rest)?.label : "";
    if (hit) return [hit];
  }
  const out = [], labels = q.options.map((o) => o.label).sort((a, b) => b.length - a.length);
  for (const part of whole.split(/[、,，\s]+/).filter(Boolean)) {
    const direct = labelOfToken(q, part);
    if (direct) {
      out.push(direct);
      continue;
    }
    if (/^[A-Ha-h]+$/.test(part) && [...part.toUpperCase()].every((c) => "ABCDEFGH".indexOf(c) < q.options.length)) {
      out.push(...[...part.toUpperCase()].map((c) => q.options["ABCDEFGH".indexOf(c)].label));
      continue;
    }
    let rest = part;
    const got = [];
    while (rest) {
      const hit = labels.find((l) => l && rest.startsWith(l));
      if (!hit) break;
      got.push(hit);
      rest = rest.slice(hit.length);
    }
    if (got.length && !rest) out.push(...got);
  }
  return [...new Set(out)];
}
function askAnswerText(selected, text) {
  const sel = selected.filter(Boolean), tx = String(text ?? "").trim();
  return [sel.length ? sel.join("；") : "", tx ? `补充：${tx}` : ""].filter(Boolean).join("｜");
}
function splitAskAnswer(answer, _multi) {
  const raw = String(answer ?? ""), [head, ...rest] = raw.split("｜补充：");
  let selected = [];
  if (head.trim()) {
    try {
      const p = JSON.parse(head);
      if (Array.isArray(p)) selected = p.map(String);
    } catch {
      selected = head.split("；").map((x) => x.trim()).filter(Boolean);
    }
  }
  return { selected, text: rest.join("｜补充：").trim() };
}
const CN_ORD = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
const cnOrdinal = (n) => n >= 1 && n <= 10 ? CN_ORD[n - 1] : String(n);
function formatAskList(batchLabel, qs) {
  const lines = [`需要你决策 · ${batchLabel}（共 ${qs.length} 题）`, `请直接在本对话回复，格式：${batchLabel}：1-A、2-BC、3 你的文字说明`, ""];
  qs.forEach((q, i) => {
    const n = q.seq || i + 1;
    lines.push(`**第${cnOrdinal(n)}、${q.title}**`);
    if (q.detail) lines.push(q.detail);
    if (q.options.length) q.options.forEach((o, j) => {
      const label = stripOptionLetter(o.label, j);
      lines.push(`- ${letterOf(q, j)}. ${label}${o.description ? ` —— ${o.description}` : ""}${o.recommended ? "（建议）" : ""}`);
    });
    else lines.push("（无选项，请直接文字回答）");
    lines.push("");
  });
  return lines.join("\n").trimEnd();
}
function formatAskReceipt(batchLabel, answers, qs = []) {
  const part = answers.slice().sort((a, b) => a.seq - b.seq).map((a) => {
    const q = qs[a.seq - 1];
    const letters = q ? a.selected.map((s) => letterOf(q, q.options.findIndex((o) => o.label === s))).filter((l) => l).join("") : "";
    return `${a.seq}-${letters || a.selected.join("、") || "—"}${a.text ? `（${a.text.slice(0, 60)}）` : ""}`;
  });
  return `已记录 ${batchLabel}：${part.join("、")}`;
}
export {
  ASK_LETTERS,
  ASK_MAX_OPTIONS,
  askAnswerText,
  cnOrdinal,
  formatAskList,
  formatAskReceipt,
  labelOfToken,
  letterOf,
  normalizeAskQuestions,
  parseOptionTokens,
  parseStoredOptions,
  splitAskAnswer,
  stripOptionLetter
};
