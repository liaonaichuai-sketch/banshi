-- 搬石上山 — Storage 存储桶 + 石头分类系统
-- ============================================================
-- 在 Supabase SQL Editor 中运行此文件
-- https://supabase.com/dashboard/project/fcfekibnjzzarmdaidiy/sql/new

-- ============================================================
-- Part 1: 图片上传 Storage 配置
-- ============================================================

-- 1.1 创建存储桶
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'book-images',
  'book-images',
  true,
  5242880,  -- 5MB
  ARRAY['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- 1.2 上传策略：只能上传到自己目录
DROP POLICY IF EXISTS "Users can upload images" ON storage.objects;
CREATE POLICY "Users can upload images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'book-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 1.3 公开读取
DROP POLICY IF EXISTS "Anyone can view images" ON storage.objects;
CREATE POLICY "Anyone can view images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'book-images');

-- 1.4 删除策略：只能删自己的文件
DROP POLICY IF EXISTS "Users can delete own images" ON storage.objects;
CREATE POLICY "Users can delete own images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'book-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================
-- Part 2: 石头分类系统
-- ============================================================

-- 2.1 stones 表新增 category 字段
ALTER TABLE stones ADD COLUMN IF NOT EXISTS category TEXT;
CREATE INDEX IF NOT EXISTS idx_stones_category ON stones(user_id, category);

-- 2.2 用户自定义分类表
CREATE TABLE IF NOT EXISTS stone_categories (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name       TEXT        NOT NULL,
  color      TEXT        NOT NULL DEFAULT '#6366f1',
  sort_order INT         NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stone_categories_user_id
  ON stone_categories(user_id, sort_order);

-- 2.3 RLS 策略
ALTER TABLE stone_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sc_select_policy ON stone_categories;
CREATE POLICY sc_select_policy ON stone_categories
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS sc_insert_policy ON stone_categories;
CREATE POLICY sc_insert_policy ON stone_categories
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS sc_update_policy ON stone_categories;
CREATE POLICY sc_update_policy ON stone_categories
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS sc_delete_policy ON stone_categories;
CREATE POLICY sc_delete_policy ON stone_categories
  FOR DELETE USING (auth.uid() = user_id);
