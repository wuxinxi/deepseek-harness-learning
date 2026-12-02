# Week 0-1：LLM API 与 Agent 核心心智模型

> 本篇属于 **Week 0 前置预习**（不计入 1 个月主计划），目标是把调用大模型和构建 Agent 的底层逻辑彻底讲透，扫清后续阅读 `deepseek-harness` 源码的概念障碍。

---

## 1. 大模型（LLM）本质上是“无状态”的

很多人第一次用 ChatGPT 或 DeepSeek 网页版时，会以为大模型“记住了”刚才的对话。**其实不是。**

从 API 视角看，大模型本身是一个**无状态函数**：

```text
输入：完整的历史消息数组 messages[]
输出：模型续写的下一条 assistant 消息
```

之所以网页版能连续对话，是因为**客户端/后端把历史聊天记录存了下来，每次发新问题时，把之前的对话打包在一起重新发给模型**。

---

## 2. 四种核心消息角色（Message Roles）

目前业界（OpenAI、DeepSeek、Ollama 本地模型等）最通用的 Chat Completions 协议里，每条消息都有一个 `role`：

| 角色 (`role`) | 谁发的？ | 作用 |
|---|---|---|
| `system` | 开发者 / 框架 | 设定人设、行为规范、可用工具说明与工作区上下文（权重最高） |
| `user` | 用户 | 用户的提问、指令或补充信息 |
| `assistant` | 大模型 | 模型的回复文本，**或者模型发起的工具调用请求（`tool_calls`）** |
| `tool` | 你的程序（Harness） | 执行完工具后，把运行结果回传给模型（通过 `tool_call_id` 对应） |

一段包含工具调用的真实消息历史长这样：

```json
[
  { "role": "system", "content": "你是一个严谨的编程助手。" },
  { "role": "user", "content": "帮我看一下 package.json 里有哪些依赖" },
  {
    "role": "assistant",
    "content": null,
    "tool_calls": [
      {
        "id": "call_001",
        "type": "function",
        "function": { "name": "read_file", "arguments": "{\"path\":\"package.json\"}" }
      }
    ]
  },
  {
    "role": "tool",
    "tool_call_id": "call_001",
    "content": "{ \"dependencies\": { ... } }"
  }
]
```

---

## 3. Token 与上下文窗口（Context Window）

- **Token**：模型处理文本的最小计费与计算单元（大致上 1 个英文单词 ≈ 1.3 token，1 个中文字符 ≈ 0.6~1.5 token）。
- **上下文窗口（Context Window）**：模型单次请求能吃下的最大 Token 总数（例如 64K / 128K），包含 **输入（`system` + 历史 `messages` + 工具定义 Schema）+ 输出**。
- **工程痛点**：因为每次请求都要带上历史消息，Agent 多跑几轮工具（尤其是读大文件、跑终端命令）后，Token 会迅速膨胀，导致变慢、变贵甚至直接报错溢出（Context Overflow）。
  - 这就是为什么 `deepseek-harness` 专门有一个 `packages/compaction/` 模块来做**上下文剪枝与摘要压缩**。

---

## 4. SSE 流式输出（Streaming）

如果等模型把 1000 字全部生成完再返回，用户要干等十几秒。因此 LLM API 普遍支持 `stream: true`，基于 HTTP 的 **SSE（Server-Sent Events）** 协议，服务器把生成结果切成一小块一小块（`chunk`）实时推送回来：

```text
data: {"choices":[{"delta":{"content":"你"}}]}
data: {"choices":[{"delta":{"content":"好"}}]}
data: {"choices":[{"delta":{"content":"！"}}]}
data: [DONE]
```

客户端只需一边读取数据流、一边把 `delta.content` 拼起来打印，就能实现“打字机效果”。在 `deepseek-harness` 中，这一层被抽象为 `ctx.llm` 的 `StreamChunk` 与实时事件 `agent/assistant-stream`。

---

## 5. Tool Calling（工具调用）的真相

初学者最容易误解的一点是：“大模型自己执行了命令/读了文件”。

**真相是：大模型永远只能输出文本/JSON，它没有手脚。** 真正执行工具的是你写的代码循环（Agent Loop）：

```mermaid
sequenceDiagram
  participant User as 用户
  participant Harness as 你的程序 (Agent Loop)
  participant LLM as 大模型 API
  participant Tool as 本地工具 (如 read_file)

  User->>Harness: "帮我读 README.md"
  Harness->>LLM: 发送 messages + 可用工具清单 (tools schema)
  LLM-->>Harness: 返回 tool_calls: read_file(path="README.md")
  Note over Harness: 模型只是“提议调用”，并未执行
  Harness->>Tool: 真正执行 read_file("README.md")
  Tool-->>Harness: 返回文件内容
  Harness->>LLM: 把 tool 结果追加进 messages，再次请求模型
  LLM-->>Harness: 返回最终自然语言总结
  Harness-->>User: 展示最终回答
```

**关键直觉**：只要模型返回的 `assistant` 消息里包含 `tool_calls`，循环就继续；当模型只返回普通文本、不再请求工具时，本轮（Turn）结束。

---

## 6. 概念辨析：LLM → Chatbot → Agent → Agent Harness

| 层级 | 核心特征 | 举例 |
|---|---|---|
| **LLM** | 纯模型本体，输入文本输出文本 | DeepSeek-V3 / R1 API |
| **Chatbot** | LLM + 聊天历史保存 + 流式界面 | 普通网页聊天框 |
| **Agent** | LLM + **循环（Loop）** + **工具（Tools）**，能自主多步观察、思考并行动 | 能自己读代码、改 Bug、跑测试的编码助手 |
| **Agent Harness** | **围绕 Agent 的完整工程底座（马具/线束）** | **DeepSeek Harness (`dsh`)** |

### 为什么需要“Harness”？
写一个 50 行的 Agent Loop 很简单，但要让它在真实世界稳定运行，你会立刻遇到一堆工程难题：
- 工具执行失败、超时、或者模型陷入死循环怎么办？（→ `core/tools`、`guard`）
- 模型想执行 `rm -rf /` 怎么拦截、怎么弹窗让人类审批？（→ `sandbox`、`interaction`）
- 聊了 50 轮上下文爆了怎么无损压缩？（→ `compaction`）
- 进程崩了怎么恢复现场、怎么回放历史？（→ `core/session`）
- 如何让不同团队在不改核心代码的前提下，自由插拔新模型、新工具、新 UI？（→ **Cordis 插件架构**）

**理解了这些痛点，你再去看 `deepseek-harness` 里的 50 多个包，就会发现每一个包都不是多余的。**

---

## 动手验证

学完本篇后，可以运行对应的极简实验脚本（需要 Node 24 直接运行，无需安装依赖）：
- [`playground/prestudy/04-first-deepseek-call.ts`](../../playground/prestudy/04-first-deepseek-call.ts)：用原生 `fetch` 发起第一次 DeepSeek API（或本地兼容模型）流式请求。
