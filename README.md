# 搬石上山（banshi）

一个移动端优先的自我觉察记录应用：把当天发生的事一层层往下挖，找到情绪与欲望底下那块「石头」；也可以把想法写成书、按章阅读。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 框架 | React 19 + TypeScript |
| 构建 | Vite 8（`base: /banshi/`，适配 GitHub Pages） |
| 路由 | react-router-dom 7（`HashRouter`） |
| 样式 | Tailwind CSS v4 + `src/index.css` 中的 CSS 变量主题（跟随系统深色模式） |
| 后端 | Supabase（Auth + Postgres + Storage） |
| 其他 | recharts（河床图表） |

图标为 `src/components/ui/icons.tsx` 内的内联 SVG，不依赖第三方图标库。

## 本地开发

```bash
npm install
npm run dev      # 开发服务器
npm run build    # tsc -b && vite build
npm run lint
```

需要在项目根目录的 `.env` 中配置：

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
```

## 目录结构

```
src/
├─ main.tsx / App.tsx          # 入口、路由表
├─ pages/
│  ├─ Home.tsx                 # 首页：石头计数、快速记录、设置入口
│  ├─ NewStone.tsx             # 六层捞石头流程（带本地草稿）
│  ├─ Stones.tsx               # 石头列表（搜索 / 筛选 / 分页）
│  ├─ StoneDetailPage.tsx      # 单块石头详情
│  ├─ Riverbed.tsx             # 河床统计与 AI 归类
│  ├─ Books.tsx                # 书单（搜索、新建、删除）
│  ├─ BookDetail.tsx           # 书籍详情：编排头部 / 目录 / 编辑器
│  ├─ Settings.tsx             # 账户、导出、AI Key
│  └─ book/
│     ├─ BookHeader.tsx        # 书名、序言、标签、入口按钮
│     ├─ ChapterList.tsx       # 目录列表（排序、菜单操作）
│     ├─ ChapterEditor.tsx     # 专注写作面板（自动草稿、快捷键）
│     └─ BookReader.tsx        # 独立阅读页（目录抽屉、进度、字号）
├─ components/
│  ├─ layout/                  # Layout、BottomNav
│  └─ ui/                      # Modal、ConfirmDialog、Toast、ActionMenu、EmptyState、icons
├─ hooks/                      # useAuth、useStones、useBooks、useCategories、useQuickNotes、useDraft
├─ utils/                      # text（字数/日期/标签）、aiClassifier、keywords
└─ types/                      # 全局类型与六层步骤定义
```

## 数据库

`supabase/migrations/` 下的迁移按序号执行：

| 文件 | 内容 |
| --- | --- |
| `001_initial_schema.sql` | stones / quick_notes / categories 等基础表与 RLS |
| `002_books_and_next_time.sql` | books、chapters 表，`next_time_action` 字段 |
| `003_*.sql` | 图片存储桶与分类初始化 |
| `004_reading_progress.sql` | 阅读进度表（跨设备续读） |

> `004` 可以延后执行：客户端读取进度失败时会自动降级到 `localStorage`，
> 功能照常可用，只是阅读位置不跨设备同步。

## 关键实现说明

- **写作**：章节正文是纯文本，空行分段；`Ctrl/⌘ + S` 保存；
  编辑内容会以防抖方式写入 `localStorage` 草稿，切换或刷新都不会丢。
  已保存章节里移除的图片，只有在**保存成功之后**才会从 Storage 删除。
- **阅读**：`/books/:id/read/:chapterId` 是独立路由，可刷新、可深链；
  支持目录抽屉、字号三档（记忆在本地）、键盘左右翻页、滚动进度记录。
- **阅读页直接编辑**：阅读页右上角「编辑本章」跳到
  `/books/:id?edit=<chapterId>&from=reader`，保存后自动回到该章原阅读位置。
- **反馈**：所有写操作失败都会通过 `Toast` 提示，不再静默失败。

## 部署

- Vercel：项目已包含 `.vercel` 配置。
- GitHub Pages：`base` 为 `/banshi/`，配合 `gh-pages` 发布。
