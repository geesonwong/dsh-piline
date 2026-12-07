# PiLine DSH 插件视觉升级报告（visual-pass，2026-12-07）

施工 Agent：visual-pass。范围：`src/client/index.ts`（CSS + 组件）＋ `lib/` 重出包。
门禁：`node scripts/build.mjs` ✅、`tsc --noEmit` 0 error ✅、53/53 测试全绿 ✅、无 db 改动（db verify 不适用）。

## 1. 负责人格溢出修复（选项 B）

统一负责人格规则（写进 CSS 顶部注释，服务任务行与节点行）：

- 负责人列定宽（宽档 col.pl-c2=14%、中档 96px、窄档 68px），行内不换行不溢出。
- 任务行 = 头像 18px + 姓名（可省略）+ L1 徽标。
- **节点行不放 L1 徽标**（层级由 Agent 树与任务行表达，选项 B），只保留头像 + 完成/确认按钮。

改动：`nodeOwnerOf()` 去掉 L1 徽标（全名保留在 title/aria-label）。

实测（764 档，`pl-m`，ego 现场）：遍历 `.pl-table tbody tr td:nth-child(2)` 共 3 格
（1 任务行 + 2 节点行），`scrollWidth <= clientWidth` 全过、每子元素 `right <= td.right`，**overflowRows = []，零溢出**。

## 2. Token 层（不改观感，只做底座）

`.pl-root` 顶部新增：`--pl-space-1..5`（4/8/12/16/22px）、`--pl-radius-1..3`（6/8/12px）、
`--pl-font-xs..xl`（10.5/11.5/12.5/13/18px）、`--pl-shadow-1/2`、`--pl-line-height:1.5`、`--pl-dur-1/2`（120/200ms）。

替换方式：脚本对三个 CSS 段做机械替换（仅 padding/margin/gap/row-gap、font-size、border-radius、line-height、同值 box-shadow），共替换 **120 行 CSS**；头部、表格、树、抽屉、按钮五处全部覆盖。颜色零新增硬编码，仍全走 `--dsw-alias-*`。

## 3. 浮层迁到宿主 shell.overlay

- `apply()` 注册 `ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name:'shell.overlay', id:'piline.overlay' }, OverlayMount))`（id 自有值，不覆盖宿主条目）；注入失败则 `overlayLive=false`，`OverlaySlot` 回落为面板内原位渲染（降级路径保留）。
- 模块级 `overlayStore`（Map keyed by 面板实例 + listeners）+ `useOverlay()` 订阅驱动 `OverlayMount`，与 `useStoreTick` 同机制；面板不复制数据、仅发布渲染节点。WorkspacePanel 与 GlobalPanel 各持一个稳定 key，支持并发面板浮层共存。
- 迁移范围：任务详情抽屉、新建任务、编辑任务、Agent 编辑（Modal）、确认框全部经 `OverlaySlot` 进 shell.overlay；Toast 保留面板内（position:fixed 不受 overflow 限制）。
- `.pl-overlay-host`：`position:fixed; inset:0; z-index:80; pointer-events:none`（插槽点击穿透，occupant opt-in）；遮罩与面板 `pointer-events:auto`。
- 抽屉改 `position:fixed` 贴视口右缘，面板 `min(392px, 92vw)`；遮罩 fixed 覆盖视口、点击关闭。
- 焦点：共享 `useDialogFocus(panelRef, onClose)`——打开 focus 首个可聚焦元素、Tab 循环陷阱、Esc 关闭、关闭后归还焦点（Modal 与 TaskDetail 共用）。

实测（ego，piline-tmp9）：

| 判据 | 结果 |
|---|---|
| 抽屉在 `.pl-overlay-host` 内、不在 `.pl-root` 内 | ✅ |
| 面板宽 ≈392px（min(392, 92vw)=392） | ✅（393 含边框） |
| 遮罩 fixed inset 0/0/1698/956、28% 暗化、可点击 | ✅（点 80,400 关闭成功） |
| Esc 关闭 | ✅ |
| 打开时 focus 落首个可聚焦元素（关闭按钮） | ✅ |
| 关闭后焦点归还（回到打开前 input） | ✅ |

## 4. 微交互与状态矩阵

- 所有 button/[role=button] 统一 `transition … var(--pl-dur-1)`（实测 computed `0.12s`）；`:active` 非 disabled 轻微 `brightness(.94)`。
- `:focus-visible`：2px outline `color-mix(brand 35%, transparent)`（实测 outline 2px / brand 35%）。
- 表格行 hover 统一 `--dsw-alias-bg-layer-2`（实测 base rgb(250,247,241) → hover rgb(243,239,231)=layer-2）；选中/展开行保持现有。
- 按钮三态：primary（品牌底）、ghost（透明+描边）、新增 `.pl-iconbtn`（方形 28px、6px 圆角）；`.pl-button` 圆角统一 6px（--pl-radius-1）+ dur-1 过渡；抽屉关闭按钮套 `.pl-iconbtn`。行内 `.pl-mini`（22px 小动作钮）保留为既有工具级尺寸，未强行拉到 28px。
- 加载态：首载骨架 3 行灰块（shimmer，respect prefers-reduced-motion），WorkspacePanel 与 GlobalPanel 均接入；实测 reload 后 `.pl-skel-row` 存在、随后被数据替换。
- 错误态：`.pl-error` 保留，重试按钮升级为 primary（WorkspacePanel / GlobalPanel / SlotGuard 三处）。
- 空态统一「一行标题 + 一行说明」：任务列表（原有）、工作流画廊、编辑器兜底、Agent 树、实例列表、共享工作流、共享 Agent 七处。

## 5. 截图与证据

- `design/verify-visual-table-764.png`：764 档任务/节点表（负责人格零溢出）。
- `design/verify-visual-drawer-overlay.png`：抽屉从 shell.overlay 渲染（视口右缘 392px、遮罩覆盖视口）。
- Console：交互全程（开/关抽屉、遮罩点击、Esc）零 error。

## 6. 遗留与风险

1. 行内小动作按钮（`流程/✎/ⓘ`）沿用 `.pl-mini` 22px 工具尺寸，未纳入 28px icon 规格——语义是表格行内紧凑操作，改动会加大行高；如需统一可后续单独一轮。
2. token 替换为机械等值替换；14/18/26px 等非 token 档间距保留原值（未强行 snap，观感零变化优先）。
3. `shell.overlay` 注入按 try/catch 防御；若宿主未提供该插槽，浮层回落面板内渲染（fixed 定位观感一致，但层级受面板 z-index 限制）。
4. 骨架态仅在模块首载窗口可见（store 有缓存后不再出现）；验证以 reload 实测为准。
5. 改动未 commit（等 Lead 决定入库方式）；`lib/` 已重新出包，需 Lead 执行 set_plugin 后宿主生效（本轮实测宿主已加载到新包）。
