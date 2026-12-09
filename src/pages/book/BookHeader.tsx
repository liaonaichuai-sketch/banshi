import { useState } from 'react'
import type { Book, BookUpdate } from '../../types'
import { formatDate, parseTags } from '../../utils/text'
import ActionMenu from '../../components/ui/ActionMenu'
import { IconBook } from '../../components/ui/icons'

interface BookHeaderProps {
  book: Book
  chapterCount: number
  canRead: boolean
  onSave: (data: BookUpdate) => Promise<void>
  onDelete: () => void
  onContinueReading: () => void
}

/**
 * 书籍信息区（从 BookDetail 里拆出来的第一块）。
 * 元信息编辑也在这里完成，页面主体只负责目录与编辑器。
 */
export default function BookHeader({
  book,
  chapterCount,
  canRead,
  onSave,
  onDelete,
  onContinueReading,
}: BookHeaderProps) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState(book.title)
  const [preface, setPreface] = useState(book.preface)
  const [tagsText, setTagsText] = useState(book.tags.join('，'))

  const startEditing = () => {
    setTitle(book.title)
    setPreface(book.preface)
    setTagsText(book.tags.join('，'))
    setEditing(true)
  }

  const handleSave = async () => {
    if (!title.trim()) return
    setSaving(true)
    try {
      await onSave({ title: title.trim(), preface, tags: parseTags(tagsText) })
      setEditing(false)
    } catch {
      // 错误提示由上层统一处理；这里保持编辑态，不让用户以为已保存
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <section className="card space-y-3">
        <div>
          <label className="text-sm font-medium mb-1 block">书名 *</label>
          <input value={title} onChange={(event) => setTitle(event.target.value)} autoFocus />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">序言</label>
          <textarea
            value={preface}
            onChange={(event) => setPreface(event.target.value)}
            placeholder="为什么写这本书？"
            style={{ minHeight: 120 }}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">标签（逗号分隔）</label>
          <input value={tagsText} onChange={(event) => setTagsText(event.target.value)} />
        </div>
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleSave()}
            disabled={saving || !title.trim()}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="book-header">
      <div className="book-header-top">
        <h1 className="book-header-title">{book.title}</h1>
        <ActionMenu
          items={[
            { label: '编辑书籍信息', onSelect: startEditing },
            { label: '删除这本书', onSelect: onDelete, danger: true },
          ]}
        />
      </div>

      <p className="book-header-meta">
        {formatDate(book.created_at)} · {chapterCount} 章
        {book.tags.map((tag) => (
          <span key={tag} className="tag-chip">
            #{tag}
          </span>
        ))}
      </p>

      {book.preface && (
        <div className="book-preface">
          <p className="book-preface-label">序</p>
          <p className="book-preface-text">{book.preface}</p>
        </div>
      )}

      <div className="book-header-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onContinueReading}
          disabled={!canRead}
        >
          <IconBook size={16} />
          {canRead ? '继续阅读' : '还没有章节'}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={startEditing}>
          编辑信息
        </button>
      </div>
    </section>
  )
}
