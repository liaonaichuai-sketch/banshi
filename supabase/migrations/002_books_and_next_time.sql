-- 搬石上山 v1.1 — 书库 & 下次怎么做
-- ============================================================

-- 1. stones 表新增 next_time_action 字段
ALTER TABLE stones ADD COLUMN IF NOT EXISTS next_time_action TEXT NOT NULL DEFAULT '';

-- ============================================================
-- 2. 书籍表
-- ============================================================
CREATE TABLE IF NOT EXISTS books (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL,
  preface    TEXT        NOT NULL DEFAULT '',
  tags       TEXT[]      DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_books_user_id ON books(user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_books_updated_at ON books;
CREATE TRIGGER trg_books_updated_at
  BEFORE UPDATE ON books
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS books_select_policy ON books;
CREATE POLICY books_select_policy ON books
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS books_insert_policy ON books;
CREATE POLICY books_insert_policy ON books
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS books_update_policy ON books;
CREATE POLICY books_update_policy ON books
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS books_delete_policy ON books;
CREATE POLICY books_delete_policy ON books
  FOR DELETE USING (auth.uid() = user_id);

-- ============================================================
-- 3. 章节表
-- ============================================================
CREATE TABLE IF NOT EXISTS chapters (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id    UUID        NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT        NOT NULL,
  content    TEXT        NOT NULL DEFAULT '',
  images     TEXT[]      DEFAULT '{}',
  sort_order INT         NOT NULL DEFAULT 0,
  tags       TEXT[]      DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chapters_book_id ON chapters(book_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_chapters_user_id ON chapters(user_id);

DROP TRIGGER IF EXISTS trg_chapters_updated_at ON chapters;
CREATE TRIGGER trg_chapters_updated_at
  BEFORE UPDATE ON chapters
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE chapters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chapters_select_policy ON chapters;
CREATE POLICY chapters_select_policy ON chapters
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS chapters_insert_policy ON chapters;
CREATE POLICY chapters_insert_policy ON chapters
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS chapters_update_policy ON chapters;
CREATE POLICY chapters_update_policy ON chapters
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS chapters_delete_policy ON chapters;
CREATE POLICY chapters_delete_policy ON chapters
  FOR DELETE USING (auth.uid() = user_id);
