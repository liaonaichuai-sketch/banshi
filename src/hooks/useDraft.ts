import { useCallback, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

const PREFIX = 'banshi_draft:'

interface DraftEnvelope<T> {
  value: T
  savedAt: number
}

function readDraft<T>(storageKey: string): T | null {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    return (JSON.parse(raw) as DraftEnvelope<T>).value
  } catch {
    // 存了坏数据就当作没有草稿
    return null
  }
}

/**
 * 本地草稿：每次修改立刻写入 localStorage。
 * 沿用 NewStone 里 stone_draft 的思路，但抽成通用 Hook。
 *
 * 注意写盘发生在 setter 里（而不是 effect 里），
 * 这样「取消 / 切页 / 刷新」都不会丢最后几个字，也不会触发级联渲染。
 * 正文体量很小，同步写入的开销可以忽略。
 *
 * 组件通过 React key 切换草稿时，会重新挂载并加载对应草稿。
 */
export function useDraft<T>(key: string, fallback: T) {
  const storageKey = PREFIX + key
  const [value, setValueState] = useState<T>(() => readDraft<T>(storageKey) ?? fallback)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  // 连续输入时 setState 是异步的，用 ref 保证每次都基于最新值计算
  const latest = useRef<T>(value)

  const setValue = useCallback<Dispatch<SetStateAction<T>>>(
    (action) => {
      const previous = latest.current
      const next =
        typeof action === 'function' ? (action as (prev: T) => T)(previous) : action
      latest.current = next
      setValueState(next)

      const now = Date.now()
      try {
        localStorage.setItem(storageKey, JSON.stringify({ value: next, savedAt: now }))
        setSavedAt(now)
      } catch {
        // localStorage 满了就算了，不阻塞写作
      }
    },
    [storageKey],
  )

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // 忽略
    }
    latest.current = fallback
    setValueState(fallback)
    setSavedAt(null)
  }, [storageKey, fallback])

  return { value, setValue, savedAt, clear }
}
