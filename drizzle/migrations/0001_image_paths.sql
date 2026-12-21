UPDATE public.categories SET image_url = replace(image_url, 'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/', '');
UPDATE public.products SET image_url = replace(image_url, 'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/', '');
COMMENT ON COLUMN public.products.image_url IS 'Storage path inside the private product-images bucket';
COMMENT ON COLUMN public.categories.image_url IS 'Storage path inside the private product-images bucket';
DROP POLICY IF EXISTS "Product images are public" ON storage.objects;