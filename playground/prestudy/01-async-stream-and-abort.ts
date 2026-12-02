/**
 * Week 0 实验 1：AsyncGenerator 流式输出 + AbortController 取消控制
 *
 * 运行方式（Node 24 原生支持直接跑 .ts）：
 *   node playground/prestudy/01-async-stream-and-abort.ts
 *
 * 对应 deepseek-harness 中的核心机制：
 *   - llm/stream：大模型以异步流的形式逐块返回 StreamChunk
 *   - AbortSignal：用户点击停止或超时时，优雅中断整个调用链
 */

// 1. 用判别联合类型（Discriminated Union）定义流式数据块
type StreamChunk =
  | { type: 'text-delta'; text: string }
  | { type: 'finish'; reason: 'stop' | 'aborted' }

// 2. 用 async function* 定义一个异步生成器，模拟大模型逐字吐出内容
async function* mockLLMStream(
  tokens: string[],
  signal: AbortSignal,
): AsyncGenerator<StreamChunk> {
  for (const token of tokens) {
    // 每次产出前检查是否已经被外部取消
    if (signal.aborted) {
      yield { type: 'finish', reason: 'aborted' }
      return
    }

    // 模拟网络延迟（250ms 吐一个词）
    await new Promise((resolve) => setTimeout(resolve, 250))

    if (signal.aborted) {
      yield { type: 'finish', reason: 'aborted' }
      return
    }

    yield { type: 'text-delta', text: token }
  }

  yield { type: 'finish', reason: 'stop' }
}

async function main() {
  const controller = new AbortController()
  const tokens = ['你好', '，', '欢迎', '学习', ' DeepSeek ', 'Harness', '，', '这句话', '会', '在中途', '被取消', '！']

  // 模拟：1.2 秒后用户点击了“停止生成”按钮
  setTimeout(() => {
    console.log('\n\n[外部触发] 1.2 秒到了，触发 controller.abort()！')
    controller.abort('用户主动停止')
  }, 1200)

  console.log('[模型输出] ')

  // 3. 使用 for await...of 实时消费异步流
  for await (const chunk of mockLLMStream(tokens, controller.signal)) {
    if (chunk.type === 'text-delta') {
      process.stdout.write(chunk.text)
    } else if (chunk.type === 'finish') {
      console.log(`\n[流结束] reason = ${chunk.reason}`)
    }
  }
}

main()
