import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useBooks } from '../hooks/useBooks'
import type { BookWithCount } from '../types'
import { useToast } from '../components/ui/toastContext'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import ActionMenu from '../components/ui/ActionMenu'
import { IconBook, IconSearch } from '../components/ui/icons'
import { formatDate } from '../utils/text'

/**
 * 书单页。
 * 相比原来：新建书只需要一个书名（序言/标签进书里再补），
 * 支持搜索，删除收进「⋯」菜单，避免每张卡片常驻删除按钮造成误触。
 */
export default function Books() {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { books, loading, fetchBooks, createBook, deleteBook } = useBooks(user?.id)

  const [query, setQuery] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [creating, setCreating] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<BookWithCount | null>(null)

  useEffect(() => {
    if (!user?.id) return
    void (async () => {
      try {
        await fetchBooks()
      } catch {
        toast.error('书籍列表加载失败')
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    if (!keyword) return books
    return books.filter(
      (book) =>
        book.title.toLowerCase().includes(keyword) ||
        book.preface.toLowerCase().includes(keyword) ||
        book.tags.some((tag) => tag.toLowerCase().includes(keyword)),
    )
  }, [books, query])

  const handleCreate = async () => {
    const title = newTitle.trim()
    if (!title || creating) return
    setCreating(true)
    try {
      const created = await createBook({ title, preface: '', tags: [] })
      if (!created) return
      setShowNew(false)
      setNewTitle('')
      toast.success('书已创建，开始写第一章吧')
      navigate(`/books/${created.id}`)
    } catch {
      toast.error('创建失败，请重试')
    } finally {
      setCreating(false)
    }
  }

  const handleDelete = async () => {
    const target = pendingDelete
    if (!target) return
    setPendingDelete(null)
    try {
      await deleteBook(target.id)
      toast.success('已删除')
    } catch {
      toast.error('删除失败，请重试')
    }
  }

  return (
    <div className="page-container py-6">
      <div className="page-head">
        <h1 className="text-2xl font-semibold">我的书</h1>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowNew(true)}>
          + 写新书
        </button>
      </div>

      {books.length > 0 && (
        <div className="search-field">
          <IconSearch size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索书名、序言或标签"
            aria-label="搜索书籍"
          />
        </div>
      )}

      {loading && books.length === 0 ? (
        <p className="text-center py-12" style={{ color: 'var(--color-text-muted)' }}>
          加载中…
        </p>
      ) : books.length === 0 ? (
        <EmptyState
          icon={<IconBook size={30} />}
          title="还没有书"
          hint="先起个名字，内容可以慢慢写。"
          action={
            <button type="button" className="btn btn-primary" onClick={() => setShowNew(true)}>
              写第一本书
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="没有匹配的书" hint="换个关键词试试。" />
      ) : (
        <div className="book-list">
          {filtered.map((book) => (
            <article key={book.id} className="book-card">
              <button
                type="button"
                className="book-card-open"
                onClick={() => navigate(`/books/${book.id}`)}
              >
                <h2 className="book-card-title">{book.title}</h2>
                {book.preface && <p className="book-card-preface">{book.preface}</p>}
                <div className="book-card-meta">
                  <span>{formatDate(book.created_at)}</span>
                  <span>{book.chapter_count} 章</span>
                  {book.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>
              </button>
              <ActionMenu
                items={[
                  { label: '打开', onSelect: () => navigate(`/books/${book.id}`) },
                  { label: '删除', onSelect: () => setPendingDelete(book), danger: true },
                ]}
              />
            </article>
          ))}
        </div>
      )}

      <Modal open={showNew} onClose={() => setShowNew(false)}>
        <h3 className="text-lg font-semibold mb-1">写一本新书</h3>
        <p className="text-sm mb-4" style={{ color: 'var(--color-text-muted)' }}>
          先想个名字就好，序言和标签之后可以随时补。
        </p>
        <input
          value={newTitle}
          onChange={(event) => setNewTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void handleCreate()
          }}
          placeholder="书名"
          aria-label="书名"
          autoFocus
        />
        <div className="flex gap-3 justify-end mt-5">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowNew(false)}
          >
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleCreate()}
            disabled={creating || !newTitle.trim()}
          >
            {creating ? '创建中…' : '创建并开始写'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="删除这本书"
        message={`「${pendingDelete?.title ?? ''}」和它的所有章节、图片都会被删除，无法恢复。`}
        confirmText="删除"
        danger
        onConfirm={() => void handleDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
