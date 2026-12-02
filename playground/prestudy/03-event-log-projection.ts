/**
 * Week 0 实验 3：Append-only 事件日志 + deriveMessages() 纯函数投影
 *
 * 运行方式：
 *   node playground/prestudy/03-event-log-projection.ts
 *
 * 对应 deepseek-harness 中的核心机制：
 *   - packages/core/session：模型可见即已记录
 *   - 只追加 SessionEvent，不修改旧记录；通过纯函数投影出模型历史
 *   - 遇到 compaction/summary 事件时，只取摘要之后的内容发给模型，既省 Token 又保留完整历史
 */

// 1. 仅追加的会话事件（判别联合类型）
type SessionEvent =
  | { type: 'system/message'; content: string }
  | { type: 'user/message'; content: string }
  | { type: 'assistant/message'; content: string }
  | { type: 'compaction/summary'; summary: string }

// 发给大模型 API 的标准消息结构
interface LLMMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

// 2. 纯函数投影：从完整事件日志计算“此刻模型应该看到的消息列表”
function deriveMessages(events: readonly SessionEvent[]): LLMMessage[] {
  // 找到最后一次压缩摘要的位置（如果有的话）
  let lastCompactionIndex = -1
  for (let i = events.length - 1; i >= 0; i--) {
    if (events[i].type === 'compaction/summary') {
      lastCompactionIndex = i
      break
    }
  }

  const messages: LLMMessage[] = []

  // 系统提示词永远保留（取最新的 system/message）
  const systemEvent = events.find((e) => e.type === 'system/message')
  if (systemEvent && systemEvent.type === 'system/message') {
    messages.push({ role: 'system', content: systemEvent.content })
  }

  // 如果发生过压缩，从压缩摘要开始投影；否则从头开始
  const startIndex = lastCompactionIndex >= 0 ? lastCompactionIndex : 0

  for (let i = startIndex; i < events.length; i++) {
    const ev = events[i]
    switch (ev.type) {
      case 'compaction/summary':
        messages.push({ role: 'user', content: `[历史对话摘要] ${ev.summary}` })
        break
      case 'user/message':
        messages.push({ role: 'user', content: ev.content })
        break
      case 'assistant/message':
        messages.push({ role: 'assistant', content: ev.content })
        break
      case 'system/message':
        // 已在前面统一放入头部
        break
    }
  }

  return messages
}

// 3. 模拟会话演化过程
const sessionLog: SessionEvent[] = []

sessionLog.push({ type: 'system/message', content: '你是 DeepSeek 编程助手。' })
sessionLog.push({ type: 'user/message', content: '第 1 轮：帮我解释什么是 Cordis？' })
sessionLog.push({ type: 'assistant/message', content: 'Cordis 是一个一切皆插件的上下文框架...' })
sessionLog.push({ type: 'user/message', content: '第 2 轮：再解释一下 Seam？' })
sessionLog.push({ type: 'assistant/message', content: 'Seam 由 Definition、Provider、Consumer 组成...' })

console.log('=== 压缩前：deriveMessages() 投影结果 ===')
console.log(deriveMessages(sessionLog))

// 模拟上下文快满了：追加一条压缩摘要事件（注意：旧事件一条都没删！）
sessionLog.push({
  type: 'compaction/summary',
  summary: '用户已学习了 Cordis 插件框架和 Seam 三角色模型。',
})
sessionLog.push({ type: 'user/message', content: '第 3 轮：那工具流水线怎么设计？' })

console.log('\n=== 压缩后：deriveMessages() 投影结果（模型看到的精简上下文） ===')
console.log(deriveMessages(sessionLog))

console.log(`\n[关键验证] 底层 sessionLog 完整保留了所有 ${sessionLog.length} 条历史事件，随时可审计/回放！`)
