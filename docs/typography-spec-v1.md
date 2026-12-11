# PiLine 插件排版规格 v1

- 日期：2026-12-07
- 状态：**confirmed 方向，待实现后实机复核**
- 范围：PiLine 全部页面与浮层（任务 / Agent / 工作流 / 设置 / 共享 / 编辑器）
- 目标：一次性解决“同类控件字号不一致、按钮偏大、页面之间不统一”的问题。

---

## 0. 根因（先讲清楚，不是单点 bug）

当前 `src/client/index.ts` 的样式是多轮追加形成的：

- **198 条 `font-size` 声明**；
- 其中 **15 种硬编码 px**：8 / 8.5 / 9 / 9.5 / 10 / 10.5 / 11 / 11.5 / 12 / 13 / 14 / 15 / 16 / 17 / 24；
- 另有 5 个字号 token（xs/sm/md/lg/xl），且 token 本身与硬编码值大量重叠；
- **页面级特例**：Agent 页把按钮压到 11px，工作流页没有同等覆盖，于是同样的“新建/编辑/保存”在两个页面字号不同；
- **同类控件不同类**：`.pl-button` 11.5px，`.pl-mini` 10.5px，主题/实时 10.5px，页签 12–13px，区块标题 15px，品牌 18px；
- **承载层不同**：原来全屏编辑器在 `.pl-root` 之外（`shell.overlay`），`.pl-root button{font:inherit}` 管不到它，只能靠 `.pl-wf-fs` 自己的 12.5px 和零散覆盖，进一步放大差异；
- 大量 `font-size:11px`、`10px`、`10.5px` 与 token 混用，浏览器/宿主 `font:inherit` 的默认值又会从不同父级带入。

- **两条失效声明（2026-12-07 复核追加）**：
  - `--pl-line-height:var(--pl-line-height)` 是自引用，自定义属性解析为 guaranteed-invalid；因此 `.pl-root{font:var(--pl-font-lg)/var(--pl-line-height) …}` 整条 `font` 简写失效，**根字号从未生效**，实际由宿主继承值决定 → 这是“同一按钮在不同页面大小不同”的直接放大器。
  - `.pl-agent p{line-height:var(--pl-line-height)5}` 末尾多一个 `5`，整条声明无效。

结论：不是某一个按钮写错，而是**根字号未生效 + 缺少唯一的控制字号与标题层级 + 页面级覆盖 + 浮层继承断点**。本轮必须建立单一层级并修正上述两条失效声明，而不是再补一条 `font-size`。

---

## 1. 唯一字号层级（禁止再自造 px）

在 `--pl-*` token 层定义：

| Token | 值 | 用途 |
|---|---|---|
| `--pl-font-micro` | 9.5px | 徽标、极短元信息、画布内 micro 标签 |
| `--pl-font-xs` | 10.5px | 元信息、顶部实时/主题/语言、辅助说明、mini 按钮 |
| `--pl-font-sm` | 11.5px | **所有控制类**：button/input/select/textarea/tab、正文、列表主信息 |
| `--pl-font-md` | 12.5px | 卡片标题、强调正文、表单标签 |
| `--pl-font-lg` | 14px | 区块标题、页面内二级标题 |
| `--pl-font-xl` | 17px | 页面标题 |
| `--pl-font-2xl` | 20px | 品牌/空态大标题（仅限极少数） |

- `--pl-root` 基础字号改为 `--pl-font-sm`（12px 级别），不再用 `--pl-font-lg` 当正文。
- 行高统一 `1.45–1.5`，按钮/标签用 `1.2–1.3`。
- **禁止**在组件选择器里出现 `font-size:<数字>px`；只允许在 token 定义块出现数字。
- **禁止**页面级按钮字号覆盖（如 `.pl-agent-page .pl-button{font-size:11px}`、`.pl-wf... .pl-button`）；需要层级时改 token 或改用 `.pl-mini`。
- 浮层/全屏/抽屉必须和面板共用同一套控制字号：`.pl-overlay-host` 子树同样应用 `button/input/select/textarea{font:inherit}` 与上述 token。

---

## 2. 控件映射

| 控件 | 字号 | 高度 |
|---|---|---|
| 主/次按钮 `.pl-button` | `--pl-font-sm` 11.5 | 28px |
| 小按钮 `.pl-mini` | `--pl-font-xs` 10.5 | 22px |
| 顶部实时/主题/语言 | `--pl-font-xs` 10.5 | 26px |
| 页签 tab | `--pl-font-sm` 11.5–12 | 28px |
| 输入/选择/文本域 | `--pl-font-sm` 11.5 | 28px（textarea 自适应） |
| 卡片标题 | `--pl-font-md` 12.5–13 | — |
| 页面标题 | `--pl-font-xl` 17 | — |
| 区块标题 | `--pl-font-lg` 14 | — |
| 元信息/徽标 | `--pl-font-xs`/`micro` | — |

- 同一屏里“新建 / 导入 / 编辑 / 保存”必须同一字号。
- 顶部工具按钮不得因为页面不同而变大；Agent 页现有 11px 特例删除，统一 11.5。
- 工作流编辑器顶部“保存草稿/发布”与 Agent 顶部“保存/删除”同字号、同高。
- 420px 只允许换行/收进 `⋯`，不允许缩小成 9px 来硬塞。

---

## 3. 标题与正文

- 页面标题：17px，最多一行；不再用 18/24 混用。
- 区块标题：14px；卡片标题：13px；正文/控件：11.5px；元信息：10.5px；徽标：9.5px。
- Agent 卡片、工作流卡片、任务行、设置卡片的标题/正文/元信息使用同一映射。
- 旧组件若已有 15px 标题，改为 14 或 17；不得保留 15px 作为“页面标题”。
- 中文/英文切换后不改变字号层级；英文长词靠换行/省略，不降字号。

---

## 4. 实施纪律

1. 先在 `--pl-*` token 块加新 token，并删除/收回旧 token 的模糊用途；保留旧 token 名做别名以免大面积破坏，但值只允许来自上表。
2. 把 198 条 font-size 中所有硬编码数字替换成 token；页面级覆盖删除。
3. 增加统一控制继承：
   ```css
   .pl-root button,.pl-root input,.pl-root select,.pl-root textarea,
   .pl-overlay-host button,.pl-overlay-host input,.pl-overlay-host select,.pl-overlay-host textarea {
     font: inherit;
     font-size: var(--pl-font-sm);
   }
   ```
   特殊控件再用 `.pl-mini`/utility 类覆盖 token，而不是写 px。
4. 编辑器不再全屏后，仍要保留 overlay 的字体规则，避免未来浮层回归。
5. 新增守卫测试：扫描 `src/client/index.ts` 的样式字符串，**token 定义块之外不允许 `font-size:<number>px`**；发现即失败。测试与 B3 的 i18n 测试分开。
6. 实机抽查：SW/WW、SA/WA、任务页、设置页、工作流编辑器、Agent 编辑器、420px；每个页面记录：
   - `getComputedStyle(button).fontSize`
   - 页面标题/卡片标题/元信息字号
   - 是否出现 11/11.5/12/13 混杂
   - 是否有 9px 硬塞
7. `scrollWidth === clientWidth`：420px 各页无横向溢出；英文模式同样。

---

## 5. 验收判据

1. 同类按钮（新建/导入/编辑/保存/删除/发布）在所有页面 computed font-size 一致。
2. 顶部实时/主题/语言与按钮的字号关系固定：utility 10.5、control 11.5；不再出现 13px 的“新建工作流”。
3. 页面标题 17、区块标题 14、卡片标题 12.5–13、正文 11.5、元信息 10.5、徽标 9.5。
4. `font-size:<number>px` 只存在于 token 定义块；守卫测试通过。
5. 工作流编辑器/Agent 编辑器/抽屉/全屏浮层与面板同字号。
6. 420px 和中英双语下无横向滚动、无纵向挤压。
7. 改动不改变信息层级和交互，只收敛字号与控件尺寸。

---

## 6. 非目标

- 不改变 DSH 宿主字体/主题。
- 不做用户可配置字号。
- 不重做所有间距/颜色；本轮只做字号层级与控件尺寸，间距按现有 token 保留。
- 不为了“看起来小”而把正文降到 9px；可读性优先。
