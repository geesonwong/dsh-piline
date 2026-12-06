# PiLine

PiLine adds a task/workflow panel to the DeepSeek Harness. It binds to the first workspace the Host exposes and keeps its data inside that workspace:

- workspace database: `<workspace>/.dsh/dsh-piline/piline.db`
- profile settings: `<DSH_PROFILE_DIR>/dsh-piline/global.db`

## What it does

- Tasks grouped by workflow → task → execution node.
- Focus filters execution nodes to the ones that need attention; expand/collapse are separate batch actions.
- Workflow snapshots can be exported as a self-contained JSON file and imported as a draft.
- Agent cards show the abstract L1/L2 roles; human gates stay human.

## Limits

- The panel uses the first workspace currently registered in this DSH profile. Multi-workspace switching stays with DSH itself.
- The visual layer uses DSH theme tokens and is intentionally restrained; a dedicated visual spec can replace it later without changing the data contracts.
- First run seeds one small demo workflow/task so the panel is not empty. Remove it from the workspace DB when real work begins.
