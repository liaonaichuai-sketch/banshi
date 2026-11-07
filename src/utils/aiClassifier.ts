// AI 分类/合并建议 — 调用 Claude API
import type { AIMergeSuggestion, AICategorySuggestion } from '../types'

const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages'
const DEFAULT_MODEL = 'claude-sonnet-4-20250514'

async function callClaude(
  apiKey: string,
  systemPrompt: string,
  userMessage: string,
  model: string = DEFAULT_MODEL,
): Promise<string> {
  const res = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: { message: `HTTP ${res.status}` } }))
    throw new Error(err.error?.message || `请求失败 (${res.status})`)
  }

  const json = await res.json()
  const text = json.content?.[0]?.text || ''
  return text
}

function parseJSON(text: string): unknown {
  // 尝试直接解析
  try { return JSON.parse(text) } catch { /* try harder */ }
  // 尝试提取 ```json ... ``` 块
  const match = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (match) return JSON.parse(match[1])
  // 尝试提取 { ... } 或 [ ... ]
  const objMatch = text.match(/(\{[\s\S]*\}|\[[\s\S]*\])/)
  if (objMatch) return JSON.parse(objMatch[1])
  throw new Error('无法解析 AI 返回的 JSON')
}

export function getApiKey(): string | null {
  return localStorage.getItem('banshi_ai_key')
}

export function setApiKey(key: string): void {
  localStorage.setItem('banshi_ai_key', key)
}

export function removeApiKey(): void {
  localStorage.removeItem('banshi_ai_key')
}

/**
 * 让 AI 建议合并相似的石头名
 */
export async function suggestMerges(
  apiKey: string,
  stoneNames: { name: string; count: number }[],
): Promise<AIMergeSuggestion[]> {
  const systemPrompt = `你是一个中文语义分析助手。用户会给你一组"石头名"（它们是用户自我反思时提炼出的核心情绪/问题模式），你需要将含义相似的石头名分组，建议合并。

返回一个 JSON 数组，每个元素为：
{
  "groupName": "建议的统一名称",
  "stoneNames": ["原始名1", "原始名2"],
  "reason": "简短说明为什么这些名字应该合并"
}

规则：
- 只合并含义明显相同的名字（同义词、同一情绪的不同表达方式）
- 不要把含义不同的名字强行合并
- 如果没有值得合并的，返回空数组 []
- 建议的统一名称应该简短有力（2-6个字）
- 最多建议 8 组`

  const namesText = stoneNames
    .map((s) => `"${s.name}"（${s.count}次）`)
    .join('\n')

  const text = await callClaude(apiKey, systemPrompt, `以下是我的石头名列表，请找出可以合并的相似名字：\n\n${namesText}`)
  const parsed = parseJSON(text)
  if (!Array.isArray(parsed)) throw new Error('AI 返回格式异常')
  return parsed as AIMergeSuggestion[]
}

/**
 * 让 AI 建议石头分类
 */
export async function suggestCategories(
  apiKey: string,
  stones: { name: string; layer_1_fact: string }[],
  existingCategories: string[],
): Promise<AICategorySuggestion[]> {
  const systemPrompt = `你是一个中文心理分析助手。用户有一组"石头"（自我反思记录），每条记录包含"石头名"和"发生的事实"。你需要将这些石头按主题分类。

返回一个 JSON 数组，每个元素为：
{
  "categoryName": "分类名（2-4个字，如：人际关系、自我怀疑、工作压力）",
  "stoneNames": ["属于该分类的石头名1", "石头名2"],
  "reason": "简短说明归类依据"
}

规则：
- 每个分类应包含至少 2 块含义相近的石头
- 分类名应该简洁明了
- 如果已有分类（${existingCategories.length > 0 ? existingCategories.join('、') : '无'}），尽量复用或拓展
- 最多建议 6 个分类
- 如果有无法归类的石头，不要强行归类`

  const stonesText = stones
    .map((s) => `【${s.name}】${s.layer_1_fact.slice(0, 100)}`)
    .join('\n---\n')

  const text = await callClaude(apiKey, systemPrompt, `以下是我的石头列表，请帮我分类：\n\n${stonesText}`)
  const parsed = parseJSON(text)
  if (!Array.isArray(parsed)) throw new Error('AI 返回格式异常')
  return parsed as AICategorySuggestion[]
}
