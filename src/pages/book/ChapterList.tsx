import type { Chapter } from '../../types'
import { countChars, formatDate } from '../../utils/text'
import ActionMenu from '../../components/ui/ActionMenu'
import { IconChevronDown, IconChevronUp } from '../../components/ui/icons'

interface ChapterListProps {
  chapters: Chapter[]
  onRead: (chapterId: string) => void
  onEdit: (chapter: Chapter) => void
  onDelete: (chapter: Chapter) => void
  onMove: (chapterId: string, direction: 'up' | 'down') => void
}

/**
 * 目录列表。
 * 原来整张卡片是一个 <button>，里面又塞了编辑/删除按钮，属于非法的交互元素嵌套；
 * 现在把「打开阅读」和「操作」拆成兄弟节点。
 */
export default function ChapterList({ chapters, onRead, onEdit, onDelete, onMove }: ChapterListProps) {
  return (
    <div className="chapter-list">
      {chapters.map((chapter, index) => (
        <article key={chapter.id} className="chapter-row">
          <button type="button" className="chapter-row-open" onClick={() => onRead(chapter.id)}>
            <span className="chapter-row-index">第 {index + 1} 章</span>
            <h3 className="chapter-row-title">{chapter.title}</h3>
            {chapter.content && (
              <p className="chapter-row-preview">{chapter.content.replace(/\s+/g, ' ').slice(0, 88)}</p>
            )}
            <div className="chapter-row-meta">
              <span>{countChars(chapter.content)} 字</span>
              <span>{formatDate(chapter.created_at)}</span>
              {chapter.images.length > 0 && <span>{chapter.images.length} 张图</span>}
            </div>
          </button>

          <div className="chapter-row-side">
            <div className="chapter-row-moves">
              <button
                type="button"
                className="icon-btn"
                aria-label="上移"
                disabled={index === 0}
                onClick={() => onMove(chapter.id, 'up')}
              >
                <IconChevronUp size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label="下移"
                disabled={index === chapters.length - 1}
                onClick={() => onMove(chapter.id, 'down')}
              >
                <IconChevronDown size={16} />
              </button>
            </div>
            <ActionMenu
              items={[
                { label: '阅读', onSelect: () => onRead(chapter.id) },
                { label: '编辑', onSelect: () => onEdit(chapter) },
                { label: '删除', onSelect: () => onDelete(chapter), danger: true },
              ]}
            />
          </div>
        </article>
      ))}
    </div>
  )
}
