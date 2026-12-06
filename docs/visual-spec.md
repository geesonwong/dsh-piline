# PiLine visual spec v0.1

> Scope: the first installable DSH panel. This is a restrained, DSH-native baseline, not a brand campaign. A later visual direction can replace tokens without changing the interaction model.

## Principles

1. **The work is the surface.** No decorative gradients, no marketing illustration, no oversized hero. The task table and workflow are the content.
2. **Three levels are visible at a glance.** Workflow, task, and execution node use distinct surface tint and indentation, not only text weight.
3. **Density with air.** Rows are compact; page gutters and section gaps carry the calm.
4. **One accent.** Brand primary marks selection, focus, running state, and the primary action. Success/warn/error are semantic only.
5. **Dark mode is a first-class theme.** Every color comes from a DSH alias token; no hardcoded white/black surfaces.

## Tokens

Use DSH aliases, with no custom palette:

| Role | Token |
|---|---|
| page background | `--dsw-alias-bg-base` |
| card / task surface | `--dsw-alias-bg-layer-1` |
| workflow / node surface | `--dsw-alias-bg-layer-2` |
| primary border | `--dsw-alias-border-l1` |
| strong border | `--dsw-alias-border-l2` |
| primary text | `--dsw-alias-label-primary` |
| secondary text | `--dsw-alias-label-secondary` |
| accent / selection | `--dsw-alias-brand-primary` |
| success | `--dsw-alias-state-success-primary` |
| warning / blocked | `--dsw-alias-state-warn-primary` |
| error | `--dsw-alias-state-error-primary` |

## Type

- UI: system stack (`-apple-system`, `Segoe UI`, `PingFang SC`), 13px base, 1.5 line height.
- IDs, seeds, timestamps: `ui-monospace` 9.5–10.5px.
- Page title 18px/750; section title 13px/650; body 12.5px/400.
- No letter-spacing on Chinese body; tiny caps only on English meta labels.

## Space and shape

- 4px grid; 8/10/12/16/22/26 gaps.
- Cards: 12px radius, 1px border, 2px shadow maximum.
- Controls: 8px radius, 28px height; mini actions 22px.
- Table header 34px; workflow 34px; task 48px; node 38px.
- Workflow indent 0; task 24px; node 52px.

## Hierarchy

| Level | Surface | Indent | Marker |
|---|---|---|---|
| Workflow | accent 5% over layer 2 | 0 | 3px accent left rule + chevron |
| Task | layer 1 | 24px | 3px accent 30% left rule + ID badge |
| Node | layer 2 | 52px | 3px accent 16% left rule + round index |

## Status

- running: accent, rotating ring only when the row is active.
- blocked: warning, amber surface tint.
- done: success, check ring.
- terminated: neutral, no motion.
- Respect `prefers-reduced-motion` in a later pass; the current ring is the only animation.

## Interaction

- Workflow and task rows toggle expansion; the title opens detail.
- “全部展开 / 全部折叠” are batch actions; they do not replace a separate focus filter.
- “聚焦 / Focus” is an independent node filter; default on.
- No version badges on tasks; workflow versions remain metadata on the workflow page.
- Friendly time + absolute title on hover, using the existing P-07 `relativeTime` / `formatTimestamp` / `formatAbsolute` rules.
