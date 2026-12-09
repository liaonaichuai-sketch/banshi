import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useBooks } from '../hooks/useBooks'
import type { Book, BookUpdate, Chapter, ChapterCreate } from '../types'
import { useToast } from '../components/ui/toastContext'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import BookHeader from './book/BookHeader'
import ChapterList from './book/ChapterList'
import ChapterEditor from './book/ChapterEditor'
import { IconBook, IconChevronLeft, IconPlus } from '../components/ui/icons'

/**
 * 书籍详情：只做编排。
 * 原来这个文件 559 行，同时管书籍信息、章节 CRUD、传图、阅读覆盖层和 3 个弹窗，
 * 现在拆成 BookHeader / ChapterList / ChapterEditor / BookReader 四块。
 */
export default function BookDetail() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const {
    getBook,
    updateBook,
    deleteBook,
    chapters,
    fetchChapters,
    createChapter,
    updateChapter,
    deleteChapter,
    moveChapter,
    uploadImage,
    deleteImage,
    getReadingProgress,
  } = useBooks(user?.id)

  const [book, setBook] = useState<Book | null>(null)
  const [loading, setLoading] = useState(true)
  const [editor, setEditor] = useState<{ mode: 'new' } | { mode: 'edit'; chapter: Chapter } | null>(
    null,
  )
  const [editorKey, setEditorKey] = useState(0)
  const [showDeleteBook, setShowDeleteBook] = useState(false)
  const [pendingDeleteChapter, setPendingDeleteChapter] = useState<Chapter | null>(null)
  /** 从阅读页点「编辑本章」过来时，保存后要回到阅读页原位置 */
  const fromReaderRef = useRef(false)

  useEffect(() => {
    if (!id || !user?.id) return
    let alive = true
    const load = async () => {
      try {
        const [loadedBook, list] = await Promise.all([getBook(id), fetchChapters(id)])
        if (!alive) return
        if (!loadedBook) {
          toast.error('这本书不存在')
          navigate('/books', { replace: true })
          return
        }
        setBook(loadedBook)

        const editChapterId = searchParams.get('edit')
        if (editChapterId) {
          fromReaderRef.current = searchParams.get('from') === 'reader'
          const target = list.find((chapter) => chapter.id === editChapterId)
          if (target) {
            setEditor({ mode: 'edit', chapter: target })
            setEditorKey((key) => key + 1)
            // 清掉 URL 上的参数，避免刷新后重复进入编辑态
            navigate(`/books/${id}`, { replace: true })
          }
        }
      } catch {
        toast.error('加载失败，请刷新重试')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
    // 只在书籍 / 用户变化时重新加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id])

  const saveChapter = async (
    chapter: Chapter | null,
    data: ChapterCreate,
  ): Promise<Chapter | null> => {
    if (!book) return null
    try {
      if (chapter) {
        await updateChapter(chapter.id, data)
        await fetchChapters(book.id)
        return { ...chapter, ...data }
      }
      const created = await createChapter(book.id, data)
      if (!created) return null
      await fetchChapters(book.id)
      return created
    } catch {
      toast.error('保存失败，请检查网络后重试')
      return null
    }
  }

  const handleSaved = (chapter: Chapter, mode: 'close' | 'next') => {
    if (fromReaderRef.current && book) {
      // 从阅读页进来的：保存后回到原来那一章的阅读位置
      navigate(`/books/${book.id}/read/${chapter.id}`, { replace: true })
      return
    }
    if (mode === 'next') {
      // 清空编辑器，接着写下一章（草稿已在保存成功后清除）
      setEditor({ mode: 'new' })
      setEditorKey((key) => key + 1)
      return
    }
    setEditor(null)
  }

  const handleMove = async (chapterId: string, direction: 'up' | 'down') => {
    if (!book) return
    try {
      await moveChapter(book.id, chapterId, direction)
    } catch {
      toast.error('调整顺序失败')
    }
  }

  const handleBookSave = async (data: BookUpdate) => {
    if (!book) return
    try {
      await updateBook(book.id, data)
      const fresh = await getBook(book.id)
      if (fresh) setBook(fresh)
      toast.success('已保存')
    } catch {
      toast.error('保存失败，请重试')
      throw new Error('保存书籍信息失败')
    }
  }

  const confirmDeleteBook = async () => {
    if (!book) return
    setShowDeleteBook(false)
    try {
      await deleteBook(book.id)
      toast.success('书已删除')
      navigate('/books', { replace: true })
    } catch {
      toast.error('删除失败，请重试')
    }
  }

  const confirmDeleteChapter = async () => {
    const target = pendingDeleteChapter
    if (!target || !book) return
    setPendingDeleteChapter(null)
    try {
      for (const url of target.images) await deleteImage(url)
      await deleteChapter(target.id)
      await fetchChapters(book.id)
      toast.success('章节已删除')
    } catch {
      toast.error('删除失败，请重试')
    }
  }

  const handleContinueReading = async () => {
    if (!book || chapters.length === 0) return
    let target = chapters[0]
    const progress = await getReadingProgress(book.id)
    const found = chapters.find((chapter) => chapter.id === progress?.chapter_id)
    if (found) target = found
    navigate(`/books/${book.id}/read/${target.id}`)
  }

  const openNewChapter = () => {
    setEditor({ mode: 'new' })
    setEditorKey((key) => key + 1)
  }

  if (loading) {
    return (
      <div className="page-container py-12 text-center" style={{ color: 'var(--color-text-muted)' }}>
        加载中…
      </div>
    )
  }

  if (!book) return null

  const draftKey = editor?.mode === 'edit' ? `chapter:${editor.chapter.id}` : `chapter-new:${book.id}`

  return (
    <div className="page-container py-6">
      <div className="detail-topbar">
        <button type="button" className="text-link" onClick={() => navigate('/books')}>
          <IconChevronLeft size={16} /> 我的书
        </button>
        {!editor && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openNewChapter}>
            <IconPlus size={16} /> 新章节
          </button>
        )}
      </div>

      <BookHeader
        book={book}
        chapterCount={chapters.length}
        canRead={chapters.length > 0}
        onSave={handleBookSave}
        onDelete={() => setShowDeleteBook(true)}
        onContinueReading={() => void handleContinueReading()}
      />

      {editor ? (
        <ChapterEditor
          key={editorKey}
          chapter={editor.mode === 'edit' ? editor.chapter : null}
          draftKey={draftKey}
          nextIndex={chapters.length}
          uploadImage={uploadImage}
          deleteImage={deleteImage}
          saveChapter={saveChapter}
          onSaved={handleSaved}
          onCancel={() => {
            fromReaderRef.current = false
            setEditor(null)
          }}
        />
      ) : chapters.length === 0 ? (
        <EmptyState
          icon={<IconBook size={30} />}
          title="还没有章节"
          hint="写下第一章，这本书就开始了。"
          action={
            <button type="button" className="btn btn-primary" onClick={openNewChapter}>
              开始写第一章
            </button>
          }
        />
      ) : (
        <>
          <div className="section-head">
            <h2 className="section-title">目录</h2>
            <span className="section-count">{chapters.length} 章</span>
          </div>
          <ChapterList
            chapters={chapters}
            onRead={(chapterId) => navigate(`/books/${book.id}/read/${chapterId}`)}
            onEdit={(chapter) => {
              setEditor({ mode: 'edit', chapter })
              setEditorKey((key) => key + 1)
            }}
            onDelete={(chapter) => setPendingDeleteChapter(chapter)}
            onMove={(chapterId, direction) => void handleMove(chapterId, direction)}
          />
        </>
      )}

      <ConfirmDialog
        open={showDeleteBook}
        title="删除这本书"
        message="书和所有章节、图片都会被删除，无法恢复。"
        confirmText="删除"
        danger
        onConfirm={() => void confirmDeleteBook()}
        onCancel={() => setShowDeleteBook(false)}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteChapter)}
        title="删除这一章"
        message={`「${pendingDeleteChapter?.title ?? ''}」及其图片会被删除，无法恢复。`}
        confirmText="删除"
        danger
        onConfirm={() => void confirmDeleteChapter()}
        onCancel={() => setPendingDeleteChapter(null)}
      />
    </div>
  )
}
