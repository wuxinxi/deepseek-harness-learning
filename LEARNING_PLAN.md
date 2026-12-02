# DeepSeek Harness 1 个月速通学习计划

> **学习目标**：在 4 周内从零入门 Agent 工程，结合 **DeepSeek Harness (`dsh`)** 官方源码精读与动手实践，掌握现代 Agent Harness 的核心架构与实现原理，为后续 **AI Agent 应用开发 / 全栈 + AI** 打下扎实基础。
>
> **参考官方文档**：[DeepSeek Harness 开发者文档](https://deepseek-harness.github.io/deepseek-harness/develop/basic/) | 仓库内中文架构文档 [`deepseek-harness/docs/architecture.zh.md`](./deepseek-harness/docs/architecture.zh.md)

---

## 目录结构约定

- [`deepseek-harness/`](./deepseek-harness/)：官方源码仓库（**保持干净只读**，仅用于阅读、运行与调试）
- [`notes/`](./notes/)：按周整理的源码精读笔记与 Mermaid 架构/流程图解
- [`playground/mini-harness/`](./playground/mini-harness/)：**路线 A** — 从零手写一个最小化 TypeScript Agent Harness（逐周迭代，注释详尽，吃透底层原理）
- [`playground/dsh-plugins/`](./playground/dsh-plugins/)：**路线 B** — 基于 `deepseek-harness` 插件体系编写自定义工具/钩子插件（贴近真实工程）

---

## 全局学习地图

```mermaid
flowchart LR
  W0["Week 0：前置预习（不计入1个月）<br/>LLM 概念 + TS/pnpm + 3大架构模式"]
  W1["第 1 周：入门筑基<br/>LLM API + Cordis 插件思想 + 全局鸟瞰"]
  W2["第 2 周：核心主干<br/>Session 日志 + Prompt 组装 + Agent Loop"]
  W3["第 3 周：工具与控制<br/>Tool Pipeline + 权限/沙箱 + 上下文压缩"]
  W4["第 4 周：进阶与全栈实战<br/>Subagent / MCP / Web BFF + 官方插件开发"]

  W0 --> W1 --> W2 --> W3 --> W4
```

---

## Week 0：前置预习（Pre-Study，不计入 1 个月计划）

**阶段目标**：在正式读 `deepseek-harness` 源码前，把 LLM API 协议、TS/pnpm 高频特性、以及 3 个核心架构模式全部吃透，做到零阻力进入第 1 周。

- **图文笔记**（[`notes/week0-prestudy/`](./notes/week0-prestudy/)）：
  - [ ] [`01-llm-and-agent-basics.md`](./notes/week0-prestudy/01-llm-and-agent-basics.md)：无状态对话、4 种角色、Token/上下文窗口、SSE 流式、Tool Calling 真相、Agent vs Harness
  - [ ] [`02-ts-and-pnpm-for-dsh.md`](./notes/week0-prestudy/02-ts-and-pnpm-for-dsh.md)：`npm` → `pnpm` Monorepo、判别联合类型、`declare module` 接口合并、`AsyncGenerator`、`AbortSignal`、基础泛型
  - [ ] [`03-architecture-patterns.md`](./notes/week0-prestudy/03-architecture-patterns.md)：IoC 与 Seam 三角色、Waterfall 瀑布流中间件、Append-only 日志与投影
- **极简可运行实验**（[`playground/prestudy/`](./playground/prestudy/)，本机 Node 24 零依赖直接 `node xxx.ts` 运行）：
  - [ ] `01-async-stream-and-abort.ts`：流式吐字 + 中途取消
  - [ ] `02-waterfall-pipeline.ts`：20 行瀑布流中间件（安全拦截 + 耗时 + 脱敏）
  - [ ] `03-event-log-projection.ts`：Append-only 日志 + `deriveMessages()` 压缩投影
  - [ ] `04-first-deepseek-call.ts`：原生 `fetch` 发起第一次 DeepSeek API / 本地模型流式对话

---

## 第 1 周：LLM API 实战入门 + Cordis 架构鸟瞰

**本周目标**：补齐手写调用大模型 API（Streaming + Tool Calling）的基础；在本地跑通 `deepseek-harness`；理解其最底层的“一切皆插件”设计（Cordis）。

### 1.1 源码与文档精读
- [ ] 阅读 [`deepseek-harness/README.zh.md`](./deepseek-harness/README.zh.md) 与 [`deepseek-harness/docs/development.zh.md`](./deepseek-harness/docs/development.zh.md)，完成本地构建并启动 `dsh web`
- [ ] 阅读 [`deepseek-harness/docs/cordis-primer.zh.md`](./deepseek-harness/docs/cordis-primer.zh.md)：理解 `Context`、`Service`、事件（`waterfall` / `serial` / `parallel`）与可逆副作用
- [ ] 阅读 [`deepseek-harness/docs/architecture.zh.md`](./deepseek-harness/docs/architecture.zh.md) 前半部分：理解 `Profile`、组合包（Bundle）、`--dump-config` 与核心包地图
- [ ] 浏览 [`deepseek-harness/packages/README.zh.md`](./deepseek-harness/packages/README.zh.md)，建立 50+ 包的分层心智模型

### 1.2 笔记产出（`notes/week1/`）
- [ ] `01-llm-api-basics.md`：Chat Completions、SSE 流式响应、Tool Calling 协议与消息角色图解
- [ ] `02-cordis-and-architecture.md`：Cordis 插件树、Service Seam（Definition / Provider / Consumer）图解

### 1.3 动手实战
- [ ] **【路线 A】`mini-harness` v0.1**：用 TypeScript + DeepSeek API（或本地兼容 OpenAI 接口的模型）手写第一个**流式对话 + 单次工具调用**脚本（例如查天气/读本地文件）
- [ ] **【环境体验】** 运行 `pnpm dsh --profile web --dump-config`，观察完整插件配置树

---

## 第 2 周：Core 核心主干精读（Session / Prompt / Agent Loop / LLM）

**本周目标**：彻底搞懂 Agent 最核心的“大脑循环”——一条用户消息如何进入系统、如何组装提示词、如何调用模型流式输出、如何记录到不可变会话日志。

### 2.1 源码与文档精读
- [ ] **会话日志（Session）**：阅读 `deepseek-harness/packages/core/session/` 与 `docs/subsystems/session.zh.md`
  - 重点理解：“**模型可见即已记录**”、Append-only `SessionEvent`、`deriveMessages()` 如何从事件日志投影出模型历史
- [ ] **提示词组装（System Prompt）**：阅读 `deepseek-harness/packages/core/system-prompt/`
  - 重点理解：动态 Section 注册、工具 Schema 注入、`system-prompt/assemble` 瀑布流
- [ ] **LLM 抽象层**：阅读 `deepseek-harness/packages/llm/`
  - 重点理解：统一的消息与 `StreamChunk` 词汇表、Provider Adapter Seam
- [ ] **Agent Loop（核心驱动）**：精读 [`deepseek-harness/docs/agent-lifecycle.zh.md`](./deepseek-harness/docs/agent-lifecycle.zh.md) 与 `deepseek-harness/packages/core/agent-loop/`
  - 重点理解：`Turn`（轮次）与 `Step`（步骤）的区分、Inbox 队列、取消（Abort）与重试机制

### 2.2 笔记产出（`notes/week2/`）
- [ ] `01-session-event-sourcing.md`：Session 事件溯源模型与 `deriveMessages` 流程解析
- [ ] `02-agent-loop-deep-dive.md`：Turn / Step 状态机与完整时序图解

### 2.3 动手实战
- [ ] **【路线 A】`mini-harness` v0.2**：为自己的 `mini-harness` 加入：
  1. 多轮 ReAct / Tool-Use 自动循环（Turn & Step 分层）
  2. 基于 JSONL 的 Append-only `SessionLog` + `deriveMessages()`
  3. 简单的 `SystemPrompt` 片段组装器

---

## 第 3 周：工具执行流水线、安全把关与上下文压缩

**本周目标**：理解生产级 Agent 与 Demo 的分水岭——工具怎么安全可控地执行？上下文快爆了怎么办？人机协作审批怎么插入？

### 3.1 源码与文档精读
- [ ] **工具执行流水线**：精读 [`deepseek-harness/docs/tool-execution-pipeline.zh.md`](./deepseek-harness/docs/tool-execution-pipeline.zh.md) 与 `deepseek-harness/packages/core/tools/`
  - 重点理解：`tools/pre-execute` → 单调守卫（Guards）& 人工审批（`ctx.approval`）→ `tools/execute` → `tools/post-execute` → `tools/result`
- [ ] **典型工具与安全边界**：浏览 `packages/fs/`、`packages/shell/`、`packages/sandbox/`、`packages/guard/`
  - 重点理解：文件先读后改检查（`fs/edit-intent`）、重复调用守卫与超时控制
- [ ] **上下文管理与压缩（Compaction）**：精读 `deepseek-harness/packages/compaction/` 与 `packages/context/`
  - 重点理解：Token 压力触发（`agent/pre-step`）vs 溢出恢复（`agent/request-error`）、工具结果剪枝与摘要重建

### 3.2 笔记产出（`notes/week3/`）
- [ ] `01-tool-pipeline-and-guards.md`：工具注册、瀑布流拦截器（Middleware）与权限审批流图解
- [ ] `02-context-and-compaction.md`：上下文注入、溢出处理与摘要压缩机制解析

### 3.3 动手实战
- [ ] **【路线 A】`mini-harness` v0.3**：为 `mini-harness` 实现：
  1. 迷你瀑布流（Waterfall）工具执行管线（含：命令行审批确认 + 超时控制 + 日志拦截）
  2. 2~3 个实用工具（如 `read_file`、`write_file`、`run_command`）
  3. 简易上下文压缩（当历史消息超过阈值时，调用 LLM 生成摘要并替换旧历史）

---

## 第 4 周：进阶生态（Subagent / MCP / Skill / Full-stack）与官方插件实战

**本周目标**：补全现代 Agent 生态拼图（多智能体、MCP 协议、Skill 技能、前后端全栈通信），并完成一次真实的 `deepseek-harness` 官方插件开发。

### 4.1 源码与文档精读（按需挑重点）
- [ ] **Subagent 与 Team**：浏览 `packages/subagent/` 与 `packages/team/`，理解子 Agent 委托、作用域隔离（`core/scope`）与共享任务板
- [ ] **MCP 与 Skill**：浏览 `packages/mcp/` 与 `packages/skill/`，理解外部 MCP 工具如何无缝接入为原生工具，以及 Skill 的按需加载机制
- [ ] **全栈 + AI 视角**：浏览 `packages/api/`、`packages/sdk/`、`packages/client/`，理解后端 `agent/assistant-stream` 实时流与 `session/event` 持久日志如何驱动 Web UI

### 4.2 笔记产出（`notes/week4/`）
- [ ] `01-subagent-mcp-skill.md`：多 Agent 协作、MCP 桥接与 Skill 加载机制图解
- [ ] `02-fullstack-streaming-architecture.md`：Agent 后端与 Web UI 实时流/事件投影架构总结
- [ ] `03-one-month-review.md`：1 个月学习复盘 —— “如何从零设计一个可扩展的 Agent Harness”

### 4.3 动手实战
- [ ] **【路线 B】`dsh-plugins` 实战**：参照 `deepseek-harness/docs/cookbook/`，编写一个自定义 `deepseek-harness` 插件（例如：自定义工具插件 + `tools/pre-execute` 审计日志钩子），并通过 `cordis.patch.yml` 挂载到真实 `dsh` 中运行验证
- [ ] **【路线 A 收官】`mini-harness` v0.4**：整理代码结构与 README，使其成为一个清晰、可运行、带架构图的教学级 Mini Agent 项目

---

## 进度追踪

| 阶段 | 时间范围 | 核心里程碑 | 状态 |
|---|---|---|---|
| Week 0（前置） | 预习期（不计入 1 个月） | 读完 3 篇前置笔记 + 跑通 4 个零依赖小实验 | 进行中 |
| 第 1 周 | Day 1 - Day 7 | 跑通 DeepSeek API + 跑通 `dsh web` + 理解 Cordis | 未开始 |
| 第 2 周 | Day 8 - Day 14 | 精读 `core/` 主干 + 完成 `mini-harness` v0.2 | 未开始 |
| 第 3 周 | Day 15 - Day 21 | 精读 Tool Pipeline & Compaction + 完成 `mini-harness` v0.3 | 未开始 |
| 第 4 周 | Day 22 - Day 30 | 进阶生态 + 完成 `dsh` 自定义插件实战与复盘 | 未开始 |
