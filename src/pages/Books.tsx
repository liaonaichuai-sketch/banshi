import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useBooks } from '../hooks/useBooks'
import type { BookCreate } from '../types'

export default function Books() {
  const { user } = useAuth()
  const { books, loading, fetchBooks, createBook, deleteBook } = useBooks(user?.id)
  const navigate = useNavigate()

  const [showNew, setShowNew] = useState(false)
  const [newForm, setNewForm] = useState<BookCreate>({ title: '', preface: '', tags: [] })
  const [showDeleteId, setShowDeleteId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user?.id) fetchBooks()
  }, [user?.id, fetchBooks])

  const handleCreate = async () => {
    if (!newForm.title.trim()) return
    setSaving(true)
    const created = await createBook(newForm)
    if (created) {
      setShowNew(false)
      setNewForm({ title: '', preface: '', tags: [] })
      navigate(`/books/${created.id}`)
    }
    setSaving(false)
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
  }

  return (
    <div className="page-container py-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">我的书</h1>
        <button onClick={() => setShowNew(true)} className="btn btn-primary btn-sm">
          + 写新书
        </button>
      </div>

      {/* 新建书弹窗 */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowNew(false)} />
          <div className="relative rounded-xl p-6 w-full max-w-md shadow-lg" style={{ background: 'var(--color-surface)' }}>
            <h3 className="text-lg font-semibold mb-4">开始写一本书</h3>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium mb-1 block">书名 *</label>
                <input
                  value={newForm.title}
                  onChange={(e) => setNewForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="给你的书起个名字..."
                  autoFocus
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">序言</label>
                <textarea
                  value={newForm.preface}
                  onChange={(e) => setNewForm((prev) => ({ ...prev, preface: e.target.value }))}
                  placeholder="为什么写这本书？想记录什么？"
                  style={{ minHeight: 100 }}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">标签（逗号分隔）</label>
                <input
                  value={newForm.tags.join(', ')}
                  onChange={(e) =>
                    setNewForm((prev) => ({
                      ...prev,
                      tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                    }))
                  }
                  placeholder="思考, 生活"
                />
              </div>
            </div>
            <div className="flex gap-3 justify-end mt-4">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowNew(false)}>取消</button>
              <button className="btn btn-primary btn-sm" onClick={handleCreate} disabled={saving || !newForm.title.trim()}>
                {saving ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 书籍列表 */}
      {loading ? (
        <p className="text-center py-12" style={{ color: 'var(--color-text-muted)' }}>加载中...</p>
      ) : books.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-4xl mb-4">📚</p>
          <p style={{ color: 'var(--color-text-secondary)' }}>还没有书，开始写第一本吧</p>
          <button onClick={() => setShowNew(true)} className="btn btn-primary mt-4">
            + 写新书
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {books.map((book) => (
            <div key={book.id} className="card relative">
              <button
                onClick={() => navigate(`/books/${book.id}`)}
                className="w-full text-left"
              >
                <h3 className="font-semibold text-lg mb-1">{book.title}</h3>
                {book.preface && (
                  <p className="text-sm line-clamp-2 mb-2" style={{ color: 'var(--color-text-secondary)' }}>
                    {book.preface.slice(0, 100)}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
                    {formatDate(book.created_at)}
                  </span>
                  {book.tags.length > 0 && (
                    <div className="flex gap-1">
                      {book.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 rounded text-xs"
                          style={{ background: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setShowDeleteId(book.id)
                }}
                className="absolute top-3 right-3 text-xs underline"
                style={{ color: 'var(--color-text-muted)' }}
              >
                删除
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 删除确认 */}
      {showDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowDeleteId(null)} />
          <div className="relative rounded-xl p-6 w-full max-w-sm shadow-lg" style={{ background: 'var(--color-surface)' }}>
            <h3 className="text-lg font-semibold mb-2">删除这本书</h3>
            <p className="mb-6" style={{ color: 'var(--color-text-secondary)' }}>
              书和所有章节都会被删除，无法恢复。
            </p>
            <div className="flex gap-3 justify-end">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowDeleteId(null)}>取消</button>
              <button
                className="btn btn-danger btn-sm"
                onClick={async () => {
                  await deleteBook(showDeleteId)
                  setShowDeleteId(null)
                }}
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
