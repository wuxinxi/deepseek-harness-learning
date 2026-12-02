/**
 * Week 0 实验 4：用 Node 原生 fetch 发起第一次 DeepSeek API 流式对话（零第三方依赖）
 *
 * 运行方式：
 *   1. 使用 DeepSeek 官方 API：
 *      DEEPSEEK_API_KEY="你的key" node playground/prestudy/04-first-deepseek-call.ts
 *
 *   2. 或者使用本地大模型（如 Ollama，无需真实 Key）：
 *      LLM_BASE_URL="http://localhost:11434/v1" LLM_MODEL="qwen2.5:7b" DEEPSEEK_API_KEY="local" \
 *      node playground/prestudy/04-first-deepseek-call.ts
 *
 * 目的：
 *   不套任何 SDK 魔法，亲眼看清楚 HTTP POST + SSE (data: {...}) 流式响应长什么样！
 */

const BASE_URL = process.env.LLM_BASE_URL ?? 'https://api.deepseek.com/v1'
const MODEL = process.env.LLM_MODEL ?? 'deepseek-chat'
const API_KEY = process.env.DEEPSEEK_API_KEY ?? process.env.OPENAI_API_KEY

async function main() {
  if (!API_KEY) {
    console.log('未检测到 API Key。请通过环境变量传入后再运行，例如：')
    console.log('  DEEPSEEK_API_KEY="sk-xxx" node playground/prestudy/04-first-deepseek-call.ts')
    console.log('或使用本地 Ollama：')
    console.log('  LLM_BASE_URL="http://localhost:11434/v1" LLM_MODEL="deepseek-r1:7b" DEEPSEEK_API_KEY="ollama" node playground/prestudy/04-first-deepseek-call.ts')
    return
  }

  console.log(`正在请求 ${BASE_URL}/chat/completions (model: ${MODEL})...\n`)

  // 1. 发送标准的 OpenAI 兼容 Chat Completions 请求（开启 stream: true）
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      messages: [
        { role: 'system', content: '你是一个简洁友好的技术导师。' },
        { role: 'user', content: '用三句话解释什么是 AI Agent，以及为什么它需要工具（Tools）。' },
      ],
    }),
  })

  if (!response.ok || !response.body) {
    const errText = await response.text()
    throw new Error(`API 请求失败 (${response.status}): ${errText}`)
  }

  // 2. 逐块读取 SSE 文本流，解析每一行 "data: {...}"
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  for await (const rawChunk of response.body) {
    buffer += decoder.decode(rawChunk, { stream: true })

    // SSE 按换行分隔，保留最后可能不完整的一行放回 buffer
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue

      const payload = trimmed.slice('data:'.length).trim()
      if (payload === '[DONE]') {
        console.log('\n\n[SSE 流结束]')
        return
      }

      const json = JSON.parse(payload)
      const delta = json.choices?.[0]?.delta?.content
      if (delta) {
        process.stdout.write(delta)
      }
    }
  }
}

main().catch((err) => {
  console.error('运行出错:', err)
  process.exit(1)
})
