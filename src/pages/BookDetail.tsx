import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useBooks } from '../hooks/useBooks'
import type { Book, BookUpdate, Chapter, ChapterCreate } from '../types'

export default function BookDetail() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const {
    getBook, updateBook, deleteBook,
    chapters, fetchChapters, createChapter, updateChapter, deleteChapter,
    reorderChapters, uploadImage, deleteImage,
  } = useBooks(user?.id)
  const navigate = useNavigate()

  // 书籍状态
  const [book, setBook] = useState<Book | null>(null)
  const [editingBook, setEditingBook] = useState(false)
  const [bookForm, setBookForm] = useState<BookUpdate>({})
  const [showDeleteBook, setShowDeleteBook] = useState(false)
  const [bookSaving, setBookSaving] = useState(false)

  // 章节状态
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null)
  const [showNewChapter, setShowNewChapter] = useState(false)
  const [chapterForm, setChapterForm] = useState<ChapterCreate>({
    title: '', content: '', images: [], sort_order: 0, tags: [],
  })
  const [chapterSaving, setChapterSaving] = useState(false)
  const [showDeleteChapterId, setShowDeleteChapterId] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [readingChapterId, setReadingChapterId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 加载书籍和章节
  useEffect(() => {
    if (!id || !user?.id) return
    getBook(id).then((b) => {
      if (b) {
        setBook(b)
        setBookForm({ title: b.title, preface: b.preface, tags: b.tags })
      } else {
        navigate('/books')
      }
    })
    fetchChapters(id)
  }, [id, user?.id])

  // ============ 书籍操作 ============
  const handleSaveBook = async () => {
    if (!book) return
    setBookSaving(true)
    await updateBook(book.id, bookForm)
    const updated = await getBook(book.id)
    if (updated) {
      setBook(updated)
      setBookForm({ title: updated.title, preface: updated.preface, tags: updated.tags })
    }
    setEditingBook(false)
    setBookSaving(false)
  }

  const handleDeleteBook = async () => {
    if (!book) return
    await deleteBook(book.id)
    navigate('/books')
  }

  // ============ 章节操作 ============
  const openNewChapter = () => {
    setChapterForm({ title: '', content: '', images: [], sort_order: 0, tags: [] })
    setShowNewChapter(true)
    setEditingChapterId(null)
  }

  const openEditChapter = (ch: Chapter) => {
    setChapterForm({ title: ch.title, content: ch.content, images: [...ch.images], sort_order: ch.sort_order, tags: [...ch.tags] })
    setEditingChapterId(ch.id)
    setShowNewChapter(false)
  }

  const closeChapterForm = () => {
    setShowNewChapter(false)
    setEditingChapterId(null)
    setChapterForm({ title: '', content: '', images: [], sort_order: 0, tags: [] })
  }

  const handleSaveChapter = async () => {
    if (!book || !chapterForm.title.trim()) return
    setChapterSaving(true)

    if (editingChapterId) {
      await updateChapter(editingChapterId, chapterForm)
    } else {
      await createChapter(book.id, chapterForm)
    }

    await fetchChapters(book.id)
    closeChapterForm()
    setChapterSaving(false)
  }

  const handleDeleteChapter = async (chapterId: string) => {
    // 先删除关联的图片
    const ch = chapters.find((c) => c.id === chapterId)
    if (ch) {
      for (const url of ch.images) {
        await deleteImage(url)
      }
    }
    await deleteChapter(chapterId)
    if (book) await fetchChapters(book.id)
    setShowDeleteChapterId(null)
  }

  // ============ 图片操作 ============
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    setUploading(true)
    const newUrls: string[] = []
    for (let i = 0; i < files.length; i++) {
      const url = await uploadImage(files[i])
      if (url) newUrls.push(url)
    }
    setChapterForm((prev) => ({ ...prev, images: [...prev.images, ...newUrls] }))
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRemoveImage = (url: string) => {
    setChapterForm((prev) => ({ ...prev, images: prev.images.filter((u) => u !== url) }))
    // 如果是已保存的章节，还要从 storage 删除
    if (editingChapterId) {
      deleteImage(url)
    }
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
  }

  // ============ 阅读视图 ============
  const readingIndex = chapters.findIndex((c) => c.id === readingChapterId)
  const readingChapter = readingIndex >= 0 ? chapters[readingIndex] : null

  const closeReading = () => setReadingChapterId(null)

  const goPrevChapter = () => {
    if (readingIndex > 0) setReadingChapterId(chapters[readingIndex - 1].id)
  }

  const goNextChapter = () => {
    if (readingIndex < chapters.length - 1) setReadingChapterId(chapters[readingIndex + 1].id)
  }

  // ============ 加载中 ============
  if (!book) {
    return <div className="page-container py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>加载中...</div>
  }

  const isChapterFormOpen = showNewChapter || editingChapterId !== null

  return (
    <div className="page-container py-6">
      {/* 顶部导航 */}
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigate('/books')} className="text-sm underline" style={{ color: 'var(--color-text-muted)' }}>
          ← 我的书
        </button>
        <div className="flex gap-2">
          {editingBook ? (
            <>
              <button onClick={() => setEditingBook(false)} className="btn btn-secondary btn-sm">取消</button>
              <button onClick={handleSaveBook} className="btn btn-primary btn-sm" disabled={bookSaving}>
                {bookSaving ? '保存中...' : '保存'}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditingBook(true)} className="btn btn-secondary btn-sm">编辑</button>
              <button onClick={() => setShowDeleteBook(true)} className="btn btn-danger btn-sm">删除</button>
            </>
          )}
        </div>
      </div>

      {/* 书籍信息 */}
      {editingBook ? (
        <div className="card space-y-3 mb-6">
          <div>
            <label className="text-sm font-medium mb-1 block">书名 *</label>
            <input
              value={bookForm.title ?? ''}
              onChange={(e) => setBookForm((prev) => ({ ...prev, title: e.target.value }))}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">序言</label>
            <textarea
              value={bookForm.preface ?? ''}
              onChange={(e) => setBookForm((prev) => ({ ...prev, preface: e.target.value }))}
              style={{ minHeight: 120 }}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">标签（逗号分隔）</label>
            <input
              value={bookForm.tags?.join(', ') ?? ''}
              onChange={(e) =>
                setBookForm((prev) => ({
                  ...prev,
                  tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                }))
              }
            />
          </div>
        </div>
      ) : (
        <div className="mb-6">
          <h1 className="text-2xl font-semibold mb-2">{book.title}</h1>
          {book.preface && (
            <div className="card mb-0">
              <p className="text-xs font-medium mb-2" style={{ color: 'var(--color-text-muted)' }}>序</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{book.preface}</p>
            </div>
          )}
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              {formatDate(book.created_at)} · {chapters.length} 章
            </span>
            {book.tags.length > 0 && book.tags.map((t) => (
              <span key={t} className="px-1.5 py-0.5 rounded text-xs" style={{ background: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>
                #{t}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 章节管理 */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">目录（{chapters.length} 章）</h2>
        {!isChapterFormOpen && (
          <div className="flex gap-2">
            {chapters.length > 0 && (
              <button onClick={() => setReadingChapterId(chapters[0].id)} className="btn btn-secondary btn-sm">
                从头读
              </button>
            )}
            <button onClick={openNewChapter} className="btn btn-primary btn-sm">+ 新章节</button>
          </div>
        )}
      </div>

      {/* 新建/编辑 章节表单 */}
      {isChapterFormOpen && (
        <div className="card mb-4 space-y-3" style={{ borderColor: 'var(--color-accent)' }}>
          <h3 className="font-medium">
            {editingChapterId ? '编辑章节' : '新章节'}
          </h3>

          <div>
            <label className="text-sm font-medium mb-1 block">章节标题 *</label>
            <input
              value={chapterForm.title}
              onChange={(e) => setChapterForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="例如：第一章 · 开始"
              autoFocus
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">内容</label>
            <textarea
              value={chapterForm.content}
              onChange={(e) => setChapterForm((prev) => ({ ...prev, content: e.target.value }))}
              placeholder="写你想写的..."
              style={{ minHeight: 180 }}
            />
          </div>

          {/* 图片 */}
          <div>
            <label className="text-sm font-medium mb-1 block">图片</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {chapterForm.images.map((url, i) => (
                <div key={i} className="relative group w-20 h-20 rounded-lg overflow-hidden border" style={{ borderColor: 'var(--color-border)' }}>
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    onClick={() => handleRemoveImage(url)}
                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full flex items-center justify-center text-xs text-white"
                    style={{ background: 'rgba(0,0,0,0.6)' }}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-20 h-20 rounded-lg border-2 border-dashed flex items-center justify-center text-2xl transition-colors"
                style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
                disabled={uploading}
              >
                {uploading ? '...' : '+'}
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="hidden"
            />
            <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              支持多张图片，点击 + 上传
            </p>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">标签（逗号分隔）</label>
            <input
              value={chapterForm.tags?.join(', ') ?? ''}
              onChange={(e) =>
                setChapterForm((prev) => ({
                  ...prev,
                  tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                }))
              }
              placeholder="旅行, 感想"
            />
          </div>

          <div className="flex gap-2">
            <button onClick={closeChapterForm} className="btn btn-secondary btn-sm">取消</button>
            <button
              onClick={handleSaveChapter}
              className="btn btn-primary btn-sm"
              disabled={chapterSaving || !chapterForm.title.trim()}
            >
              {chapterSaving ? '保存中...' : (editingChapterId ? '更新' : '添加')}
            </button>
          </div>
        </div>
      )}

      {/* 章节列表 */}
      {chapters.length === 0 && !isChapterFormOpen ? (
        <div className="text-center py-12">
          <p className="text-4xl mb-4">📝</p>
          <p style={{ color: 'var(--color-text-secondary)' }}>还没有章节，开始写第一章吧</p>
        </div>
      ) : (
        <div className="space-y-2">
          {chapters.map((ch, idx) => (
            <div key={ch.id} className="card">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium" style={{ color: 'var(--color-text-muted)' }}>
                    第{idx + 1}章
                  </span>
                  <button onClick={() => setReadingChapterId(ch.id)} className="text-left hover:underline">
                    <h3 className="font-semibold">{ch.title}</h3>
                  </button>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => reorderChapters(book.id, ch.id, 'up')}
                    className="text-xs px-1.5 py-0.5 rounded border"
                    style={{ borderColor: 'var(--color-border)' }}
                    disabled={idx === 0}
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => reorderChapters(book.id, ch.id, 'down')}
                    className="text-xs px-1.5 py-0.5 rounded border"
                    style={{ borderColor: 'var(--color-border)' }}
                    disabled={idx === chapters.length - 1}
                  >
                    ↓
                  </button>
                </div>
              </div>

              {ch.content && (
                <button onClick={() => setReadingChapterId(ch.id)} className="text-left block w-full">
                  <p className="text-sm line-clamp-3 mb-2 whitespace-pre-wrap" style={{ color: 'var(--color-text-secondary)' }}>
                    {ch.content.slice(0, 150)}
                  </p>
                </button>
              )}

              {/* 图片预览 */}
              {ch.images.length > 0 && (
                <div className="flex gap-1.5 mb-2 overflow-x-auto">
                  {ch.images.slice(0, 4).map((url, i) => (
                    <img
                      key={i}
                      src={url}
                      alt=""
                      className="w-14 h-14 rounded-lg object-cover border"
                      style={{ borderColor: 'var(--color-border)' }}
                    />
                  ))}
                  {ch.images.length > 4 && (
                    <span className="text-xs self-end" style={{ color: 'var(--color-text-muted)' }}>
                      +{ch.images.length - 4}
                    </span>
                  )}
                </div>
              )}

              {ch.tags.length > 0 && (
                <div className="flex gap-1 mb-2">
                  {ch.tags.map((t) => (
                    <span key={t} className="px-1.5 py-0.5 rounded text-xs" style={{ background: 'var(--color-border)', color: 'var(--color-text-secondary)' }}>
                      #{t}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex gap-2 mt-2">
                <button onClick={() => openEditChapter(ch)} className="btn btn-secondary btn-sm">
                  编辑
                </button>
                <button
                  onClick={() => setShowDeleteChapterId(ch.id)}
                  className="btn btn-sm text-xs underline"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  删除
                </button>
                <span className="text-xs ml-auto self-center" style={{ color: 'var(--color-text-muted)' }}>
                  {formatDate(ch.created_at)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 删除书确认 */}
      {showDeleteBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowDeleteBook(false)} />
          <div className="relative rounded-xl p-6 w-full max-w-sm shadow-lg" style={{ background: 'var(--color-surface)' }}>
            <h3 className="text-lg font-semibold mb-2">删除这本书</h3>
            <p className="mb-6" style={{ color: 'var(--color-text-secondary)' }}>书和所有章节都会被删除。</p>
            <div className="flex gap-3 justify-end">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowDeleteBook(false)}>取消</button>
              <button className="btn btn-danger btn-sm" onClick={handleDeleteBook}>删除</button>
            </div>
          </div>
        </div>
      )}

      {/* 删除章节确认 */}
      {showDeleteChapterId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowDeleteChapterId(null)} />
          <div className="relative rounded-xl p-6 w-full max-w-sm shadow-lg" style={{ background: 'var(--color-surface)' }}>
            <h3 className="text-lg font-semibold mb-2">删除章节</h3>
            <p className="mb-6" style={{ color: 'var(--color-text-secondary)' }}>确认删除这一章？</p>
            <div className="flex gap-3 justify-end">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowDeleteChapterId(null)}>取消</button>
              <button className="btn btn-danger btn-sm" onClick={() => handleDeleteChapter(showDeleteChapterId)}>删除</button>
            </div>
          </div>
        </div>
      )}

      {/* 章节阅读视图 */}
      {readingChapter && (
        <div className="fixed inset-0 overflow-y-auto" style={{ background: 'var(--color-bg)', zIndex: 60 }}>
          {/* 顶部栏 */}
          <div
            className="sticky top-0 z-10 flex items-center justify-between px-4 py-3"
            style={{ background: 'var(--color-bg)', borderBottom: '1px solid var(--color-border)' }}
          >
            <button
              onClick={closeReading}
              className="text-sm flex items-center gap-1"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              ← 目录
            </button>
            <span className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
              {readingIndex + 1} / {chapters.length}
            </span>
            <button
              onClick={() => { closeReading(); openEditChapter(readingChapter) }}
              className="text-sm"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              编辑
            </button>
          </div>

          {/* 正文 */}
          <div className="max-w-[680px] mx-auto px-5 py-10">
            <p className="text-xs mb-3" style={{ color: 'var(--color-text-muted)' }}>
              {formatDate(readingChapter.created_at)}
            </p>
            <h1 className="text-2xl font-semibold mb-8 leading-snug">{readingChapter.title}</h1>

            {readingChapter.content && (
              <div className="text-[17px] leading-8">
                {readingChapter.content.split('\n').map((para, i) =>
                  para.trim() ? (
                    <p key={i} className="mb-5">{para}</p>
                  ) : (
                    <div key={i} className="h-4" />
                  )
                )}
              </div>
            )}

            {readingChapter.images.length > 0 && (
              <div className="space-y-4 mt-8">
                {readingChapter.images.map((url, i) => (
                  <img key={i} src={url} alt="" className="w-full h-auto rounded-md" />
                ))}
              </div>
            )}

            {readingChapter.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-8 pt-6" style={{ borderTop: '1px solid var(--color-border)' }}>
                {readingChapter.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-1 rounded-full text-xs"
                    style={{ background: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}

            {/* 翻章 */}
            <div className="flex justify-between mt-10 pt-6" style={{ borderTop: '1px solid var(--color-border)' }}>
              <button onClick={goPrevChapter} className="btn btn-secondary btn-sm" disabled={readingIndex === 0}>
                ← 上一章
              </button>
              <button onClick={goNextChapter} className="btn btn-secondary btn-sm" disabled={readingIndex === chapters.length - 1}>
                下一章 →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
