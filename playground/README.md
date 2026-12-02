# 动手实战区（Playground）

本目录采用 **前置实验 + A + B 结合** 的实战路线，与 [`deepseek-harness/`](../deepseek-harness/) 官方源码隔离：

## 0. `prestudy/`（Week 0 前置极简实验，零依赖）

本机已安装 Node 24（原生支持直接运行 `.ts`），无需 `npm install`，直接运行即可体验核心原理：
- `node playground/prestudy/01-async-stream-and-abort.ts`
- `node playground/prestudy/02-waterfall-pipeline.ts`
- `node playground/prestudy/03-event-log-projection.ts`
- `DEEPSEEK_API_KEY="你的key" node playground/prestudy/04-first-deepseek-call.ts`

## 1. `mini-harness/`（路线 A：从零手写最小化 Agent Harness）

- **目标**：不依赖复杂框架，用 TypeScript 从零一步步手写一个可读性高、带详尽教学注释的最小 Agent 框架，逐周迭代：
  - `v0.1`：直接调用 DeepSeek API（OpenAI 兼容格式），实现 Streaming 流式输出 + 单次 Tool Calling
  - `v0.2`：实现 Turn / Step 循环 + JSONL Append-only `SessionLog` + `deriveMessages()`
  - `v0.3`：实现 Waterfall 风格的工具执行流水线（审批、超时、日志）+ 基础上下文压缩
  - `v0.4`：整理收官，补充架构图与运行文档

## 2. `dsh-plugins/`（路线 B：基于官方 `deepseek-harness` 编写插件）

- **目标**：在第 4 周实战阶段，按照 `deepseek-harness` 的 Cordis 插件规范，编写可真实挂载运行的自定义工具插件与事件钩子（Hooks），体验生产级插件架构。

## 环境与 API Key 准备

后续编写 `mini-harness` 时，支持两种模型接入方式（均兼容 OpenAI Chat Completions 协议）：
1. **DeepSeek 官方 API**：设置 `OPENAI_BASE_URL=https://api.deepseek.com` 与 `OPENAI_API_KEY=<你的 key>`，模型如 `deepseek-chat`
2. **本地大模型（如 Ollama / LM Studio）**：设置对应的本地 `BASE_URL`（如 `http://localhost:11434/v1`）与本地模型名

> **安全提示**：API Key 统一放在 `.env` 文件中，切勿提交到 Git 仓库。
