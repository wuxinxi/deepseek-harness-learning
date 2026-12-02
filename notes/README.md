# 学习笔记索引（Notes）

本目录用于存放 `deepseek-harness` 的**源码逐层精读**与**架构/流程图解**笔记。

## 目录规划

- `week0-prestudy/`：**前置预习**（不计入 1 个月计划）—— LLM/Agent 基础概念、TS/pnpm 必备语法、3 大架构模式
- `week1/`：LLM API 基础、Cordis 插件框架与全局架构鸟瞰
- `week2/`：Core 核心主干（Session、System Prompt、LLM Adapter、Agent Loop）
- `week3/`：工具执行流水线（Tool Pipeline）、权限审批、安全沙箱与上下文压缩（Compaction）
- `week4/`：进阶子系统（Subagent / MCP / Skill / Full-stack Web）与 1 个月总结

## 推荐笔记模板

每篇源码精读笔记建议包含以下 4 个部分，保持结构统一、方便日后复盘：

1. **核心问题**：这个模块解决什么问题？没有它会导致什么后果？
2. **架构与流程图解**：用 Mermaid（`flowchart` / `sequenceDiagram`）画出调用链和数据流。
3. **关键源码导读**：贴出核心文件路径、关键接口/类型定义和核心函数的逻辑拆解（不整段抄代码，重点讲“为什么这么设计”）。
4. **个人思考与映射**：在我们的 `playground/mini-harness` 中如何用最小代码复现它的核心思想？
