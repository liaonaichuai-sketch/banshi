/** 统计正文字数（忽略空白字符，中文按字计） */
export function countChars(text: string): number {
  if (!text) return 0
  return text.replace(/\s/g, '').length
}

/** 2026年12月9日 */
export function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
}

/** 12月9日 18:05，用于「自动保存于 …」 */
export function formatTime(timestamp: number): string {
  const d = new Date(timestamp)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

/** 把「旅行, 感想」这类输入解析成标签数组，中英文逗号都支持 */
export function parseTags(input: string): string[] {
  return input
    .split(/[,，、\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12)
}

/** 估算阅读时长（分钟），按每分钟 400 字 */
export function readingMinutes(text: string): number {
  const chars = countChars(text)
  if (chars === 0) return 1
  return Math.max(1, Math.round(chars / 400))
}
