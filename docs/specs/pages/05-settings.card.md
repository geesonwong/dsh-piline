# 设置（页面卡）

- 页面标识：`settings`
- 路由：工作区面板 `tab=settings`；全局面板 `tab=settings`
- 入口文件：`src/client/features/settings/WorkspaceSettingsPage.tsx`（工作区）；全局面板内联于 `src/client/features/shells/GlobalPanel.tsx`
- 最后更新：2026-12-22

## 定位

为工作区负责人与运维解决「这个工作区／这个实例的基本信息与少量配置在哪」。

## 准入与出入

- 谁能进：DSH 宿主内可见。
- 从哪来：面板页签。
- 离开去：无主要出口。
- 不包含：「项目提示词」分区、Agent 与环节编辑里的「模型」——界面入口已关闭，恢复须经 Geeson 拍板。（`AGENTS.md` §3）

## 长期不变量

- 已关闭的界面入口不得擅自恢复；相关实现、字典键、数据字段与 Host 接口全部保留。（`AGENTS.md` §3）
- 模型属于会话，不在 Agent 或节点上配置。（`AGENTS.md` §5-R15）
- 全局面板设置页有「本机地址映射」一项（T024 M5 起）：**下拉选择**——不替换／局域网 · 地址／Tailscale · 地址／手动填写…；候选由只读全局 action `host.addresses` 提供（网卡取局域网私网 IPv4，Tailscale 先按网卡特征、识别不到再调 `tailscale ip -4`）；选中即生效，无保存按钮；旧手填值不在候选里时显示为「手动填写」并保留原值。选中后，插件内打开主机为 `127.0.0.1` 或 `localhost` 的网址时换成该主机，端口与路径不变；不替换则按原地址打开；只换打开时的地址，不改链接文字与 `href`。（T020 定稿；T024 改下拉，2026-12-22 Geeson 确认 T024-4）
- 探不到本机地址时下拉只有「不替换」并显示说明行；探测失败时下拉禁用并显示原因行，不静默。（T024）
- 「本机地址映射」描述「我坐在哪台电脑前」，存浏览器本机（`localStorage` 键 `piline.localHostMapping`），不按工作区分，不进数据库、不新增接口。（T020）

## 跨页关系

- 显示的全局库与工作区库版本须与 `db/README.md` 一致。（`tests/integration/architecture-doc.test.mjs`）

## 相关代码与测试

- `tests/integration/workspace-prompt.test.mjs`（项目提示词读写接口）
- 门禁：`npm run gate`
- 待证：本页当前有哪些分区与字段，读代码未能确认；下次改本页时补齐并核对。
