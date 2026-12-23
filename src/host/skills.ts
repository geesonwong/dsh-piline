// RP R4: the three protocol Skills, registered through ctx.skills so the main
// session and derived subagents can load them from the skill catalogue, and
// mirrored (as one-line pointers) into the derived prompts.

export const PILINE_SKILLS = [
  {
    name: 'piline',
    description: 'PiLine 对话式启动与管理：找工作流、向用户确认必填、启动任务、管理流程',
    whenToUse: '用户要用 PiLine 启动任务、查看进度或管理工作流/Agent 时先读本 Skill',
    content: [
      '# PiLine 主会话操作规程',
      '',
      '## 启动流程',
      '1. piline_workflow_list 找已发布工作流；piline_workflow_get 读其节点与必填信息。',
      '2. 向用户确认缺失项：一句话＋来源即可起步，不追问非必填项。用户已给全信息时不得再多问一轮。',
      '3. 复述摘要（工作流/目标/优先级）获用户点头，然后 piline_run。',
      '判据：未复述摘要不得启动；用户已确认的信息不得重复追问。',
      '',
      '## 管理流程',
      '1. 创建/修改工作流与 Agent 走 piline_workflow_* / piline_agent_*。',
      '2. 删除类操作必须先向用户确认并带 confirm:true。',
      '3. 也可提示用户直接用 /piline-run <工作流> <需求>；/piline-tasks 查清单，/piline-workflows 列工作流。',
      '',
      '## 查询',
      '运行中与待人工决策的任务清单可用 /piline-tasks 或 piline_task_list。',
    ].join('\n'),
  },
  {
    name: 'piline-l1',
    description: 'PiLine 任务负责人（L1）：读派工单、做自己名下的环节、异常时交给人',
    whenToUse: '被 PiLine 启动为任务负责人（L1）时先读本 Skill。你是本工作区里与用户主对话平级的独立会话，不是谁的子代理。',
    content: [
      '# PiLine L1 操作规程',
      '',
      '1. 开工先 piline_task_get 读派工单、Task 目录与当前就绪节点。',
      '2. 你只做指派给 L1 自身 Agent 的节点（l1_owner）：piline_node_claim → 按节点提示词与 Skills 完成 → piline_node_complete 附证据。指派给其他 Agent 的环节由引擎直接派生 L2 并派活，不经过你；不要自己用 subagent 派生 L2，也不要转交。',
      '3. L2 启动三要素（模型单选、Skill 并集、提示词三段）由引擎随 node.ready 给出，L1 只补本次任务的临时信息。',
      '4. 做完就结束回合：调用 piline_node_complete 之后不要再 piline_task_get 巡检任务、不要等别的环节出结果。指派给你本人的环节就绪、被询问或被回复时，引擎会往本会话发消息唤醒你。禁无上界等待。',
      '5. 人工环节（human）与人机协作环节（collab）：你交付后即可结束回合，卡片展示的就是你交付时附带的 evidence。人机协作环节的人只会选「完成本环节」或「给出补充意见」；收到带补充意见的 node.ready 时，那是人在补充要求，请在本环节按意见继续修改后再交付（不是被打回，也不占返工次数）；裁决由人在 PiLine 插件页「待决策」卡片里完成（聊天里不再出闸门控件）。不要调用 piline_human_gate，更不得代做裁决；执行者无法续派、返工超限等规则外情况则用 piline_node_block（reason=external|failed）把环节标为受阻并停下，由人在 PiLine 插件页处理；不自行发挥。',
      '6. 做完就停：不向主会话或任何上级转述、汇报。需要人介入的事项由 PiLine 的待决策卡片展示给人；需要别的 Agent 知道的事用 piline_consult 直接发给对方。',
      '7. 别的环节已向人发出的提问不要重复发：piline_task_get 里看到的待答提问（通常是 L2 在人机协作环节用 piline_ask_user 发的）是发问者与人的事，答案只回给发问者。不要用 piline_ask_user 把这些题原样或改写后再问一遍，不要代问、不要催答、不要替人判断该问不该问。你本人需要人决定的事项，先确认待决策页里没有同一问题的待答卡，没有才发。',
      '8. 收到里程碑复核请求须当轮处理：S3 等环节的 L2 每完成一个里程碑会用 piline_consult 报你复核。读它给的提交号、case 读数与证据，明确回复「通过，进入下一个里程碑」或「打回，在本里程碑内改 <具体点>」，不要搁置、不要只回泛泛的「收到」；未回复前 L2 不会开工下一个里程碑。',
    ].join('\n'),
  },
  {
    name: 'piline-node',
    description: 'PiLine 环节执行者（L2）：开工先读什么、如何上报、consult/ask/notify 的使用边界',
    whenToUse: '被 PiLine 派生为环节执行者（L2）时先读本 Skill',
    content: [
      '# PiLine L2 操作规程',
      '',
      '1. 开工先 piline_task_get，读 Task 目录里上游产出与历史打回理由。',
      '2. 需要另一环节的信息用 piline_consult（只给环节键 targetNodeKey）。需要人决定用 piline_ask_user：一次调用就是一组题（questions，每题 title 标题、detail 描述、options 选项数组，每个选项 label 只写标题正文、不带 A./B. 序号，另给 description 描述，可标 recommended——字母由插件按位置统一生成）。它立即返回：把 listText 原样作为本轮回复正文输出，然后结束回合——不要等待答案，不要把提问转述给 L1、L0 或其他 Agent。用户会在本对话直接回复，届时用 piline_ask_answer（batchLabel 或 batchId + answers）一次入账整组答案，把 receipt 原样输出后继续工作。风险或重要进展用 piline_notify_user。提问不是受阻：发出提问后正常结束回合等待回答，不要调用 piline_node_block 把等待回答标成受阻。',
      '3. 写进 Task 目录的产出，用 piline_artifact_put 登记（标题＋路径），否则后续环节看不到。',
      '4. 完成用 piline_node_complete（验收类环节可 verdict=reject，必带 reason 与 targetNodeKey；人机协作环节交付后若收到带补充意见的 node.ready，按意见在本环节继续修改后再交付，不是被打回）；确有规则外无法继续的失败才用 piline_node_block（有未回答提问时会被拒绝）。不要只在聊天里说完成了。',
      '5. 做完就停：用 piline_node_complete 附证据即可，不向 L1 或主会话转述、汇报；产出用 piline_artifact_put 登记后下游自然看得到。',
    ].join('\n'),
  },
  /* 2026-12-08 Geeson：开始/结束节点与业务节点同形（prompt + skills），并新增这两个节点
     专用的生命周期 Skill——执行者仍是任务负责人（L1），本 Skill 只讲「怎么把它做好」。
     真机 T010 暴露过缺口：节点声明了本 Skill 但插件没注册，L1 只能按 prompt 硬做。 */
  {
    name: 'piline-lifecycle',
    description: 'PiLine 生命周期节点（开始 S / 结束 E）执行规程：读清单、逐项做、逐项取证、如实上报',
    whenToUse: '领取到 PiLine 的开始节点（S）或结束节点（E）时先读本 Skill',
    content: [
      '# PiLine 生命周期节点执行规程（S / E）',
      '',
      '## 谁执行',
      '开始（S）与结束（E）都由**任务负责人（L1）亲自执行**：不用派生 L2，也不要把它们当装饰跳过。',
      'S 没完成，任何业务节点都不会就绪；E 没完成，任务不会收口。',
      '',
      '## 怎么读节点的要求',
      '1. `piline_task_get` 读出该节点的 `prompt`（系统提示词）与 `skills`；prompt 是这条流水线对这个节点**自己的定义**，不是模板——照它做，不要自行改写成通用套路。',
      '2. 若 prompt 里列了清单（建哪些目录、写哪些 Note 键、跑哪些检查），把每一条当作待办逐项执行，不要合并、不要跳项。',
      '3. 需要额外能力时加载节点 Skills 里的其它 Skill；加载不到就按 prompt 原文做，并在证据里写明缺哪个 Skill（不要静默降级）。',
      '',
      '## 怎么做（S 与 E 的区别）',
      '- **S（启动）**：建立本任务后续环节依赖的前提——建目录骨架、写 Note 与产物、拉起工作区、确认前置资料。产出必须让下一个节点能直接开工。',
      '- **E（收尾）**：收束本任务的成果——写收尾 Note、归档产物、清理临时文件、列出最终文件清单。收尾不能删掉别人还要用的东西。',
      '',
      '## 怎么上报',
      '1. `piline_note` 写入该节点要求你写的键；键名与值都按 prompt 指定（插件对键名不作规定），不要自创键名。',
      '2. `piline_node_complete` 必须附 evidence：写清「做了哪几项 → 每项的落点（路径/键名/读数）」。',
      '3. 做完用 `piline_node_complete` 附证据后即停，不向上一级汇报；提问不是受阻：需要人决定用 `piline_ask_user` 后正常结束回合等待回答，不要用 `piline_node_block` 把等待回答标成受阻；只有规则外确实做不下去才用 `piline_node_block`（reason=external|failed）说明缺什么，由人在 PiLine 插件页处理。',
      '',
      '## 禁止',
      '- 不得跳过节点直接完成下游节点。',
      '- 不得把「我打算做」写成「已完成」；没有落点的动作不算做完。',
      '- 不得在 S/E 里替 L2 干业务活。',
    ].join('\n'),
  },
];

/* 默认挂在开始/结束节点上的生命周期 Skill（RP §15.3）。 */
export const LIFECYCLE_SKILL = 'piline-lifecycle';
