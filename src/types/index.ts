// ============ 用户 ============
export interface User {
  id: string
  email: string
  nickname: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

// ============ 石头 ============
export interface Stone {
  id: string
  user_id: string
  layer_1_fact: string
  layer_2_reaction: string
  layer_3_want: string
  layer_4_fear: string
  layer_5_rationalization: string
  layer_6_core_stone: string
  next_time_action: string
  tags: string[]
  mood_score: number | null
  source: 'full_flow' | 'quick_note_converted'
  category: string | null
  created_at: string
  updated_at: string
}

export type StoneCreate = Omit<Stone, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'category'> & { category?: string | null }
export type StoneUpdate = Partial<StoneCreate>

// 六步流程的草稿（存 localStorage）
export interface StoneDraft {
  layer_1_fact: string
  layer_2_reaction: string
  layer_3_want: string
  layer_4_fear: string
  layer_5_rationalization: string
  layer_6_core_stone: string
  current_step: number // 0-5
}

// ============ 快速记录 ============
export interface QuickNote {
  id: string
  user_id: string
  content: string
  converted_to_stone_id: string | null
  is_converted: boolean
  created_at: string
}

// ============ 书籍 & 章节 ============
export interface Book {
  id: string
  user_id: string
  title: string
  preface: string
  tags: string[]
  created_at: string
  updated_at: string
}

export type BookCreate = Omit<Book, 'id' | 'user_id' | 'created_at' | 'updated_at'>
export type BookUpdate = Partial<BookCreate>

export interface Chapter {
  id: string
  book_id: string
  user_id: string
  title: string
  content: string
  images: string[]
  sort_order: number
  tags: string[]
  created_at: string
  updated_at: string
}

export type ChapterCreate = Omit<Chapter, 'id' | 'user_id' | 'book_id' | 'created_at' | 'updated_at'>
export type ChapterUpdate = Partial<ChapterCreate>

/** 书籍列表用：附带章节数量，避免每张卡片单独查询 */
export interface BookWithCount extends Book {
  chapter_count: number
}

/**
 * 阅读进度。
 * 若 Supabase 尚未执行 004 迁移，读取失败时自动降级到 localStorage。
 */
export interface ReadingProgress {
  id?: string
  user_id?: string
  book_id: string
  chapter_id: string | null
  /** 0 ~ 1 的滚动比例 */
  scroll_ratio: number
  updated_at: string
}

// ============ 河床统计 ============
export interface StoneRanking {
  core_stone: string
  count: number
  percentage: number
}

export interface CategoryRanking {
  category: string
  count: number
  percentage: number
}

export interface KeywordItem {
  word: string
  count: number
}

export interface MonthlyTrend {
  month: string // '2024-06'
  count: number
  avg_mood: number | null
}

export interface RiverbedData {
  rankings: StoneRanking[]
  categoryRankings: CategoryRanking[]
  keywords: KeywordItem[]
  monthlyTrends: MonthlyTrend[]
  totalStones: number
  periodStart: string
  periodEnd: string
}

// ============ 石头分类 ============
export interface StoneCategory {
  id: string
  user_id: string
  name: string
  color: string
  sort_order: number
  created_at: string
}

export type StoneCategoryCreate = Omit<StoneCategory, 'id' | 'user_id' | 'created_at'>
export type StoneCategoryUpdate = Partial<StoneCategoryCreate>

// ============ AI 分类建议 ============
export interface AIMergeSuggestion {
  groupName: string
  stoneNames: string[]
  reason: string
}

export interface AICategorySuggestion {
  categoryName: string
  stoneNames: string[]
  reason: string
}

// ============ 导出 ============
export type ExportFormat = 'json' | 'csv' | 'markdown'
export type ExportScope = 'all' | 'stones'

// ============ 筛选 ============
export interface StoneFilters {
  search: string
  timeRange: 'month' | 'quarter' | 'year' | 'all' | 'custom'
  customStart?: string
  customEnd?: string
  coreStones: string[]
  tags: string[]
  sort: 'newest' | 'oldest'
}

// 六步流程的步骤定义
// 标题、方法说明与例子均取自《人选天选论》第二章「道痕」六层原文
export const STONE_STEPS = [
  {
    index: 0,
    key: 'layer_1_fact' as const,
    title: '第一层·事实',
    hint: '先只写发生了什么，不许解释，不许评价，不许抒情。这一层的作用，是把石头所在的位置先圈出来。很多人一上来就写道理，那样很容易把石头盖住。',
    examples: [
      '今天他说我变了',
      '今天我看到别人赚钱很快',
      '今天我本来想回消息，后来没回',
      '今天我看到一个人炫耀，我心里很不舒服',
    ],
    placeholder: '先只写发生了什么……',
  },
  {
    index: 1,
    key: 'layer_2_reaction' as const,
    title: '第二层·第一反应',
    hint: '写你当时最直接的感觉，不是正确答案，是第一反应。这一层很重要，因为第一反应，往往最接近石头。',
    examples: [
      '我当时很想反驳',
      '我很酸',
      '我有点怕',
      '我突然很想证明自己',
      '我一下子想逃',
    ],
    placeholder: '写你当时最直接的感觉……',
  },
  {
    index: 2,
    key: 'layer_3_want' as const,
    title: '第三层·我想得到什么，这一步，是找贪婪',
    hint: '你必须逼自己回答一句：如果我顺着这股劲往前走，我到底想得到什么。注意，不要写大词，不要写“尊严”“幸福”“意义”，要写具体的。这一步一写，贪婪通常就出来了。',
    examples: [
      '我想让他承认我没错',
      '我想比那个人强',
      '我想让别人高看我',
      '我想保住这段关系',
      '我想拿到这个机会',
      '我想确认自己不是失败者',
    ],
    placeholder: '如果我顺着这股劲往前走，我到底想得到什么……',
  },
  {
    index: 3,
    key: 'layer_4_fear' as const,
    title: '第四层·我在害怕什么',
    hint: '这一步，是找恐惧。同样也不能写空话。要写最丑、最小、最直接的那个怕。这一步特别重要，因为很多人只会写想得到什么，不会写自己在怕什么，可真正让人缩手的，往往是这里。',
    examples: [
      '我怕被看不起',
      '我怕我其实没那么厉害',
      '我怕失去他',
      '我怕我选错了',
      '我怕承认以后自己很蠢',
      '我怕我其实一直在骗自己',
    ],
    placeholder: '写最丑、最小、最直接的那个怕……',
  },
  {
    index: 4,
    key: 'layer_5_rationalization' as const,
    title: '第五层·我给自己找了什么理由',
    hint: '这一步是最关键的，这是找水面的波纹。你要问自己：为了让自己舒服一点，我给这件事找了哪些解释。这一层，写的是：你是怎么自洽的。很多人日记写到第三层就停了。所以永远摸不到石头。因为真正的石头，往往藏在你最会讲的那些理由后面。',
    examples: [
      '我不是嫉妒，我只是客观分析',
      '我不是害怕，我只是再等等',
      '我不是不想要，我只是看得更远',
      '我不是生气，我只是觉得不值得',
      '我不是想证明自己，我只是说句公道话',
    ],
    placeholder: '为了让自己舒服一点，我给这件事找了哪些解释……',
  },
  {
    index: 5,
    key: 'layer_6_core_stone' as const,
    title: '第六层·今天捞出来的石头是什么',
    hint: '最后只允许写一句定论：今天我捞出来的石头是：______。只写一个主石头，不要又贪又怕写一堆。这一步非常关键。因为它逼你从一堆水面，落到一块石头。',
    examples: [
      '今天主石头是：怕被看轻',
      '今天主石头是：想证明自己更强',
      '今天主石头是：怕失去关系',
      '今天主石头是：想要确定性',
      '今天主石头是：怕承认自己错了',
    ],
    placeholder: '今天我捞出来的石头是：',
  },
]
