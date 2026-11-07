// 中文关键词提取 — 纯 JS 实现，无外部依赖

// 中文停用词
const STOP_WORDS = new Set([
  // 结构助词
  '的', '了', '是', '我', '在', '有', '不', '这', '也', '就', '都',
  '还', '要', '会', '和', '与', '或', '而', '但', '且', '及', '之',
  '着', '过', '被', '把', '让', '给', '对', '从', '到', '以', '为',
  '所', '能', '将', '向', '吧', '吗', '呢', '啊', '嘛', '哦', '嗯',
  // 代词
  '你', '他', '她', '它', '们', '那', '哪', '谁', '什', '么', '怎',
  '样', '些', '各', '每', '自', '己', '别', '其', '此', '该',
  // 高频副词/虚词
  '很', '太', '非', '常', '比', '较', '可', '以', '没', '有',
  '因', '为', '所', '以', '如', '果', '虽', '然', '而', '且',
  '然', '后', '但', '是', '一', '个', '一', '种',
  // 数词/量词
  '个', '种', '次', '些', '点', '件', '天', '年', '月', '日',
  // 补充
  '觉', '得', '知', '道', '想', '说', '看', '做', '来', '去',
  '上', '下', '里', '外', '中', '前', '后', '大', '小', '多',
  '少', '真', '假', '好', '坏', '已', '经', '应', '该', '当',
  '时', '候', '现', '今', '明', '昨',
])

/**
 * 从石头数组中提取关键词
 * @param stones - 石头数组（需要包含全部6层文本字段）
 * @param minCount - 最低出现次数，默认 2
 * @returns 按频率降序排列的关键词列表
 */
export function extractKeywords(
  stones: Array<{
    layer_1_fact: string
    layer_2_reaction: string
    layer_3_want: string
    layer_4_fear: string
    layer_5_rationalization: string
    layer_6_core_stone: string
  }>,
  minCount: number = 2,
): { word: string; count: number }[] {
  // 合并所有石头文本
  const allText = stones
    .map((s) =>
      [
        s.layer_1_fact,
        s.layer_2_reaction,
        s.layer_3_want,
        s.layer_4_fear,
        s.layer_5_rationalization,
        s.layer_6_core_stone,
      ].join(' ')
    )
    .join(' ')

  const countMap = new Map<string, number>()

  // 单字统计
  for (const ch of allText) {
    if (isMeaningfulChar(ch) && !STOP_WORDS.has(ch)) {
      countMap.set(ch, (countMap.get(ch) || 0) + 1)
    }
  }

  // 双字组合 (2-gram)
  for (let i = 0; i < allText.length - 1; i++) {
    const bigram = allText.slice(i, i + 2)
    if (isMeaningfulNGram(bigram)) {
      countMap.set(bigram, (countMap.get(bigram) || 0) + 1)
    }
  }

  // 三字组合 (3-gram)
  for (let i = 0; i < allText.length - 2; i++) {
    const trigram = allText.slice(i, i + 3)
    if (isMeaningfulNGram(trigram)) {
      countMap.set(trigram, (countMap.get(trigram) || 0) + 1)
    }
  }

  // 过滤 + 排序
  return Array.from(countMap.entries())
    .filter(([, count]) => count >= minCount)
    .sort((a, b) => b[1] - a[1])
    .map(([word, count]) => ({ word, count }))
}

// 有意义的字符：中文字符、标点之外的
function isMeaningfulChar(ch: string): boolean {
  // 匹配中文字符
  return /[一-鿿]/.test(ch)
}

// n-gram 是否有效：不含空格、标点、纯数字
function isMeaningfulNGram(ngram: string): boolean {
  // 必须全部是中文
  for (const ch of ngram) {
    if (!/[一-鿿]/.test(ch)) return false
  }
  // 不能包含停用词组合
  if (STOP_WORDS.has(ngram)) return false
  return true
}

/** 给词云用的字号映射 */
export function keywordFontSize(
  count: number,
  maxCount: number,
  minSize: number = 12,
  maxSize: number = 36,
): number {
  if (maxCount <= 1) return minSize
  return Math.round(minSize + ((count - 1) / (maxCount - 1)) * (maxSize - minSize))
}

/** 给词云用的透明度映射 */
export function keywordOpacity(
  count: number,
  maxCount: number,
  minOpacity: number = 0.4,
  maxOpacity: number = 1,
): number {
  if (maxCount <= 1) return minOpacity
  return Math.round((minOpacity + ((count - 1) / (maxCount - 1)) * (maxOpacity - minOpacity)) * 100) / 100
}

/** 按类型筛选关键词 */
export type KeywordType = 'single' | 'bigram' | 'trigram' | 'all'

export function filterKeywordsByType(
  keywords: { word: string; count: number }[],
  type: KeywordType,
) {
  return keywords.filter(({ word }) => {
    if (type === 'single') return word.length === 1
    if (type === 'bigram') return word.length === 2
    if (type === 'trigram') return word.length === 3
    return true
  })
}
