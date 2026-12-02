/**
 * Week 0 实验 2：手写 20 行核心逻辑的 Waterfall（瀑布流/洋葱模型）中间件
 *
 * 运行方式：
 *   node playground/prestudy/02-waterfall-pipeline.ts
 *
 * 对应 deepseek-harness 中的核心机制：
 *   - tools/pre-execute、tools/execute、tools/post-execute 瀑布流
 *   - 每个监听器通过决定“是否调用 next()”以及“如何改写返回值”，实现权限拦截、日志、脱敏
 */

interface ToolCall {
  name: string
  args: Record<string, string>
}

interface ToolResult {
  ok: boolean
  output: string
}

// 中间件签名：接收当前调用信息和 next()，返回最终结果
type Middleware = (
  call: ToolCall,
  next: () => Promise<ToolResult>,
) => Promise<ToolResult>

// 核心引擎：把中间件数组和最终执行函数串成洋葱模型
function runWaterfall(
  middlewares: Middleware[],
  call: ToolCall,
  finalHandler: (call: ToolCall) => Promise<ToolResult>,
): Promise<ToolResult> {
  const dispatch = (index: number): Promise<ToolResult> => {
    const fn = middlewares[index]
    if (!fn) {
      // 所有中间件都放行了，执行工具本体
      return finalHandler(call)
    }
    // 把“下一个中间件”打包成 next() 传给当前中间件
    return fn(call, () => dispatch(index + 1))
  }
  return dispatch(0)
}

// --- 定义 3 个独立中间件（就像 deepseek-harness 里的 3 个独立插件） ---

// 中间件 1：安全守卫（拦截危险命令，不调用 next() 直接短路）
const securityGuard: Middleware = async (call, next) => {
  if (call.name === 'run_shell' && call.args.cmd?.includes('rm -rf')) {
    console.log(`[安全守卫] ⛔ 拦截危险命令: ${call.args.cmd}`)
    return { ok: false, output: 'Error: 危险操作已被安全策略拒绝' }
  }
  console.log(`[安全守卫] ✅ 放行工具: ${call.name}`)
  return next()
}

// 中间件 2：耗时统计（在 next() 前后包一层）
const timingLogger: Middleware = async (call, next) => {
  const start = Date.now()
  const result = await next()
  console.log(`[耗时统计] ⏱️ ${call.name} 耗时 ${Date.now() - start}ms`)
  return result
}

// 中间件 3：结果脱敏（拿到 next() 的结果后做后置改写）
const secretRedactor: Middleware = async (_call, next) => {
  const result = await next()
  return {
    ...result,
    output: result.output.replace(/sk-[a-zA-Z0-9]+/g, 'sk-***已脱敏***'),
  }
}

// 模拟真实工具本体
async function executeTool(call: ToolCall): Promise<ToolResult> {
  console.log(`[工具本体] 🔧 正在执行 ${call.name}(${JSON.stringify(call.args)})`)
  await new Promise((r) => setTimeout(r, 80))
  return { ok: true, output: '读取到配置：DEEPSEEK_API_KEY=sk-1234567890abcdef' }
}

async function main() {
  const pipeline = [securityGuard, timingLogger, secretRedactor]

  console.log('=== 场景 1：正常工具调用（依次穿过 3 层中间件 + 脱敏） ===')
  const res1 = await runWaterfall(pipeline, { name: 'read_file', args: { path: '.env' } }, executeTool)
  console.log('最终返回给模型的结果:', res1)

  console.log('\n=== 场景 2：危险工具调用（在第 1 层直接拦截，工具本体不会执行） ===')
  const res2 = await runWaterfall(pipeline, { name: 'run_shell', args: { cmd: 'rm -rf /' } }, executeTool)
  console.log('最终返回给模型的结果:', res2)
}

main()
