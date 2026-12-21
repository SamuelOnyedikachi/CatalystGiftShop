CREATE TABLE public.categories (
  slug text PRIMARY KEY,
  name text NOT NULL,
  image_url text,
  sort_order int NOT NULL DEFAULT 0
);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are public" ON public.categories FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category_slug text NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE,
  price_cents int NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'USD',
  description text NOT NULL DEFAULT '',
  image_url text,
  in_stock boolean NOT NULL DEFAULT true,
  hidden boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON public.products(category_slug);
GRANT SELECT ON public.products TO anon, authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible products are public" ON public.products FOR SELECT TO anon, authenticated USING (hidden = false);

CREATE POLICY "Product images are public" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-images');

INSERT INTO public.categories (slug, name, image_url, sort_order) VALUES
('flowers','Flowers','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/flowers.jpg',1),
('teddy-bears','Teddy Bears','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/teddy.jpg',2),
('cakes','Cakes','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/cake.jpg',3),
('gift-boxes','Gift Boxes','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/giftbox.jpg',4),
('jewelry','Jewelry','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/jewelry.jpg',5),
('accessories','Accessories','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/accessories.jpg',6),
('toys','Toys','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/toys.jpg',7),
('personalized','Personalized','https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/personalized.jpg',8);

INSERT INTO public.products (slug,name,category_slug,price_cents,image_url,in_stock,featured,description) VALUES
('blush-peony-bouquet','Blush Peony Bouquet','flowers',7900,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/flowers.jpg',true,true,'Pink garden roses and white peonies, hand-tied and wrapped in cream paper with a satin ribbon.'),
('classic-cream-bear','Classic Cream Bear','teddy-bears',4500,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/teddy.jpg',true,true,'A soft, 35 cm plush bear with a champagne satin bow. Gentle on little hands, sweet for any age.'),
('gold-leaf-cake','Gold Leaf Celebration Cake','cakes',12000,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/cake.jpg',true,true,'Two tiers of vanilla sponge with buttercream, gold leaf and fresh roses. Serves 16–20.'),
('noir-gift-box','Noir Luxury Gift Box','gift-boxes',9500,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/giftbox.jpg',true,true,'Nine handmade chocolate truffles and a sandalwood scented candle in a black keepsake box.'),
('diamond-pendant','Petite Diamond Pendant','jewelry',26000,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/jewelry.jpg',true,true,'18k gold-plated chain with a delicate solitaire pendant, presented in a velvet case.'),
('gentleman-set','Gentleman''s Accessory Set','accessories',14000,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/accessories.jpg',false,false,'Leather wallet, silk scarf and classic watch, gift-wrapped together.'),
('wooden-train','Pastel Wooden Toy Set','toys',5500,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/toys.jpg',true,false,'Eco-friendly wooden train and stacking rings, finished with child-safe paints.'),
('keepsake-box','Engraved Keepsake Box','personalized',6800,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/personalized.jpg',true,true,'Solid wood box engraved with a name or date of your choice. Add the text in your gift message.'),
('rose-dozen','A Dozen Blush Roses','flowers',5900,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/flowers.jpg',true,false,'Twelve long-stem blush roses with seasonal greenery.'),
('mini-bear','Mini Ribbon Bear','teddy-bears',2500,'https://zciljjzmjpbazozqkljy.supabase.co/storage/v1/object/public/product-images/seed/teddy.jpg',true,false,'A pocket-sized 18 cm version of our classic cream bear.');