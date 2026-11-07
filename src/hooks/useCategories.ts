import { useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import type { StoneCategory, StoneCategoryCreate, StoneCategoryUpdate } from '../types'

export function useCategories(userId: string | undefined) {
  const [categories, setCategories] = useState<StoneCategory[]>([])
  const [loading, setLoading] = useState(false)

  // ============ 分类 CRUD ============
  const fetchCategories = useCallback(async () => {
    if (!userId) return []
    setLoading(true)
    const { data } = await supabase
      .from('stone_categories')
      .select('*')
      .eq('user_id', userId)
      .order('sort_order', { ascending: true })
    setCategories((data ?? []) as StoneCategory[])
    setLoading(false)
    return (data ?? []) as StoneCategory[]
  }, [userId])

  const createCategory = async (data: StoneCategoryCreate) => {
    if (!userId) return null
    // 自动计算排序序号
    const maxOrder = Math.max(0, ...categories.map((c) => c.sort_order))
    const { data: result, error } = await supabase
      .from('stone_categories')
      .insert({ ...data, user_id: userId, sort_order: maxOrder + 1 })
      .select()
      .single()
    if (error) throw error
    setCategories((prev) => [...prev, result as StoneCategory])
    return result as StoneCategory
  }

  const updateCategory = async (id: string, data: StoneCategoryUpdate) => {
    const { error } = await supabase.from('stone_categories').update(data).eq('id', id)
    if (error) throw error
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...data } : c)))
  }

  const deleteCategory = async (id: string) => {
    const { error } = await supabase.from('stone_categories').delete().eq('id', id)
    if (error) throw error
    // 清除所有使用此分类的石头的 category
    const cat = categories.find((c) => c.id === id)
    if (cat) {
      await supabase
        .from('stones')
        .update({ category: null })
        .eq('user_id', userId)
        .eq('category', cat.name)
    }
    setCategories((prev) => prev.filter((c) => c.id !== id))
  }

  // 调整分类排序
  const reorderCategories = async (categoryId: string, direction: 'up' | 'down') => {
    const list = [...categories]
    const idx = list.findIndex((c) => c.id === categoryId)
    if (idx === -1) return
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === list.length - 1) return

    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    const a = list[idx]
    const b = list[swapIdx]

    await supabase.from('stone_categories').update({ sort_order: b.sort_order }).eq('id', a.id)
    await supabase.from('stone_categories').update({ sort_order: a.sort_order }).eq('id', b.id)

    await fetchCategories()
  }

  // ============ 批量合并石头 ============
  const mergeStones = async (fromNames: string[], toName: string) => {
    if (!userId || fromNames.length === 0) return
    const { error } = await supabase
      .from('stones')
      .update({ layer_6_core_stone: toName })
      .eq('user_id', userId)
      .in('layer_6_core_stone', fromNames)
    if (error) throw error
  }

  // ============ 批量设置分类 ============
  const setStoneCategory = async (stoneNames: string[], categoryName: string | null) => {
    if (!userId || stoneNames.length === 0) return
    const { error } = await supabase
      .from('stones')
      .update({ category: categoryName })
      .eq('user_id', userId)
      .in('layer_6_core_stone', stoneNames)
    if (error) throw error
  }

  return {
    categories, loading,
    fetchCategories, createCategory, updateCategory, deleteCategory,
    reorderCategories,
    mergeStones, setStoneCategory,
  }
}
