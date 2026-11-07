-- 搬石上山 — 图片上传 Storage 配置
-- ============================================================
-- 在 Supabase SQL Editor 中运行此文件
-- 或者通过 supabase CLI: npx supabase db push

-- 1. 创建存储桶（如果不存在）
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'book-images',
  'book-images',
  true,
  5242880,  -- 5MB 上限
  ARRAY['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO NOTHING;

-- 2. 上传策略：只有登录用户可以上传自己的文件
DROP POLICY IF EXISTS "Users can upload images" ON storage.objects;
CREATE POLICY "Users can upload images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'book-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 3. 查看策略：任何人都可以读取（公开桶）
DROP POLICY IF EXISTS "Anyone can view images" ON storage.objects;
CREATE POLICY "Anyone can view images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'book-images');

-- 4. 删除策略：用户只能删除自己的文件
DROP POLICY IF EXISTS "Users can delete own images" ON storage.objects;
CREATE POLICY "Users can delete own images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'book-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
