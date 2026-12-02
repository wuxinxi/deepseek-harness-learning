# Week 0-3：读懂 DeepSeek Harness 的 3 个核心架构模式

> `deepseek-harness` 看起来有 60 多个包，但它的设计骨架其实高度统一，反复使用着下面 **3 个经典架构模式**。先看懂这 3 个模式，后面读任何模块都能举一反三。

---

## 模式 1：控制反转（IoC）与“能力 Seam（接缝）”

### 传统写法的问题
如果你直接在 Agent Loop 里写 `import { callDeepSeek } from './deepseek'` 和 `import fs from 'node:fs'`，代码就**写死了**——想换成 Anthropic、本地 Ollama，或者把本地文件系统换成 Docker 远程沙箱，就得去改核心循环的代码。

### `deepseek-harness` 的做法：一切皆插件 + Seam（三角色分离）
在 Cordis 中，所有插件共享一个上下文对象 `ctx`。插件不直接 `import` 彼此的实现，而是面向**抽象能力（Seam）**编程：

```mermaid
flowchart LR
  Def["1. Service Definition（接口定义）<br/>声明 ctx.fs 长什么样"]
  ProvA["2a. Provider（本地实现）<br/>读写本机磁盘"]
  ProvB["2b. Provider（SSH/沙箱实现）<br/>读写远端容器"]
  Cons["3. Consumer（使用者）<br/>read_file / edit_file 工具"]

  ProvA -. 实现并挂载到 ctx.fs .-> Def
  ProvB -. 实现并挂载到 ctx.fs .-> Def
  Cons -->|只依赖接口 ctx.fs| Def
```

- **好处**：配置文件里把 `ProvA` 替换成 `ProvB`，整个产品的 Bash、文件读写、LSP 就**无痛搬到了远程沙箱**，工具和 Agent Loop 一行代码都不用改。
- **可逆副作用**：Cordis 会在插件卸载时，自动撤销该插件注册的所有服务、工具和事件监听器，不会留下内存泄漏或脏状态。

---

## 模式 2：瀑布流 / 洋葱模型中间件（Waterfall & `next()`）

在 `deepseek-harness` 中，事件分为几种，其中最核心、最常用的是 **Waterfall（瀑布流事件）**，比如：
- `agent/pre-step`（每一步开始前）
- `llm/stream`（调用大模型流式输出时）
- `tools/pre-execute` / `tools/execute` / `tools/post-execute`（工具执行前、中、后）

它和 Express / Koa 的**洋葱模型中间件**几乎一模一样：每个监听器除了收到参数，还会收到一个 `next()` 函数。

```mermaid
flowchart LR
  Req["工具调用请求"] --> M1["监听器 1：权限审批<br/>拒绝则直接 return，不调 next()"]
  M1 -->|"允许 -> next()"| M2["监听器 2：耗时统计 & 超时控制"]
  M2 -->|"继续 -> next()"| Core["真正执行工具 execute()"]
  Core --> M2Out["监听器 2：记录耗时"]
  M2Out --> M1Out["监听器 1：收尾"]
  M1Out --> Res["最终工具结果"]
```

**监听器拥有 3 种超能力**：
1. **放行并观察**：做点日志，然后 `return next()`；
2. **拦截/短路**：发现危险命令，**不调用 `next()`**，直接返回“拒绝执行”；
3. **改写输入或输出**：修改参数后再传给 `next()`，或者拿到 `await next()` 的返回值后做脱敏/截断再返回。

> 这就是为什么权限系统、超时控制、重复调用守卫、日志审计都能作为独立插件挂在工具流水线上，而不需要污染工具本身的代码。

---

## 模式 3：仅追加事件日志与状态投影（Append-only Log & Projection）

### 传统写法的问题
写 Demo 时，我们通常会维护一个可变数组 `messages.push(...)`。但做到真实产品时问题就来了：
- 上下文压缩后，旧消息被改掉了，想回看完整审计记录怎么办？
- 进程突然崩溃重启，怎么精确恢复到崩溃前那一步？
- 想从对话的第 5 轮“分叉（fork）”出一条平行实验会话怎么办？

### `deepseek-harness` 的做法：模型可见即已记录
`packages/core/session` 采用的是经典的 **Event Sourcing（事件溯源）** 思想：

```mermaid
flowchart TD
  Log["Append-only Session Log（只追加、不修改）<br/>1. turn/start<br/>2. system/message<br/>3. user/message<br/>4. assistant/message<br/>5. tool/call<br/>6. tool/result<br/>7. turn/end"]

  Log -->|"纯函数 deriveMessages()"| ModelView["视图 A：发给大模型的 messages[]"]
  Log -->|"UI 投影"| UIView["视图 B：前端聊天界面卡片"]
  Log -->|"遥测投影"| MetricView["视图 C：Token 消耗与耗时统计"]
```

- **写入只做追加（Append-only）**：发生任何事都往 JSONL 日志末尾追加一条不可变事件（`SessionEvent`），绝不回头修改历史行。
- **读取靠投影（Projection）**：发给大模型前，通过纯函数 `deriveMessages(events)` 把事件日志实时折叠/投影成模型所需的 `messages[]`。压缩摘要也是追加一条新事件，投影函数看到压缩事件后，就只取摘要之后的内容发给模型——**既省了 Token，又保留了完整历史！**

---

## 动手验证

运行下面两个零依赖脚本，亲手看懂「瀑布流中间件」和「事件日志投影」的最小实现：
```sh
node playground/prestudy/02-waterfall-pipeline.ts
node playground/prestudy/03-event-log-projection.ts
```
