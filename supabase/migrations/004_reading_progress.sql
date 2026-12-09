-- 搬石上山 v1.2 — 阅读进度
-- ============================================================
-- 记录每本书读到哪一章、滚到哪个位置，实现跨设备续读。
-- 客户端在表不存在时会自动降级到 localStorage，因此本迁移
-- 可以延后执行，不影响功能可用性（只是不同设备不同步）。
-- ============================================================

CREATE TABLE IF NOT EXISTS reading_progress (
  id           UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID             NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id      UUID             NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  chapter_id   UUID             REFERENCES chapters(id) ON DELETE SET NULL,
  scroll_ratio DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ      NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ      NOT NULL DEFAULT now(),
  -- 一本书每个用户只有一条进度，方便 upsert
  UNIQUE (user_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_reading_progress_user_book
  ON reading_progress(user_id, book_id);

DROP TRIGGER IF EXISTS trg_reading_progress_updated_at ON reading_progress;
CREATE TRIGGER trg_reading_progress_updated_at
  BEFORE UPDATE ON reading_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE reading_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reading_progress_select_policy ON reading_progress;
CREATE POLICY reading_progress_select_policy ON reading_progress
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS reading_progress_insert_policy ON reading_progress;
CREATE POLICY reading_progress_insert_policy ON reading_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS reading_progress_update_policy ON reading_progress;
CREATE POLICY reading_progress_update_policy ON reading_progress
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS reading_progress_delete_policy ON reading_progress;
CREATE POLICY reading_progress_delete_policy ON reading_progress
  FOR DELETE USING (auth.uid() = user_id);
