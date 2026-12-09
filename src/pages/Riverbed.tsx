import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useStones } from '../hooks/useStones'
import { useCategories } from '../hooks/useCategories'
import { supabase } from '../lib/supabase'
import { filterKeywordsByType, keywordFontSize, keywordOpacity, type KeywordType } from '../utils/keywords'
import type { RiverbedData, ExportFormat, ExportScope, StoneRanking } from '../types'

type ViewMode = 'rankings' | 'keywords' | 'manage'

export default function Riverbed() {
  const { user } = useAuth()
  const { getRiverbedData } = useStones(user?.id)
  const { categories, fetchCategories, createCategory, updateCategory, deleteCategory, reorderCategories, mergeStones, setStoneCategory } = useCategories(user?.id)

  // --- 通用状态 ---
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year' | 'all'>('all')
  const [data, setData] = useState<RiverbedData | null>(null)
  // 首屏即加载态；后续切换时间范围时在事件里重新置为加载态
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('rankings')
  const navigate = useNavigate()

  // --- Tab A: 排行榜 ---
  const [groupByCategory, setGroupByCategory] = useState(false)

  // --- Tab B: 关键词 ---
  const [keywordType, setKeywordType] = useState<KeywordType>('all')

  // --- Tab C: 管理 ---
  const [showNewCategory, setShowNewCategory] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState('#6366f1')
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editingCatName, setEditingCatName] = useState('')
  const [mergeMode, setMergeMode] = useState(false)
  const [selectedStones, setSelectedStones] = useState<Set<string>>(new Set())
  const [mergeTarget, setMergeTarget] = useState('')
  const [categorizeTarget, setCategorizeTarget] = useState<string | null>(null)
  const [categorizeStones, setCategorizeStones] = useState<Set<string>>(new Set())
  const [exporting, setExporting] = useState(false)

  // --- 数据加载 ---
  const loadData = useCallback(async () => {
    if (!user?.id) return
    const [d] = await Promise.all([
      getRiverbedData(period),
      fetchCategories(),
    ])
    setData(d)
    setLoading(false)
  }, [period, user?.id, getRiverbedData, fetchCategories])

  useEffect(() => {
    let alive = true
    const run = async () => {
      // 鉴权还没就绪时不拉数据，避免闪一下「河床还空着」
      if (!user?.id) return
      const [d] = await Promise.all([
        getRiverbedData(period),
        fetchCategories(),
      ])
      if (!alive) return
      setData(d)
      setLoading(false)
    }
    void run()
    return () => {
      alive = false
    }
    // 只在时间范围 / 用户变化时重新拉取
  }, [period, user?.id, getRiverbedData, fetchCategories])

  // ============ 导出 ============
  const handleExport = async (format: ExportFormat, scope: ExportScope) => {
    try {
      setExporting(true)
      let exportData: unknown[] = []
      if (scope === 'all' || scope === 'stones') {
        const { data: stones } = await supabase.from('stones').select('*').eq('user_id', user?.id)
        exportData = [...exportData, ...(stones ?? [])]
      }
      if (scope === 'all') {
        const { data: books } = await supabase.from('books').select('*').eq('user_id', user?.id)
        exportData = [...exportData, ...(books ?? [])]
      }
      let content = ''
      let filename = ''
      const dateStr = new Date().toISOString().slice(0, 10)
      if (format === 'json') {
        content = JSON.stringify(exportData, null, 2)
        filename = `banshi-export-${dateStr}.json`
      } else if (format === 'csv') {
        if (exportData.length > 0) {
          const headers = Object.keys(exportData[0] as object)
          const rows = exportData.map((row) =>
            headers.map((h) => {
              const v = (row as Record<string, unknown>)[h]
              if (Array.isArray(v)) return `"${v.join(';')}"`
              if (typeof v === 'string') return `"${v.replace(/"/g, '""')}"`
              return String(v ?? '')
            }).join(',')
          )
          content = [headers.join(','), ...rows].join('\n')
        }
        filename = `banshi-export-${dateStr}.csv`
      } else if (format === 'markdown') {
        const stones = exportData.filter((d) => (d as { layer_6_core_stone?: string }).layer_6_core_stone)
        content = `# 搬石上山 — 数据导出\n\n导出时间：${dateStr}\n\n共 ${stones.length} 块石头\n\n---\n\n`
        stones.forEach((s: unknown, i: number) => {
          const st = s as { layer_6_core_stone: string; layer_1_fact: string; created_at: string }
          content += `## ${i + 1}. ${st.layer_6_core_stone}\n\n`
          content += `**日期**：${st.created_at?.slice(0, 10)}\n\n`
          content += `**事实**：${st.layer_1_fact?.slice(0, 200) || '无'}\n\n---\n\n`
        })
        filename = `banshi-export-${dateStr}.md`
      }
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = filename; a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      console.error('导出失败', e)
    } finally {
      setExporting(false)
    }
  }

  // ============ 关键词点击 ============
  const handleKeywordClick = (keyword: string) => {
    sessionStorage.setItem('stone_search', keyword)
    navigate('/stones')
  }

  // ============ 分类操作 ============
  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return
    await createCategory({ name: newCatName.trim(), color: newCatColor, sort_order: 0 })
    setNewCatName(''); setNewCatColor('#6366f1'); setShowNewCategory(false)
    await fetchCategories()
  }

  const handleEditCategory = async (id: string) => {
    if (!editingCatName.trim()) return
    await updateCategory(id, { name: editingCatName.trim() })
    setEditingCatId(null); setEditingCatName('')
    await fetchCategories()
  }

  const handleDeleteCategory = async (id: string) => {
    await deleteCategory(id)
    await fetchCategories()
    await loadData()
  }

  // ============ 合并操作 ============
  const toggleStoneSelection = (name: string) => {
    setSelectedStones((prev) => {
      const next = new Set(prev)
      if (next.has(name)) { next.delete(name) } else { next.add(name) }
      return next
    })
  }

  const handleMerge = async () => {
    const names = Array.from(selectedStones)
    if (names.length < 2 || !mergeTarget.trim()) return
    await mergeStones(names, mergeTarget.trim())
    setSelectedStones(new Set()); setMergeTarget(''); setMergeMode(false)
    await loadData()
  }

  // ============ 快速归类 ============
  const toggleCategorizeStone = (name: string) => {
    setCategorizeStones((prev) => {
      const next = new Set(prev)
      if (next.has(name)) { next.delete(name) } else { next.add(name) }
      return next
    })
  }

  const handleCategorize = async (categoryName: string) => {
    const names = Array.from(categorizeStones)
    if (names.length === 0) return
    await setStoneCategory(names, categoryName)
    setCategorizeStones(new Set()); setCategorizeTarget(null)
    await loadData()
  }

  // ============ 渲染 ============
  const maxCount = data?.rankings[0]?.count ?? 1

  // 按类别分组的排行榜
  const activeRankings: StoneRanking[] = groupByCategory
    ? (data?.categoryRankings.map((c) => ({ core_stone: c.category, count: c.count, percentage: c.percentage })) ?? [])
    : (data?.rankings ?? [])

  return (
    <div className="page-container py-6">
      <h1 className="text-2xl font-semibold mb-6">查看河床</h1>

      {/* 时间范围切换 */}
      <div className="flex gap-2 mb-6">
        {(['month', 'quarter', 'year', 'all'] as const).map((p) => (
          <button
            key={p}
            onClick={() => {
              if (p === period) return
              setLoading(true)
              setPeriod(p)
            }}
            className="btn btn-sm"
            style={{
              background: period === p ? 'var(--color-accent)' : 'var(--color-surface)',
              color: period === p ? 'var(--color-bg)' : 'var(--color-text)',
              border: period === p ? 'none' : '1px solid var(--color-border)',
            }}
          >
            {{ month: '近一月', quarter: '近三月', year: '近一年', all: '全部' }[p]}
          </button>
        ))}
      </div>

      {/* Tab 切换 */}
      <div className="flex gap-1 mb-6 p-1 rounded-lg" style={{ background: 'var(--color-border)' }}>
        {([
          ['rankings', '石头排行'],
          ['keywords', '关键词云'],
          ['manage', '分类与合并'],
        ] as [ViewMode, string][]).map(([mode, label]) => (
          <button
            key={mode}
            onClick={() => setViewMode(mode)}
            className="flex-1 py-2 rounded-md text-sm font-medium transition-colors"
            style={{
              background: viewMode === mode ? 'var(--color-surface)' : 'transparent',
              color: viewMode === mode ? 'var(--color-text)' : 'var(--color-text-muted)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-center py-12" style={{ color: 'var(--color-text-muted)' }}>加载中...</p>
      ) : !data || data.totalStones === 0 ? (
        <div className="text-center py-12">
          <p className="text-4xl mb-4">🏞️</p>
          <p style={{ color: 'var(--color-text-secondary)' }}>河床还空着，先去捞几块石头吧</p>
        </div>
      ) : (
        <>
          {/* ================================================================ */}
          {/* Tab A: 石头排行榜 */}
          {/* ================================================================ */}
          {viewMode === 'rankings' && (
            <>
              {/* 切换：按原名 / 按类别 */}
              <div className="flex items-center gap-3 mb-4">
                <span className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>分组方式：</span>
                <button
                  onClick={() => setGroupByCategory(false)}
                  className="btn btn-sm"
                  style={{
                    background: !groupByCategory ? 'var(--color-accent)' : 'var(--color-surface)',
                    color: !groupByCategory ? 'var(--color-bg)' : 'var(--color-text)',
                    border: !groupByCategory ? 'none' : '1px solid var(--color-border)',
                  }}
                >
                  按原名
                </button>
                <button
                  onClick={() => setGroupByCategory(true)}
                  className="btn btn-sm"
                  style={{
                    background: groupByCategory ? 'var(--color-accent)' : 'var(--color-surface)',
                    color: groupByCategory ? 'var(--color-bg)' : 'var(--color-text)',
                    border: groupByCategory ? 'none' : '1px solid var(--color-border)',
                  }}
                >
                  按类别
                </button>
              </div>

              {/* 排行榜 */}
              <div className="card mb-6">
                <h2 className="font-semibold mb-4">
                  {groupByCategory ? '分类排行榜' : '主石头排行榜'}
                  <span className="text-sm font-normal ml-2" style={{ color: 'var(--color-text-muted)' }}>
                    共 {data.totalStones} 块
                  </span>
                </h2>
                <div className="space-y-3">
                  {activeRankings.map((r) => (
                    <div key={r.core_stone}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium">{r.core_stone}</span>
                        <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                          {r.count} 次 · {r.percentage}%
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full" style={{ background: 'var(--color-border)' }}>
                        <div
                          className="h-3 rounded-full transition-all"
                          style={{
                            width: `${Math.max((r.count / maxCount) * 100, 3)}%`,
                            background: 'var(--color-accent)',
                            opacity: 0.7 + (r.count / maxCount) * 0.3,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 月度趋势 */}
              <div className="card mb-6">
                <h2 className="font-semibold mb-4">月度趋势</h2>
                {data.monthlyTrends.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--color-text-muted)' }}>暂无数据</p>
                ) : (
                  <>
                    <div className="flex items-end gap-1 h-32 mb-2">
                      {data.monthlyTrends.map((m) => {
                        const maxMonthly = Math.max(...data.monthlyTrends.map((t) => t.count), 1)
                        const height = (m.count / maxMonthly) * 100
                        return (
                          <div key={m.month} className="flex-1 flex flex-col items-center justify-end" title={`${m.month}: ${m.count} 块`}>
                            <div
                              className="w-full max-w-[40px] rounded-t transition-all"
                              style={{ height: `${Math.max(height, 3)}%`, background: 'var(--color-accent)', opacity: 0.8 }}
                            />
                          </div>
                        )
                      })}
                    </div>
                    <div className="flex gap-1">
                      {data.monthlyTrends.map((m) => (
                        <div key={m.month} className="flex-1 text-center">
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{m.month.slice(5)}</span>
                        </div>
                      ))}
                    </div>
                    {data.monthlyTrends.length >= 2 && (
                      <div className="mt-3 flex gap-4 text-sm" style={{ color: 'var(--color-text-secondary)' }}>
                        <span>本月：{data.monthlyTrends[data.monthlyTrends.length - 1]?.count ?? 0} 块</span>
                        <span>环比：{(() => {
                          const len = data.monthlyTrends.length
                          if (len < 2) return '—'
                          const cur = data.monthlyTrends[len - 1].count
                          const prev = data.monthlyTrends[len - 2].count
                          if (prev === 0) return cur > 0 ? '↑' : '—'
                          const change = Math.round(((cur - prev) / prev) * 100)
                          return change > 0 ? `↑ ${change}%` : change < 0 ? `↓ ${Math.abs(change)}%` : '持平'
                        })()}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}

          {/* ================================================================ */}
          {/* Tab B: 关键词云 */}
          {/* ================================================================ */}
          {viewMode === 'keywords' && (
            <div className="card mb-6">
              <h2 className="font-semibold mb-4">
                高频关键词
                <span className="text-sm font-normal ml-2" style={{ color: 'var(--color-text-muted)' }}>
                  {data.keywords.length} 个
                </span>
              </h2>

              {/* 类型筛选 */}
              <div className="flex gap-2 mb-4">
                {(['all', 'single', 'bigram', 'trigram'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setKeywordType(t)}
                    className="btn btn-sm"
                    style={{
                      background: keywordType === t ? 'var(--color-accent)' : 'var(--color-surface)',
                      color: keywordType === t ? 'var(--color-bg)' : 'var(--color-text)',
                      border: keywordType === t ? 'none' : '1px solid var(--color-border)',
                    }}
                  >
                    {{ all: '全部', single: '单字', bigram: '双字', trigram: '三字' }[t]}
                  </button>
                ))}
              </div>

              {/* 标签云 */}
              {(() => {
                const filtered = filterKeywordsByType(data.keywords, keywordType).slice(0, 60)
                if (filtered.length === 0) {
                  return <p className="text-sm py-8 text-center" style={{ color: 'var(--color-text-muted)' }}>暂无该类型关键词</p>
                }
                const localMax = filtered[0].count
                return (
                  <div className="flex flex-wrap gap-2 items-center justify-center py-4">
                    {filtered.map((kw) => {
                      const fontSize = keywordFontSize(kw.count, localMax, 13, 34)
                      const opacity = keywordOpacity(kw.count, localMax, 0.45, 1)
                      return (
                        <span
                          key={kw.word}
                          onClick={() => handleKeywordClick(kw.word)}
                          className="cursor-pointer px-1.5 py-0.5 rounded transition-all hover:scale-110 inline-block"
                          style={{
                            fontSize: `${fontSize}px`,
                            color: 'var(--color-accent)',
                            opacity,
                          }}
                          title={`"${kw.word}" 出现 ${kw.count} 次 — 点击筛选相关石头`}
                        >
                          {kw.word}
                        </span>
                      )
                    })}
                  </div>
                )
              })()}
            </div>
          )}

          {/* ================================================================ */}
          {/* Tab C: 分类管理 + 合并 + 快速归类 */}
          {/* ================================================================ */}
          {viewMode === 'manage' && (
            <>
              {/* ---- 分类管理 ---- */}
              <div className="card mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold">分类管理</h2>
                  <button onClick={() => setShowNewCategory(!showNewCategory)} className="btn btn-primary btn-sm">
                    {showNewCategory ? '取消' : '+ 新分类'}
                  </button>
                </div>

                {showNewCategory && (
                  <div className="flex items-center gap-2 mb-4 p-3 rounded-lg border" style={{ borderColor: 'var(--color-border)' }}>
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={(e) => setNewCatColor(e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer border-0 p-0"
                    />
                    <input
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="分类名称..."
                      className="flex-1"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && handleCreateCategory()}
                    />
                    <button onClick={handleCreateCategory} className="btn btn-primary btn-sm" disabled={!newCatName.trim()}>
                      添加
                    </button>
                  </div>
                )}

                {categories.length === 0 ? (
                  <p className="text-sm py-4 text-center" style={{ color: 'var(--color-text-muted)' }}>
                    还没有分类，创建一个吧
                  </p>
                ) : (
                  <div className="space-y-2">
                    {categories.map((cat) => (
                      <div key={cat.id} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: 'var(--color-bg)' }}>
                        <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                        {editingCatId === cat.id ? (
                          <>
                            <input
                              value={editingCatName}
                              onChange={(e) => setEditingCatName(e.target.value)}
                              className="flex-1 text-sm"
                              autoFocus
                              onKeyDown={(e) => e.key === 'Enter' && handleEditCategory(cat.id)}
                            />
                            <button onClick={() => handleEditCategory(cat.id)} className="btn btn-primary btn-sm">保存</button>
                            <button onClick={() => { setEditingCatId(null); setEditingCatName('') }} className="btn btn-secondary btn-sm">取消</button>
                          </>
                        ) : (
                          <>
                            <span className="flex-1 text-sm">{cat.name}</span>
                            <div className="flex gap-1">
                              <button
                                onClick={() => reorderCategories(cat.id, 'up')}
                                className="text-xs px-1.5 py-0.5 rounded border"
                                style={{ borderColor: 'var(--color-border)' }}
                                disabled={categories.indexOf(cat) === 0}
                              >↑</button>
                              <button
                                onClick={() => reorderCategories(cat.id, 'down')}
                                className="text-xs px-1.5 py-0.5 rounded border"
                                style={{ borderColor: 'var(--color-border)' }}
                                disabled={categories.indexOf(cat) === categories.length - 1}
                              >↓</button>
                              <button
                                onClick={() => { setEditingCatId(cat.id); setEditingCatName(cat.name) }}
                                className="btn btn-secondary btn-sm"
                              >编辑</button>
                              <button onClick={() => handleDeleteCategory(cat.id)} className="btn btn-danger btn-sm">删除</button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ---- 合并模式 ---- */}
              <div className="card mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold">合并相似石头</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                      {mergeMode ? '选择要合并的石头' : '将名字不同但含义相同的石头合并'}
                    </span>
                    <button
                      onClick={() => { setMergeMode(!mergeMode); setSelectedStones(new Set()); setMergeTarget('') }}
                      className="btn btn-sm"
                      style={{
                        background: mergeMode ? 'var(--color-accent)' : 'var(--color-surface)',
                        color: mergeMode ? 'var(--color-bg)' : 'var(--color-text)',
                        border: `1px solid var(--color-border)`,
                      }}
                    >
                      {mergeMode ? '退出合并模式' : '进入合并模式'}
                    </button>
                  </div>
                </div>

                {mergeMode && data.rankings.length > 0 && (
                  <>
                    <div className="space-y-1 mb-4 max-h-64 overflow-y-auto">
                      {data.rankings.map((r) => (
                        <label
                          key={r.core_stone}
                          className="flex items-center gap-2 p-2 rounded cursor-pointer hover:opacity-80"
                          style={{ background: selectedStones.has(r.core_stone) ? 'var(--color-border)' : 'transparent' }}
                        >
                          <input
                            type="checkbox"
                            checked={selectedStones.has(r.core_stone)}
                            onChange={() => toggleStoneSelection(r.core_stone)}
                            className="w-4 h-4"
                          />
                          <span className="text-sm flex-1">{r.core_stone}</span>
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{r.count} 次</span>
                        </label>
                      ))}
                    </div>

                    {selectedStones.size >= 2 && (
                      <div className="flex items-center gap-2 p-3 rounded-lg border" style={{ borderColor: 'var(--color-border)' }}>
                        <span className="text-sm flex-shrink-0">合并为：</span>
                        <input
                          value={mergeTarget}
                          onChange={(e) => setMergeTarget(e.target.value)}
                          placeholder="输入统一的名字..."
                          className="flex-1"
                          autoFocus
                        />
                        <button onClick={handleMerge} className="btn btn-primary btn-sm" disabled={!mergeTarget.trim()}>
                          合并 {selectedStones.size} 块
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* ---- 快速归类 ---- */}
              <div className="card mb-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold">快速归类</h2>
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                    勾选石头，一键归入某个分类
                  </span>
                </div>

                {categorizeTarget === null ? (
                  <>
                    <div className="space-y-1 mb-4 max-h-48 overflow-y-auto">
                      {data.rankings.map((r) => (
                        <label
                          key={r.core_stone}
                          className="flex items-center gap-2 p-2 rounded cursor-pointer hover:opacity-80"
                          style={{ background: categorizeStones.has(r.core_stone) ? 'var(--color-border)' : 'transparent' }}
                        >
                          <input
                            type="checkbox"
                            checked={categorizeStones.has(r.core_stone)}
                            onChange={() => toggleCategorizeStone(r.core_stone)}
                            className="w-4 h-4"
                          />
                          <span className="text-sm flex-1">{r.core_stone}</span>
                          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>{r.count} 次</span>
                        </label>
                      ))}
                    </div>
                    {categorizeStones.size > 0 && (
                      <button
                        onClick={() => setCategorizeTarget('selecting')}
                        className="btn btn-primary btn-sm"
                      >
                        将 {categorizeStones.size} 块石头归类到...
                      </button>
                    )}
                  </>
                ) : (
                  <div>
                    <p className="text-sm mb-3" style={{ color: 'var(--color-text-secondary)' }}>
                      已选 {categorizeStones.size} 块石头，选择目标分类：
                    </p>
                    <div className="space-y-2">
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          onClick={() => handleCategorize(cat.name)}
                          className="w-full flex items-center gap-2 p-2 rounded-lg text-left hover:opacity-80"
                          style={{ background: 'var(--color-bg)' }}
                        >
                          <span className="w-3 h-3 rounded-full" style={{ background: cat.color }} />
                          <span className="text-sm">{cat.name}</span>
                        </button>
                      ))}
                      <button
                        onClick={() => handleCategorize('')}
                        className="w-full flex items-center gap-2 p-2 rounded-lg text-left hover:opacity-80"
                        style={{ background: 'var(--color-bg)' }}
                      >
                        <span className="w-3 h-3 rounded-full" style={{ background: '#999' }} />
                        <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>清除分类</span>
                      </button>
                    </div>
                    <button
                      onClick={() => { setCategorizeTarget(null); setCategorizeStones(new Set()) }}
                      className="btn btn-secondary btn-sm mt-3"
                    >
                      取消
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ================================================================ */}
          {/* 导出数据（所有 Tab 都显示） */}
          {/* ================================================================ */}
          <div className="card">
            <h2 className="font-semibold mb-4">导出数据</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => handleExport('json', 'all')} className="btn btn-secondary btn-sm" disabled={exporting}>
                JSON
              </button>
              <button onClick={() => handleExport('csv', 'all')} className="btn btn-secondary btn-sm" disabled={exporting}>
                CSV
              </button>
              <button onClick={() => handleExport('markdown', 'stones')} className="btn btn-secondary btn-sm" disabled={exporting}>
                Markdown
              </button>
            </div>
            <p className="text-xs mt-2" style={{ color: 'var(--color-text-muted)' }}>
              数据包含时间信息，JSON/CSV 含全部字段，Markdown 仅导出石头摘要
            </p>
          </div>
        </>
      )}
    </div>
  )
}
