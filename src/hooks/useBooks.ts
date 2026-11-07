import { useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import type { Book, BookCreate, BookUpdate, Chapter, ChapterCreate, ChapterUpdate } from '../types'

export function useBooks(userId: string | undefined) {
  const [books, setBooks] = useState<Book[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [loading, setLoading] = useState(false)

  // ============ 书籍 CRUD ============
  const fetchBooks = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    const { data } = await supabase
      .from('books')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    setBooks((data ?? []) as Book[])
    setLoading(false)
  }, [userId])

  const createBook = async (data: BookCreate) => {
    if (!userId) return null
    const { data: result, error } = await supabase
      .from('books')
      .insert({ ...data, user_id: userId })
      .select()
      .single()
    if (error) throw error
    setBooks((prev) => [result as Book, ...prev])
    return result as Book
  }

  const updateBook = async (id: string, data: BookUpdate) => {
    const { error } = await supabase.from('books').update(data).eq('id', id)
    if (error) throw error
  }

  const deleteBook = async (id: string) => {
    const { error } = await supabase.from('books').delete().eq('id', id)
    if (error) throw error
    setBooks((prev) => prev.filter((b) => b.id !== id))
  }

  const getBook = async (id: string): Promise<Book | null> => {
    const { data, error } = await supabase.from('books').select().eq('id', id).single()
    if (error) return null
    return data as Book
  }

  // ============ 章节 CRUD ============
  const fetchChapters = useCallback(async (bookId: string) => {
    const { data } = await supabase
      .from('chapters')
      .select('*')
      .eq('book_id', bookId)
      .order('sort_order', { ascending: true })
    setChapters((data ?? []) as Chapter[])
    return (data ?? []) as Chapter[]
  }, [])

  const createChapter = async (bookId: string, data: ChapterCreate) => {
    if (!userId) return null
    // 自动计算排序序号
    const { data: existing } = await supabase
      .from('chapters')
      .select('sort_order')
      .eq('book_id', bookId)
      .order('sort_order', { ascending: false })
      .limit(1)
    const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1

    const { data: result, error } = await supabase
      .from('chapters')
      .insert({ ...data, book_id: bookId, user_id: userId, sort_order: nextOrder })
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
    setChapters((prev) => prev.filter((c) => c.id !== id))
  }

  const getChapter = async (id: string): Promise<Chapter | null> => {
    const { data, error } = await supabase.from('chapters').select().eq('id', id).single()
    if (error) return null
    return data as Chapter
  }

  // 调整章节顺序（上移/下移）
  const reorderChapters = async (bookId: string, chapterId: string, direction: 'up' | 'down') => {
    const list = [...chapters]
    const idx = list.findIndex((c) => c.id === chapterId)
    if (idx === -1) return
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === list.length - 1) return

    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    const a = list[idx]
    const b = list[swapIdx]

    await supabase.from('chapters').update({ sort_order: b.sort_order }).eq('id', a.id)
    await supabase.from('chapters').update({ sort_order: a.sort_order }).eq('id', b.id)

    // 刷新
    await fetchChapters(bookId)
  }

  // ============ 图片上传 ============
  const uploadImage = async (file: File): Promise<string | null> => {
    if (!userId) return null
    const ext = file.name.split('.').pop()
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
    // 从 URL 中提取路径
    const bucketPrefix = 'book-images/'
    const idx = url.indexOf(bucketPrefix)
    if (idx === -1) return
    const path = url.slice(idx + bucketPrefix.length)
    await supabase.storage.from('book-images').remove([path])
  }

  return {
    books, chapters, loading,
    fetchBooks, createBook, updateBook, deleteBook, getBook,
    fetchChapters, createChapter, updateChapter, deleteChapter, getChapter,
    reorderChapters,
    uploadImage, deleteImage,
  }
}
