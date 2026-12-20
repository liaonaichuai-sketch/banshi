import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useStones } from '../hooks/useStones'
import { useQuickNotes } from '../hooks/useQuickNotes'
import { STONE_STEPS, type StoneDraft } from '../types'

const EMPTY_DRAFT: StoneDraft = {
  layer_1_fact: '',
  layer_2_reaction: '',
  layer_3_want: '',
  layer_4_fear: '',
  layer_5_rationalization: '',
  layer_6_core_stone: '',
  current_step: 0,
}

export default function NewStone() {
  const { user } = useAuth()
  const { createStone, updateStone, getCoreStones } = useStones(user?.id)
  const { convertToStone } = useQuickNotes(user?.id)
  const navigate = useNavigate()

  const [draft, setDraft] = useState<StoneDraft>(() => {
    const saved = localStorage.getItem('stone_draft')
    return saved ? JSON.parse(saved) : { ...EMPTY_DRAFT }
  })

  const [saving, setSaving] = useState(false)
  const [existingStones, setExistingStones] = useState<string[]>([])

  // 完成后的弹窗
  const [showNextTimeModal, setShowNextTimeModal] = useState(false)
  const [nextTimeText, setNextTimeText] = useState('')
  const [savedStoneId, setSavedStoneId] = useState<string | null>(null)

  const step = STONE_STEPS[draft.current_step]

  // 加载已有主石头列表（第六步时用）
  useEffect(() => {
    if (draft.current_step === 5 && user?.id) {
      getCoreStones().then((list) => setExistingStones(list.map((s) => s.name)))
    }
  }, [draft.current_step, user?.id, getCoreStones])

  // 每次 draft 变化就存 localStorage
  useEffect(() => {
    localStorage.setItem('stone_draft', JSON.stringify(draft))
  }, [draft])

  const setField = (value: string) => {
    setDraft((prev) => ({ ...prev, [step.key]: value }))
  }

  const goNext = () => {
    if (draft.current_step < 5) {
      setDraft((prev) => ({ ...prev, current_step: prev.current_step + 1 }))
    }
  }

  const goPrev = () => {
    if (draft.current_step > 0) {
      setDraft((prev) => ({ ...prev, current_step: prev.current_step - 1 }))
    }
  }

  const handleSave = async () => {
    if (!draft.layer_6_core_stone.trim()) return

    setSaving(true)
    try {
      const stone = await createStone({
        layer_1_fact: draft.layer_1_fact,
        layer_2_reaction: draft.layer_2_reaction,
        layer_3_want: draft.layer_3_want,
        layer_4_fear: draft.layer_4_fear,
        layer_5_rationalization: draft.layer_5_rationalization,
        layer_6_core_stone: draft.layer_6_core_stone,
        next_time_action: '',
        tags: [],
        mood_score: null,
        source: 'full_flow',
      })

      // 如果是从快速记录转换来的，关联
      const noteId = sessionStorage.getItem('convert_note_id')
      if (noteId && stone) {
        await convertToStone(noteId, stone.id)
        sessionStorage.removeItem('convert_note_id')
      }

      // 不直接跳转，先弹出"下次怎么做"弹窗
      if (stone) {
        setSavedStoneId(stone.id)
        setShowNextTimeModal(true)
      }
    } catch (e) {
      console.error('保存失败', e)
    } finally {
      setSaving(false)
    }
  }

  const handleNextTimeSave = async (skip: boolean) => {
    if (!skip && nextTimeText.trim() && savedStoneId) {
      await updateStone(savedStoneId, { next_time_action: nextTimeText.trim() })
    }
    // 清除草稿并返回首页
    localStorage.removeItem('stone_draft')
    navigate('/')
  }

  const progressPct = Math.round(((draft.current_step + 1) / 6) * 100)

  return (
    <div className="page-container py-6">
      {/* 顶部导航 */}
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigate('/')} className="text-sm underline" style={{ color: 'var(--color-text-muted)' }}>
          ← 返回
        </button>
        <span className="text-sm" style={{ color: 'var(--color-text-muted)' }}>
          步骤 {draft.current_step + 1}/6
        </span>
      </div>

      {/* 进度条 */}
      <div className="w-full h-1 rounded-full mb-8" style={{ background: 'var(--color-border)' }}>
        <div
          className="h-1 rounded-full transition-all duration-300"
          style={{ width: `${progressPct}%`, background: 'var(--color-accent)' }}
        />
      </div>

      {/* 步骤内容 */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-2">{step.title}</h2>
        <p className="mb-4" style={{ color: 'var(--color-text-secondary)' }}>
          {step.hint}
        </p>

        {/* 书里的例子，全部保留 */}
        <div
          className="mb-6 p-4 rounded-lg border"
          style={{ borderColor: 'var(--color-border)', background: 'var(--color-surface)' }}
        >
          <p className="text-xs mb-2" style={{ color: 'var(--color-text-muted)' }}>
            比如：
          </p>
          <ul className="space-y-1 text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
            {step.examples.map((example) => (
              <li key={example}>“{example}”</li>
            ))}
          </ul>
        </div>

        <textarea
          value={draft[step.key]}
          onChange={(e) => setField(e.target.value)}
          placeholder={step.placeholder}
          className="w-full"
          style={{ minHeight: 180, fontSize: 16 }}
          autoFocus
        />

        {/* 第六步：显示已有的类似石头 */}
        {draft.current_step === 5 && existingStones.length > 0 && draft.layer_6_core_stone && (
          <div className="mt-4 p-3 rounded-lg border" style={{ borderColor: 'var(--color-border)' }}>
            <p className="text-xs mb-2" style={{ color: 'var(--color-text-muted)' }}>
              你以前捞过类似的石头：
            </p>
            <div className="flex flex-wrap gap-1.5">
              {existingStones
                .filter((s) => s.includes(draft.layer_6_core_stone) || draft.layer_6_core_stone.includes(s))
                .slice(0, 8)
                .map((s) => (
                  <span
                    key={s}
                    className="px-2 py-1 rounded-full text-xs cursor-pointer border"
                    style={{ borderColor: 'var(--color-border)' }}
                    onClick={() => setField(s)}
                  >
                    {s}
                  </span>
                ))}
            </div>
          </div>
        )}

        <div className="text-right mt-2">
          <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            {draft[step.key].length} 字
          </span>
        </div>
      </div>

      {/* 步骤指示器 */}
      <div className="flex justify-center gap-2 mb-6">
        {STONE_STEPS.map((s) => (
          <div
            key={s.index}
            className="w-2 h-2 rounded-full transition-colors"
            style={{
              background:
                s.index === draft.current_step
                  ? 'var(--color-accent)'
                  : s.index < draft.current_step
                    ? 'var(--color-text-secondary)'
                    : 'var(--color-border)',
            }}
          />
        ))}
      </div>

      {/* 底部按钮 */}
      <div className="flex gap-3">
        {draft.current_step > 0 && (
          <button onClick={goPrev} className="btn btn-secondary flex-1">
            ← 上一步
          </button>
        )}

        {draft.current_step < 5 ? (
          <button onClick={goNext} className="btn btn-primary flex-1">
            下一步 →
          </button>
        ) : (
          <button
            onClick={handleSave}
            className="btn btn-primary flex-1"
            disabled={!draft.layer_6_core_stone.trim() || saving}
          >
            {saving ? '保存中...' : '🎉 捞出这块石头'}
          </button>
        )}
      </div>

      {/* 完成弹窗：下次怎么做 */}
      {showNextTimeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => handleNextTimeSave(true)} />
          <div className="relative rounded-xl p-6 w-full max-w-md shadow-lg" style={{ background: 'var(--color-surface)' }}>
            <div className="text-center mb-4">
              <span className="text-4xl">🪨</span>
            </div>
            <h3 className="text-lg font-semibold mb-2 text-center">石头捞出来了</h3>
            <p className="text-sm mb-1 text-center" style={{ color: 'var(--color-text-secondary)' }}>
              如果明天再遇到同样的事，我准备怎么选？
            </p>
            <p className="text-xs mb-4 text-center" style={{ color: 'var(--color-text-muted)' }}>
              前六句是在看石头，第七句，才开始接近模拟人选。
            </p>
            <textarea
              value={nextTimeText}
              onChange={(e) => setNextTimeText(e.target.value)}
              placeholder="写下来，下次就能更快地搬开它..."
              style={{ minHeight: 100 }}
              autoFocus
            />
            <p className="text-xs mt-1 mb-4" style={{ color: 'var(--color-text-muted)' }}>
              可以不填，直接跳过
            </p>
            <div className="flex gap-3">
              <button onClick={() => handleNextTimeSave(true)} className="btn btn-secondary flex-1">
                跳过
              </button>
              <button onClick={() => handleNextTimeSave(false)} className="btn btn-primary flex-1">
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
