# Week 0-2：读懂源码必备的 TypeScript 与 pnpm 基础

> 你已经熟悉 `async/await`、`Promise` 和 `npm`。本篇专门补齐**阅读 `deepseek-harness` 源码时最高频遇到的 1 个包管理工具（`pnpm`）+ 5 个 TypeScript/Node 特性**。

---

## 1. 从 `npm` 快速切换到 `pnpm`（Monorepo 视角）

`deepseek-harness` 是一个 **Monorepo（单仓库多包）** 项目——一个仓库里放了 `packages/`、`apps/`、`vendor/` 下 60 多个独立的子包，它们通过 `pnpm` 统一管理。

### 常用命令对照

| 场景 | `npm` 写法 | `pnpm` 写法 |
|---|---|---|
| 安装所有依赖 | `npm install` | `pnpm install` |
| 运行 `package.json` 脚本 | `npm run build` | `pnpm run build`（或简写 `pnpm build`） |
| 安装新依赖 | `npm install zod` | `pnpm add zod` |
| 在某个子包里执行命令 | `npm run test -w pkg` | `pnpm --filter <包名> test` |

### 关键概念：`pnpm-workspace.yaml` 与 `workspace:*`
1. 打开 [`deepseek-harness/pnpm-workspace.yaml`](../../deepseek-harness/pnpm-workspace.yaml)，它声明了哪些目录属于同一个工作区（如 `packages/**`、`apps/*`）。
2. 当你在某个子包的 `package.json` 里看到：
   ```json
   "dependencies": {
     "@deepseek-ai/dsh-agent": "workspace:*"
   }
   ```
   意思是：**直接链接本仓库里的本地源码包**，而不是去远程 npm 官网下载。你改了 `packages/core/agent` 的代码，其他依赖它的包能立刻感知到。

---

## 2. 高频 TS 特性 #1：判别联合类型（Discriminated Unions）

在 `deepseek-harness` 中，**事件日志（`SessionEvent`）**和**流式数据块（`StreamChunk`）**都大量使用了这种写法：

```ts
// 每个分支都有一个共同的字面量字段 `type` 作为“标签”
type StreamChunk =
  | { type: 'text-delta'; text: string }
  | { type: 'tool-call'; id: string; name: string; args: string }
  | { type: 'finish'; reason: 'stop' | 'tool-calls' | 'length' }

function handleChunk(chunk: StreamChunk) {
  // TypeScript 会根据 chunk.type 自动收窄类型（Type Narrowing）
  switch (chunk.type) {
    case 'text-delta':
      console.log(chunk.text) // TS 知道这里一定有 .text
      break
    case 'tool-call':
      console.log(chunk.name, chunk.args) // TS 知道这里一定有 .name 和 .args
      break
    case 'finish':
      console.log('结束原因:', chunk.reason)
      break
  }
}
```

**阅读技巧**：在源码里看到满屏的 `| { type: '...' }`，不要慌，这就是在用类型系统枚举所有合法的事件/消息形态，防止漏处理某种分支。

---

## 3. 高频 TS 特性 #2：模块扩展与接口合并（Declaration Merging）

这是读懂 **Cordis 插件系统**最关键的 TS 语法！

在 TypeScript 里，**同名 `interface` 会自动合并**：

```ts
// 1. 框架核心里定义了一个空的 Context 接口
export interface Context {
  // 核心基础方法
}

// 2. 在 packages/core/tools 里，工具插件通过 declare module 给它“打补丁”
declare module '@cordisjs/core' {
  interface Context {
    tools: ToolService
  }
  interface Events {
    'tools/pre-execute': (call: ToolCall, next: Next) => Promise<Decision>
  }
}
```

**为什么这么写？**
因为 `core` 框架本身并不知道未来会有哪些插件。通过 `declare module`，**每个插件都可以把自己的服务（`ctx.tools`、`ctx.llm`、`ctx.sessions`）和事件签名注册进全局类型里**，既解耦，又能让 IDE 自动补全和做严格类型检查！

---

## 4. 高频 TS 特性 #3：`AsyncGenerator` 与 `for await...of`

你用过 `Promise`（代表**未来某刻返回的单个值**）。
但大模型的流式输出不是单个值，而是**未来陆续到达的一连串值**——在 JS/TS 中用 `AsyncGenerator`（异步生成器）表达：

```ts
// async function* 就是一个异步生成器，用 yield 源源不断地吐出数据
async function* fakeLLMStream(): AsyncGenerator<string> {
  const words = ['你好', '，', '我是', ' Agent', '！']
  for (const w of words) {
    await new Promise((r) => setTimeout(r, 200))
    yield w // 吐出一个 chunk
  }
}

// 消费方用 for await...of 像遍历普通数组一样消费异步流
for await (const chunk of fakeLLMStream()) {
  process.stdout.write(chunk)
}
```

在 `deepseek-harness` 中，`ctx.llm` 返回的流式响应本质上就是 `AsyncIterable` / `AsyncGenerator`。

---

## 5. 高频 TS 特性 #4：`AbortController` 与 `AbortSignal`

用户随时可能点击“停止生成”，或者工具执行超时需要强行中断。Node.js 和浏览器统一用 `AbortController` 传递取消信号：

```ts
const controller = new AbortController()
const { signal } = controller

// 1.5 秒后触发取消
setTimeout(() => controller.abort('用户主动取消'), 1500)

// 下游函数接收 signal，随时检查 signal.aborted 或把 signal 传给 fetch()
if (signal.aborted) {
  console.log('已取消，原因:', signal.reason)
}
```

在 `deepseek-harness` 的 `agent-loop` 和 `tools` 中，几乎每个异步方法都会接收一个 `signal: AbortSignal`，确保一按取消按钮，整个调用链（LLM 请求 + 子进程工具）都能干净停下来。

---

## 6. 高频 TS 特性 #5：基础泛型（Generics）

泛型可以理解为**“类型的参数”**——函数接收值的参数，泛型接收类型的参数：

```ts
// T 是一个占位符类型，调用时才决定它具体是什么
interface ApiResult<T> {
  ok: boolean
  data: T
}

const userRes: ApiResult<{ name: string }> = { ok: true, data: { name: 'Alice' } }
```

在 Cordis 源码里，你会经常看到类似 `ctx.on<K extends keyof Events>(name: K, listener: Events[K])` 的泛型约束，它的唯一目的就是：**保证你监听某个事件名时，回调函数的参数类型会自动精准推断出来**。

---

## 动手验证

运行下面的零依赖脚本，亲手体验 `AsyncGenerator` + `for await...of` + `AbortController`：
```sh
node playground/prestudy/01-async-stream-and-abort.ts
```
