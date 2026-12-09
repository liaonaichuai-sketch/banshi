import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useBooks } from '../../hooks/useBooks'
import type { Book, Chapter } from '../../types'
import { countChars, formatDate, readingMinutes } from '../../utils/text'
import { useToast } from '../../components/ui/toastContext'
import Modal from '../../components/ui/Modal'
import {
  IconChevronLeft,
  IconChevronRight,
  IconEdit,
  IconList,
  IconType,
  IconX,
} from '../../components/ui/icons'

type FontSize = 'sm' | 'md' | 'lg'

const FONT_KEY = 'banshi_reader_font'
const FONT_LABEL: Record<FontSize, string> = { sm: '小', md: '中', lg: '大' }

/**
 * 独立阅读页（/books/:id/read/:chapterId）。
 * 原来的阅读视图是 BookDetail 里的一个 fixed 覆盖层：
 * 刷新丢位置、无法深链、手机右滑手势会直接退出整本书。
 *
 * 现在：真实路由 + 目录抽屉 + 字号调节 + 进度记录 + 键盘翻页。
 */
export default function BookReader() {
  const { id, chapterId } = useParams<{ id: string; chapterId: string }>()
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { getBook, fetchChapters, getReadingProgress, saveReadingProgress } = useBooks(user?.id)

  const [book, setBook] = useState<Book | null>(null)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [loading, setLoading] = useState(true)
  const [tocOpen, setTocOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [percent, setPercent] = useState(0)
  const [fontSize, setFontSize] = useState<FontSize>(() => {
    const saved = localStorage.getItem(FONT_KEY)
    return saved === 'sm' || saved === 'md' || saved === 'lg' ? saved : 'md'
  })

  // 保存进度用 ref，避免每次渲染重新挂载滚动监听
  const saveProgressRef = useRef(saveReadingProgress)
  useEffect(() => {
    saveProgressRef.current = saveReadingProgress
  })

  // 滚动监听只挂载一次，因此当前书籍/章节也要用 ref 跟踪，避免闭包拿到初始的 null
  const bookIdRef = useRef<string | null>(null)
  const activeChapterRef = useRef<string | null>(null)
  useEffect(() => {
    bookIdRef.current = book?.id ?? null
  }, [book])
  useEffect(() => {
    activeChapterRef.current = chapterId ?? null
  }, [chapterId])

  const index = chapters.findIndex((chapter) => chapter.id === chapterId)
  const current = index >= 0 ? chapters[index] : null

  // 首次加载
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
        if (list.length === 0) {
          toast.show('这本书还没有章节')
          navigate(`/books/${id}`, { replace: true })
          return
        }
        setBook(loadedBook)
        setChapters(list)
        if (!chapterId) {
          // 没有指定章节：接着上次读的位置
          const progress = await getReadingProgress(id)
          const target = list.find((chapter) => chapter.id === progress?.chapter_id) ?? list[0]
          navigate(`/books/${id}/read/${target.id}`, { replace: true })
        }
      } catch {
        toast.error('加载失败，请返回目录重试')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => {
      alive = false
    }
    // 只在书籍 / 用户切换时加载；chapterId 变化由路由自行处理
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id])

  // URL 里的章节不属于这本书时回到第一章
  useEffect(() => {
    if (chapters.length > 0 && chapterId && index === -1) {
      navigate(`/books/${id}/read/${chapters[0].id}`, { replace: true })
    }
  }, [chapters, chapterId, index, id, navigate])

  // 滚动：更新进度条 + 防抖保存阅读位置
  useEffect(() => {
    let saveTimer: number | null = null
    let percentTimer: number | null = null

    const onScroll = () => {
      if (percentTimer !== null) window.clearTimeout(percentTimer)
      percentTimer = window.setTimeout(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        setPercent(max <= 0 ? 100 : Math.round(Math.min(1, Math.max(0, window.scrollY / max)) * 100))
      }, 120)

      if (saveTimer !== null) window.clearTimeout(saveTimer)
      saveTimer = window.setTimeout(() => {
        const bookId = bookIdRef.current
        const activeChapter = activeChapterRef.current
        if (!bookId || !activeChapter) return
        const max = document.documentElement.scrollHeight - window.innerHeight
        const ratio = max <= 0 ? 1 : window.scrollY / max
        void saveProgressRef.current(bookId, activeChapter, ratio)
      }, 600)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (saveTimer !== null) window.clearTimeout(saveTimer)
      if (percentTimer !== null) window.clearTimeout(percentTimer)
    }
  }, [])

  // 切章：回到顶部，并恢复上次在该章的阅读位置
  const restoredFor = useRef<string | null>(null)
  useEffect(() => {
    if (!book || !chapterId || restoredFor.current === chapterId) return
    restoredFor.current = chapterId
    setPercent(0)
    window.scrollTo({ top: 0 })
    void (async () => {
      const progress = await getReadingProgress(book.id)
      if (progress?.chapter_id === chapterId) {
        const max = document.documentElement.scrollHeight - window.innerHeight
        if (max > 0 && progress.scroll_ratio > 0.02) {
          window.scrollTo({ top: max * progress.scroll_ratio })
        }
      } else {
        // 记录「我读到这一章」，便于书外继续阅读
        await saveProgressRef.current(book.id, chapterId, 0)
      }
    })()
  }, [book, chapterId, getReadingProgress])

  const goChapter = useCallback((target: Chapter | undefined) => {
    if (!target) return
    navigate(`/books/${id}/read/${target.id}`)
    setTocOpen(false)
  }, [id, navigate])

  // 键盘翻页
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') goChapter(chapters[index - 1])
      if (event.key === 'ArrowRight') goChapter(chapters[index + 1])
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [chapters, index, goChapter])

  const cycleFont = () => {
    const next: FontSize = fontSize === 'sm' ? 'md' : fontSize === 'md' ? 'lg' : 'sm'
    setFontSize(next)
    localStorage.setItem(FONT_KEY, next)
  }

  const goEdit = () => {
    if (!current) return
    navigate(`/books/${id}?edit=${current.id}&from=reader`)
  }

  if (loading || !book) {
    return (
      <div className="reader-loading">
        <span>加载中…</span>
      </div>
    )
  }

  if (!current) {
    return (
      <div className="reader-loading">
        <span>正在打开章节…</span>
      </div>
    )
  }

  const paragraphs = current.content
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)

  return (
    <div className="reader">
      <div className="reader-progress" aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>

      <header className="reader-topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="返回目录"
          onClick={() => navigate(`/books/${book.id}`)}
        >
          <IconChevronLeft />
        </button>
        <button type="button" className="reader-topbar-title" onClick={() => setTocOpen(true)}>
          <span className="reader-topbar-name">{current.title}</span>
          <span className="reader-topbar-count">
            {index + 1}/{chapters.length}
          </span>
        </button>
        <div className="reader-topbar-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`字号：${FONT_LABEL[fontSize]}`}
            onClick={cycleFont}
          >
            <IconType size={18} />
          </button>
          <button type="button" className="icon-btn" aria-label="编辑本章" onClick={goEdit}>
            <IconEdit size={18} />
          </button>
        </div>
      </header>

      <article className="reader-body" data-size={fontSize}>
        <p className="reader-meta">
          {formatDate(current.created_at)} · {countChars(current.content)} 字 · 约{' '}
          {readingMinutes(current.content)} 分钟
        </p>
        <h1 className="reader-title">{current.title}</h1>

        {paragraphs.map((paragraph, paragraphIndex) => (
          <p key={paragraphIndex} className="reader-paragraph">
            {paragraph}
          </p>
        ))}

        {current.images.length > 0 && (
          <div className="reader-images">
            {current.images.map((url) => (
              <button
                key={url}
                type="button"
                className="reader-image"
                onClick={() => setPreviewUrl(url)}
                aria-label="查看大图"
              >
                <img src={url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}

        {current.tags.length > 0 && (
          <div className="reader-tags">
            {current.tags.map((tag) => (
              <span key={tag} className="tag-chip">
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>

      <nav className="reader-pager">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => goChapter(chapters[index - 1])}
          disabled={index <= 0}
        >
          <IconChevronLeft size={16} /> 上一章
        </button>
        <span className="reader-pager-count">
          {index + 1} / {chapters.length}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => goChapter(chapters[index + 1])}
          disabled={index >= chapters.length - 1}
        >
          下一章 <IconChevronRight size={16} />
        </button>
      </nav>

      <Modal open={tocOpen} onClose={() => setTocOpen(false)} position="bottom">
        <div className="reader-toc">
          <div className="reader-toc-head">
            <div>
              <p className="reader-toc-book">{book.title}</p>
              <h3 className="reader-toc-title">
                <IconList size={18} /> 目录
              </h3>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="关闭目录"
              onClick={() => setTocOpen(false)}
            >
              <IconX size={18} />
            </button>
          </div>
          <div className="reader-toc-list">
            {chapters.map((chapter, chapterIndex) => (
              <button
                key={chapter.id}
                type="button"
                className={`reader-toc-item ${chapter.id === chapterId ? 'is-active' : ''}`}
                onClick={() => goChapter(chapter)}
              >
                <span className="reader-toc-index">{chapterIndex + 1}</span>
                <span className="reader-toc-name">{chapter.title}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      <Modal open={Boolean(previewUrl)} onClose={() => setPreviewUrl(null)} maxWidth={720}>
        {previewUrl && <img src={previewUrl} alt="" className="reader-preview" />}
      </Modal>
    </div>
  )
}
