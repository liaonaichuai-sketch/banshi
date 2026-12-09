import { useCallback, useState } from 'react'
import { supabase } from '../lib/supabase'
import type {
  Book,
  BookCreate,
  BookUpdate,
  BookWithCount,
  Chapter,
  ChapterCreate,
  ChapterUpdate,
  ReadingProgress,
} from '../types'

/** 阅读进度的本地兜底键 */
const progressKey = (bookId: string) => `banshi_reading:${bookId}`

export function useBooks(userId: string | undefined) {
  const [books, setBooks] = useState<BookWithCount[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [loading, setLoading] = useState(false)

  // ============ 书籍 CRUD ============
  const fetchBooks = useCallback(async () => {
    if (!userId) return
    const uid = userId
    setLoading(true)
    try {
      // chapters(count) 一次拿到章节数，避免每张卡片单独查询
      const { data, error } = await supabase
        .from('books')
        .select('id,title,preface,tags,created_at,updated_at,chapters(count)')
        .eq('user_id', uid)
        .order('updated_at', { ascending: false })
      if (error) throw error

      const mapped = (data ?? []).map((row: unknown) => {
        const record = row as Book & { chapters?: { count: number }[] }
        return {
          id: record.id,
          user_id: uid,
          title: record.title,
          preface: record.preface ?? '',
          tags: record.tags ?? [],
          created_at: record.created_at,
          updated_at: record.updated_at,
          chapter_count: record.chapters?.[0]?.count ?? 0,
        } satisfies BookWithCount
      })
      setBooks(mapped)
    } finally {
      setLoading(false)
    }
  }, [userId])

  const createBook = async (data: BookCreate) => {
    if (!userId) return null
    const { data: result, error } = await supabase
      .from('books')
      .insert({ ...data, user_id: userId })
      .select()
      .single()
    if (error) throw error
    return result as Book
  }

  const updateBook = async (id: string, data: BookUpdate) => {
    const { error } = await supabase.from('books').update(data).eq('id', id)
    if (error) throw error
  }

  const deleteBook = async (id: string) => {
    const { error } = await supabase.from('books').delete().eq('id', id)
    if (error) throw error
    setBooks((prev) => prev.filter((book) => book.id !== id))
  }

  const getBook = async (id: string): Promise<Book | null> => {
    const { data, error } = await supabase.from('books').select().eq('id', id).single()
    if (error) return null
    return data as Book
  }

  // ============ 章节 CRUD ============
  const fetchChapters = useCallback(async (bookId: string) => {
    const { data, error } = await supabase
      .from('chapters')
      .select('*')
      .eq('book_id', bookId)
      .order('sort_order', { ascending: true })
    if (error) throw error
    const list = (data ?? []) as Chapter[]
    setChapters(list)
    return list
  }, [])

  const createChapter = async (bookId: string, data: ChapterCreate) => {
    if (!userId) return null
    const { data: result, error } = await supabase
      .from('chapters')
      .insert({ ...data, book_id: bookId, user_id: userId })
      .select()
      .single()
    if (error) throw error
    return result as Chapter
  }

  const updateChapter = async (id: string, data: ChapterUpdate) => {
    const { error } = await supabase.from('chapters').update(data).eq('id', id)
    if (error) throw error
  }

  const deleteChapter = async (id: string) => {
    const { error } = await supabase.from('chapters').delete().eq('id', id)
    if (error) throw error
    setChapters((prev) => prev.filter((chapter) => chapter.id !== id))
  }

  /**
   * 上移/下移一章。
   * 原实现只交换两行的 sort_order，若两行 sort_order 相同就永远换不动；
   * 这里先在本地把整本顺序重排成 0..n-1，再只把真正变化的行写回。
   */
  const moveChapter = async (bookId: string, chapterId: string, direction: 'up' | 'down') => {
    const index = chapters.findIndex((chapter) => chapter.id === chapterId)
    if (index === -1) return
    const target = direction === 'up' ? index - 1 : index + 1
    if (target < 0 || target >= chapters.length) return

    const next = [...chapters]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    const normalized = next.map((chapter, order) => ({ ...chapter, sort_order: order }))

    setChapters(normalized)

    const changed = normalized.filter(
      (chapter, order) =>
        chapters[order]?.id !== chapter.id || chapters[order]?.sort_order !== chapter.sort_order,
    )
    try {
      await Promise.all(
        changed.map((chapter) =>
          supabase.from('chapters').update({ sort_order: chapter.sort_order }).eq('id', chapter.id),
        ),
      )
    } catch {
      // 写回失败则以服务端为准重排，避免本地顺序和数据库不一致
      await fetchChapters(bookId)
      throw new Error('调整顺序失败')
    }
  }

  // ============ 图片上传 ============
  const uploadImage = async (file: File): Promise<string | null> => {
    if (!userId) return null
    const ext = file.name.split('.').pop() ?? 'jpg'
    const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
    const { error } = await supabase.storage
      .from('book-images')
      .upload(fileName, file, { upsert: false })
    if (error) {
      console.error('图片上传失败', error)
      return null
    }
    const { data: urlData } = supabase.storage.from('book-images').getPublicUrl(fileName)
    return urlData.publicUrl
  }

  const deleteImage = async (url: string) => {
    const bucketPrefix = 'book-images/'
    const index = url.indexOf(bucketPrefix)
    if (index === -1) return
    const path = url.slice(index + bucketPrefix.length)
    await supabase.storage.from('book-images').remove([path])
  }

  // ============ 阅读进度 ============
  /**
   * 读取进度。表不存在（未执行 004 迁移）时静默降级到 localStorage。
   */
  const getReadingProgress = useCallback(async (bookId: string): Promise<ReadingProgress | null> => {
    try {
      const { data, error } = await supabase
        .from('reading_progress')
        .select('*')
        .eq('book_id', bookId)
        .maybeSingle()
      if (error) throw error
      if (data) {
        const progress = data as ReadingProgress
        try {
          localStorage.setItem(progressKey(bookId), JSON.stringify(progress))
        } catch {
          // 忽略
        }
        return progress
      }
    } catch {
      // 表不存在或网络异常 → 走本地
    }
    try {
      const raw = localStorage.getItem(progressKey(bookId))
      return raw ? (JSON.parse(raw) as ReadingProgress) : null
    } catch {
      return null
    }
  }, [])

  /**
   * 保存进度。先写本地（保证立即可用），再尽量同步到云端。
   * 全程不抛错：进度同步失败不该打扰阅读。
   */
  const saveReadingProgress = async (bookId: string, chapterId: string, scrollRatio: number) => {
    const ratio = Math.min(1, Math.max(0, scrollRatio))
    const payload: ReadingProgress = {
      book_id: bookId,
      chapter_id: chapterId,
      scroll_ratio: ratio,
      updated_at: new Date().toISOString(),
    }
    try {
      localStorage.setItem(progressKey(bookId), JSON.stringify(payload))
    } catch {
      // 忽略
    }
    if (!userId) return
    try {
      await supabase.from('reading_progress').upsert(
        { user_id: userId, book_id: bookId, chapter_id: chapterId, scroll_ratio: ratio },
        { onConflict: 'user_id,book_id' },
      )
    } catch {
      // 未建表或离线：本地进度仍然有效
    }
  }

  return {
    books,
    chapters,
    loading,
    fetchBooks,
    createBook,
    updateBook,
    deleteBook,
    getBook,
    fetchChapters,
    createChapter,
    updateChapter,
    deleteChapter,
    moveChapter,
    uploadImage,
    deleteImage,
    getReadingProgress,
    saveReadingProgress,
  }
}
