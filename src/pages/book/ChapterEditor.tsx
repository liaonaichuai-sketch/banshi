import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { Chapter, ChapterCreate } from '../../types'
import { useDraft } from '../../hooks/useDraft'
import { countChars, formatTime, parseTags, readingMinutes } from '../../utils/text'
import { useToast } from '../../components/ui/toastContext'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { IconPlus, IconX } from '../../components/ui/icons'

export interface ChapterFormValue {
  title: string
  content: string
  images: string[]
  tagsText: string
}

interface ChapterEditorProps {
  chapter: Chapter | null
  draftKey: string
  /** 新章节的默认序号（当前章节总数） */
  nextIndex: number
  uploadImage: (file: File) => Promise<string | null>
  deleteImage: (url: string) => Promise<void>
  /** 保存并返回最新章节；失败返回 null（由调用方提示） */
  saveChapter: (chapter: Chapter | null, data: ChapterCreate) => Promise<Chapter | null>
  onSaved: (chapter: Chapter, mode: 'close' | 'next') => void
  onCancel: () => void
}

/**
 * 专注写作面板。
 * 相比原来的「卡片里三个字段 + 一个 textarea」：
 * - 自动草稿（切走/刷新都不丢）
 * - 字数、预计阅读时长
 * - Ctrl/⌘ + S 保存、保存并写下一章
 * - 删图只在保存成功后才真正删除存储文件
 */
export default function ChapterEditor({
  chapter,
  draftKey,
  nextIndex,
  uploadImage,
  deleteImage,
  saveChapter,
  onSaved,
  onCancel,
}: ChapterEditorProps) {
  const toast = useToast()
  const base: ChapterFormValue = {
    title: chapter?.title ?? '',
    content: chapter?.content ?? '',
    images: chapter?.images ?? [],
    tagsText: (chapter?.tags ?? []).join('，'),
  }
  const { value: form, setValue: setForm, savedAt, clear } = useDraft<ChapterFormValue>(draftKey, base)

  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [showDiscard, setShowDiscard] = useState(false)
  /** 已保存过、本次被移除的图片：保存成功后才真正删除 */
  const [removedImages, setRemovedImages] = useState<string[]>([])

  const titleRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const dirty =
    form.title !== base.title ||
    form.content !== base.content ||
    form.tagsText !== base.tagsText ||
    form.images.join('|') !== base.images.join('|')

  const handleSave = async (mode: 'close' | 'next') => {
    if (saving) return
    const title = form.title.trim()
    if (!title) {
      toast.error('先给这一章起个标题吧')
      titleRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      const payload: ChapterCreate = {
        title,
        content: form.content,
        images: form.images,
        tags: parseTags(form.tagsText),
        sort_order: chapter ? chapter.sort_order : nextIndex,
      }
      const saved = await saveChapter(chapter, payload)
      if (!saved) return
      // 保存成功后才删旧图 —— 原来是一点 ✕ 就删，取消编辑后图片永久消失
      for (const url of removedImages) await deleteImage(url)
      clear()
      toast.success(mode === 'next' ? '已保存，继续下一章' : '已保存')
      onSaved(saved, mode)
    } finally {
      setSaving(false)
    }
  }

  const discard = async () => {
    // 保留草稿（含刚上传的图片），用户下次打开还能接着写，不会恢复出一堆坏图
    setShowDiscard(false)
    onCancel()
  }

  const requestCancel = () => {
    if (dirty) {
      setShowDiscard(true)
      return
    }
    void discard()
  }

  // Ctrl/⌘ + S 保存。故意不传依赖数组：每次都绑定最新的 handleSave
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void handleSave('close')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const url = await uploadImage(file)
        if (!url) {
          toast.error('有图片上传失败')
          continue
        }
        setForm((prev) => ({ ...prev, images: [...prev.images, url] }))
      }
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removeImage = (url: string) => {
    setForm((prev) => ({ ...prev, images: prev.images.filter((item) => item !== url) }))
    if (base.images.includes(url)) {
      // 已保存过的图：先记账，保存成功后才删
      setRemovedImages((prev) => [...prev, url])
      return
    }
    // 本次新上传、还没进数据库的图：直接删掉，避免留下垃圾
    void deleteImage(url)
  }

  return (
    <section className="chapter-editor">
      <div className="chapter-editor-head">
        <span className="chapter-editor-label">
          {chapter ? '编辑章节' : `写第 ${nextIndex + 1} 章`}
        </span>
        {savedAt && dirty && (
          <span className="chapter-editor-autosave">草稿已自动保存 · {formatTime(savedAt)}</span>
        )}
      </div>

      <input
        ref={titleRef}
        value={form.title}
        onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
        placeholder="这一章的标题"
        className="chapter-title-input"
        autoFocus={!chapter}
      />

      <textarea
        value={form.content}
        onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
        placeholder="从这里开始写……空一行就是新的一段。"
        className="chapter-content-input"
      />

      <div className="chapter-images">
        {form.images.map((url) => (
          <div key={url} className="chapter-image">
            <img src={url} alt="" />
            <button
              type="button"
              className="chapter-image-remove"
              onClick={() => removeImage(url)}
              aria-label="移除这张图片"
            >
              <IconX size={12} />
            </button>
          </div>
        ))}
        <button
          type="button"
          className="chapter-image-add"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="添加图片"
        >
          {uploading ? <span className="text-xs">上传中</span> : <IconPlus size={18} />}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFiles}
          className="hidden"
        />
      </div>

      <input
        value={form.tagsText}
        onChange={(event) => setForm((prev) => ({ ...prev, tagsText: event.target.value }))}
        placeholder="标签，用逗号分隔（可选）"
        className="chapter-tags-input"
      />

      <div className="chapter-editor-footer">
        <div className="chapter-editor-stats">
          <span>{countChars(form.content)} 字</span>
          <span>约 {readingMinutes(form.content)} 分钟</span>
          <span className="chapter-editor-hint">Ctrl/⌘ + S 保存</span>
        </div>
        <div className="chapter-editor-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={requestCancel} disabled={saving}>
            取消
          </button>
          {!chapter && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void handleSave('next')}
              disabled={saving || uploading}
            >
              保存并写下一章
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void handleSave('close')}
            disabled={saving || uploading}
          >
            {saving ? '保存中…' : '保存'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={showDiscard}
        title="放弃这次编辑？"
        message="已有的内容会保留为草稿，下次打开这一章时还能继续写。"
        confirmText="放弃并返回"
        danger
        onConfirm={() => void discard()}
        onCancel={() => setShowDiscard(false)}
      />
    </section>
  )
}
