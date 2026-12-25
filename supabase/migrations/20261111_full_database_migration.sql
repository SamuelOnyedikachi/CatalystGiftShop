-- ==============================================================================
-- Catalyst Gift Shop - Full Database Migration & Seed Script
-- ==============================================================================
-- Run this in the SQL Editor of your target Supabase project / Postgres database.
-- It creates all required schemas, tables, functions, RLS policies, and inserts
-- all categories and all 88 catalog products.
-- ==============================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create Enums
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin', 'user');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
  slug text PRIMARY KEY,
  name text NOT NULL,
  image_url text,
  sort_order int NOT NULL DEFAULT 0
);

GRANT SELECT ON public.categories TO anon, authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Categories are public" ON public.categories;
CREATE POLICY "Categories are public" ON public.categories
  FOR SELECT TO anon, authenticated USING (true);

-- 4. Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category_slug text NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE,
  price_cents int NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'NGN',
  description text NOT NULL DEFAULT '',
  image_url text,
  image_urls text[] NOT NULL DEFAULT '{}',
  in_stock boolean NOT NULL DEFAULT true,
  hidden boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  quantity integer NOT NULL DEFAULT 10 CHECK (quantity >= 0),
  promotion_enabled boolean NOT NULL DEFAULT false,
  promotion_published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS products_category_idx ON public.products(category_slug);
CREATE INDEX IF NOT EXISTS products_created_at_idx ON public.products(created_at DESC);

GRANT SELECT ON public.products TO anon, authenticated;
-- Table privileges are required in addition to the row-level admin policies below.
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Visible products are public" ON public.products;
CREATE POLICY "Visible products are public" ON public.products
  FOR SELECT TO anon, authenticated USING (hidden = false);

-- 5. User Roles & Admin Check
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own roles" ON public.user_roles;
CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role, anon;

-- Admin Users Table (Secondary Admin Membership Compatibility)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.admin_users TO authenticated;
GRANT ALL ON public.admin_users TO service_role;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can check their own admin membership" ON public.admin_users;
CREATE POLICY "Users can check their own admin membership"
  ON public.admin_users FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
      OR EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role, anon;

-- Admin policies on products & categories
DROP POLICY IF EXISTS "Admins read all products" ON public.products;
CREATE POLICY "Admins read all products" ON public.products
  FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can add products" ON public.products;
CREATE POLICY "Admins can add products" ON public.products
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update products" ON public.products;
CREATE POLICY "Admins update products" ON public.products
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can remove products" ON public.products;
CREATE POLICY "Admins can remove products" ON public.products
  FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can add categories" ON public.categories;
CREATE POLICY "Admins can add categories" ON public.categories
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can edit categories" ON public.categories;
CREATE POLICY "Admins can edit categories" ON public.categories
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can remove categories" ON public.categories;
CREATE POLICY "Admins can remove categories" ON public.categories
  FOR DELETE TO authenticated USING (public.is_admin());

-- 6. Support Messages Table & Function
CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name text NOT NULL CHECK (char_length(sender_name) BETWEEN 1 AND 120),
  sender_email text NOT NULL CHECK (char_length(sender_email) BETWEEN 3 AND 254),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 160),
  message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 5000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_messages_created_at_idx ON public.support_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS support_messages_sender_email_created_at_idx ON public.support_messages(lower(sender_email), created_at DESC);
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;

DROP POLICY IF EXISTS "Admins can read support messages" ON public.support_messages;
CREATE POLICY "Admins can read support messages"
  ON public.support_messages FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update support messages" ON public.support_messages;
CREATE POLICY "Admins can update support messages"
  ON public.support_messages FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.submit_support_message(
  p_sender_name text,
  p_sender_email text,
  p_subject text,
  p_message text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_email text := lower(trim(p_sender_email));
  message_id uuid;
BEGIN
  IF char_length(trim(p_sender_name)) NOT BETWEEN 1 AND 120
    OR char_length(normalized_email) NOT BETWEEN 3 AND 254
    OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    OR char_length(trim(p_subject)) NOT BETWEEN 3 AND 160
    OR char_length(trim(p_message)) NOT BETWEEN 10 AND 5000 THEN
    RAISE EXCEPTION 'Invalid support message';
  END IF;

  IF (
    SELECT count(*)
    FROM public.support_messages
    WHERE lower(sender_email) = normalized_email
      AND created_at > now() - interval '1 hour'
  ) >= 5 THEN
    RAISE EXCEPTION 'Message limit reached. Please try again later.';
  END IF;

  INSERT INTO public.support_messages (user_id, sender_name, sender_email, subject, message)
  VALUES (auth.uid(), trim(p_sender_name), normalized_email, trim(p_subject), trim(p_message))
  RETURNING id INTO message_id;

  RETURN message_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_support_message(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_support_message(text, text, text, text) TO anon, authenticated, service_role;

-- 7. Sales Payments Table
CREATE TABLE IF NOT EXISTS public.sales_payments (
  reference text PRIMARY KEY CHECK (char_length(reference) BETWEEN 1 AND 160),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
  source text NOT NULL CHECK (source IN ('paystack', 'manual')),
  customer_email text CHECK (customer_email IS NULL OR char_length(customer_email) <= 254),
  paid_at timestamptz NOT NULL,
  reconciled_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source = 'paystack' AND reconciled_by IS NULL) OR (source = 'manual' AND reconciled_by IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS sales_payments_paid_at_idx ON public.sales_payments(paid_at DESC);
ALTER TABLE public.sales_payments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.sales_payments TO authenticated;
GRANT ALL ON public.sales_payments TO service_role;

DROP POLICY IF EXISTS "Admins can view sales payments" ON public.sales_payments;
CREATE POLICY "Admins can view sales payments"
  ON public.sales_payments FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can reconcile confirmed payments" ON public.sales_payments;
CREATE POLICY "Admins can reconcile confirmed payments"
  ON public.sales_payments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND source = 'manual' AND reconciled_by = auth.uid());

-- 8. Storage Setup (product-images bucket)
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Product images readable" ON storage.objects;
CREATE POLICY "Product images readable" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admins upload product photos" ON storage.objects;
CREATE POLICY "Admins upload product photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins remove product photos" ON storage.objects;
CREATE POLICY "Admins remove product photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND public.is_admin());

-- 9. Seed Categories
INSERT INTO public.categories (slug, name, image_url, sort_order) VALUES
('flowers','Flowers','https://catalystgiftshop.online/wp-content/uploads/2025/09/kf-Sa8b23ebc621948d28ff5b53c5f386024B.webp',1),
('teddy-bears','Teddy Bears','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-Hd15d876f59184903bc9ec29b40b31d476.webp',2),
('cakes','Cakes','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-S30ff99446725424cbfe057cb5f151e19P.webp',3),
('gift-boxes','Gift Boxes','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-Scd19fcb082e046fcb91ca28e7e692c121.webp',4),
('jewelry','Jewelry','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-Scc797bbe4cea43349ef43bfb6ddddb9eQ.webp',5),
('accessories','Accessories','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-S0e96451439994cca93abaffbb06b7183v.webp',6),
('toys','Toys','https://catalystgiftshop.online/wp-content/uploads/2025/09/kf-S8767aff8b450429faee1cbe3d9a5709bG.webp',7),
('personalized','Personalized','https://catalystgiftshop.online/wp-content/uploads/2026/08/kf-S1ac87f07816a4546823f78d239471f36M.webp',8)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  image_url = EXCLUDED.image_url,
  sort_order = EXCLUDED.sort_order;

-- 10. Seed All 88 Products
INSERT INTO public.products (slug, name, category_slug, price_cents, currency, description, image_url, image_urls, in_stock, featured, quantity, created_at)
SELECT 'cgs-' || v.id, v.n,
  CASE v.c
    WHEN 'g' THEN 'gift-boxes'
    WHEN 't' THEN 'teddy-bears'
    WHEN 'j' THEN 'jewelry'
    WHEN 'p' THEN 'personalized'
    WHEN 'a' THEN 'accessories'
    WHEN 'f' THEN 'flowers'
    WHEN 'y' THEN 'toys'
  END,
  v.price * 100,
  'NGN',
  v.n,
  'https://catalystgiftshop.online/wp-content/uploads/' || v.img,
  ARRAY['https://catalystgiftshop.online/wp-content/uploads/' || v.img],
  true,
  v.ord <= 8,
  10,
  now() - (v.ord || ' minutes')::interval
FROM (VALUES
(1,31960,'LUCKY FOX 2PCS Light Luxury Gift Box Set Watch Bracelet Simple and Fashionable Women’s Square Quartz Watch Reloj Festival Gift','g',31805,'2026/08/kf-S30ff99446725424cbfe057cb5f151e19P.webp'),
(2,31921,'High Quality 4 Colors Teddy Bear With Scarf Stuffed Animals Bear Plush Toys Doll Pillow Kids Lovers Birthday Baby Gift','t',90000,'2026/08/kf-Hd15d876f59184903bc9ec29b40b31d476.webp'),
(3,31918,'Fashion Luxury Women Gold Watch Bracelet Necklace 6Pcs Set Ladies Diamond Quartz Wristwatch Valentine’s Day Mother’s Day Gift','j',45000,'2026/08/kf-Scc797bbe4cea43349ef43bfb6ddddb9eQ.webp'),
(4,31912,'3/4/5PCS Fashion Rhinestone Women’s Watch Flowers Printed Leather Band Female Quartz Watches Bracelets Set (Without Box)','j',35000,'2026/08/kf-S9a06f73a58fa4fa09b94519f7cfcd10d3.webp'),
(5,31904,'Original Women Perfume 105ml Gift Box Four Piece Set Fresh Lasting Fragrance Eau De Parfum Plant Floral Scent Fresh','g',30000,'2026/08/kf-Scd19fcb082e046fcb91ca28e7e692c121.webp'),
(6,31883,'Customized Photos Love Letter Photo Frame Customized Confession Letters Photos Picture Frame Personal Commemorative Gift','p',40415,'2026/08/kf-S1ac87f07816a4546823f78d239471f36M.webp'),
(7,31872,'Wholesale Inlay Meteorite Abalone Shell Rings 8mm Men Stainless Steel Rings For Men Women Wedding Engagement Band Jewelry','j',20995,'2026/08/kf-S8d20007223824a1488b91b454b97c44c9.webp'),
(8,31866,'30L Tactical Backpack Assault Backpack Molle 3P Camping Hunting Backpacks Camo 3 Day Rucksack Men Hiking Outdoor Travel Backpack','a',49687,'2026/08/kf-S0e96451439994cca93abaffbb06b7183v.webp'),
(9,31859,'Tactical Military Baseball Caps Camouflage Army Soldier Combat Paintball Men Women Outdoor Sport Adjustable Snapback Sun Hats','a',33990,'2026/08/kf-S16310d9c8ca24fffb2764a61dbe63032f.webp'),
(10,31845,'Luxury Silver Color Heart Ring for Women Exquisite Fashion Metal Inlaid White Zircon Stones Wedding Ring Engagement Jewelry','j',15899,'2026/08/kf-S3703503fddcc4cba9d5893f0505419196.webp'),
(11,31793,'Customized Ceramic Magic Mug Pour in hot water pictures display mugs Print Picture Photo LOGO Text Hot Water Change Color cup','p',45000,'2025/09/kf-Sd23bbdfa60c64b8cb31437e56f7a31ecz.webp'),
(12,31774,'6 Colors Crystal Glass Rose Flower Figurines Craft Valentine’s Day Favors X’mas Lovers’ Gift Souvenir Home Wedding Decoration','f',25000,'2025/09/kf-Sa8b23ebc621948d28ff5b53c5f386024B.webp'),
(13,31766,'High Quality Men’s Luxury Belt Fashion Quartz Watch Men Round Business Student Sport Waterproof Glow Clock','j',35000,'2025/09/kf-S236c1de03e1b4e03aeeb20a0ec1eba9ds.webp'),
(14,31747,'Fashion Women Handbags Tassel PU Leather Totes Bag Top-handle Embroidery Crossbody Bag Shoulder Bag Lady Simple Style Hand Bags','a',50000,'2025/09/kf-Sb939eaab637f4898a6ac12f66821caed5.webp'),
(15,31727,'Crocodile Print Women Handbags Purse Tote Bags Adjustable Strap Top Handle Bag Large Capacity Crossbody Bags Work Travel Gift','a',50000,'2025/09/kf-S92e59053ceb84ad2adee483c16094424p.webp'),
(16,31713,'60cm-120cm Giant Panda Plush Toys Soft Sleep Pillow Cartoon Animal Bear Stuffed Baby Doll Classic Kids Birthday Christmas Gifts','t',60000,'2025/09/kf-S71e7989012854306b17a97167f44d1c0Z.webp'),
(17,31696,'Men Quartz Watches Alloy Dial Business Men Watch PU Leather Strap Big Dial Square Sports Watch Cool Black Wristwatch for Man','j',37000,'2025/09/kf-Sa6215aaf9b6b456d9affb1a700e5e5962.webp'),
(18,31686,'2025 Smart Watch 8 in 1 Necklace Earrings Bracelet Ring A58 Plus Reloj Montre intelligente Luxury Jewelry Smartwatch PK A59 Plus','j',65000,'2025/09/kf-Sf2df3b35564945cca2a2f741596175beB.webp'),
(19,31662,'Men’s Watch Suit Leather Strap Glasses Wallet Keychain Large Dial','a',85000,'2025/09/kf-Sbc2621ee04894eeba6f7ecc49bb19f41t.webp'),
(20,31651,'Jellyfish Cartoon LED Night Light Voice Control Gradient Cute Rotating Jellyfish Hanging Bedside Lamp RGB Table Lamps Room Decor','y',38000,'2025/09/kf-S8767aff8b450429faee1cbe3d9a5709bG.webp'),
(21,31631,'Fashion Crystal Bride Jewelry Set Rhinestone Silver-plated Wedding Dress Banquet Necklace Earring Set Ladies Gift','j',35000,'2025/09/kf-H66a64d46a4a44d25a60b451e02899f5cq.webp'),
(22,31616,'Bedroom Crystal Touch Dimming Night Light Girls Room Home Decor Aesthetics USB Bedside LED Ambient Table 3d Moon Lamp','y',35000,'2025/09/kf-S21855ccbe2e241abaf4a3db2283ab04fi.webp'),
(23,31605,'Luxury Exquisite Silver Color Princess Ring for Women Fashion Inlaid White Zircon Stones Wedding Rings Set Engagement Jewelry','j',35000,'2025/09/kf-Sed713a8e0df241189983a1f3b4e1b124w.webp'),
(24,31591,'Women’s Quartz Watch Gold Luxury Women Ring Necklace Earring Rhinestone Fashion Wristwatch Casual Ladies Watches Jewelry Set','j',35000,'2025/09/kf-Sb04a2c26edab488ea4b4af139e6467cfq.webp'),
(25,31559,'Large-capacity women’s bags in Europe and the United States retro shoulder bag classic letters PU commuter handbags women','a',60000,'2025/08/kf-S1b5face146fb485cbbf63a1c011f0587B.webp'),
(26,31547,'New Fashionable Large Capacity Crocodile Pattern Handbag Trendy Women’s Crossbody Bag Quality Single Shoulder Bag','a',65000,'2025/08/kf-S7aee1225bbd746bab85a3ff08428a386E.webp'),
(27,31527,'Reloj Hombre Men’s Luxury 3-Piece Business Watches Mens Full Calendar Leisure Sports Watch Men Stainless Steel Quartz Wristwatch','j',35000,'2025/08/kf-S02f38dc0e8e34acdb97756dc7a62e7eb6.webp'),
(28,31512,'1PC Cute Large Size 90cm Stuffed Teddy Bear Plush Toy Big Embrace Bear Doll Lovers/Christmas Gifts Birthday Gift','t',65000,'2025/08/kf-HTB1DBQKgr5YBuNjSspoq6zeNFXaD.webp'),
(29,31477,'jingyuqin 2/3/4 B Keyless Entry Remote Car Key For Mercedes Benz Year 2000+ Supports Original NEC and BGA','a',35000,'2025/08/kf-H115c738446ed4d628920b025eceede8fJ.webp'),
(30,31463,'Customized Photos Square Wood Photo Frame For Wall Hanging Wood Picture Frame Stand For Pictures Photo Decor Commemorative Gift','p',49000,'2025/08/kf-S10d8d3e084604e9fa134e397e4a7861fQ.webp'),
(31,31312,'180g Custom Women Men Customised Printed 100% Cotton Short Sleeve Your Logo Photo Brand Text Tee Personalize Graphic Clothing','p',39000,'2025/08/kf-S90a1785ab235488aa2216b957aa43991k.webp'),
(32,31177,'Custom T shirt Women Men Customised Printed 100% Cotton Short Sleeve Your Logo Photo Brand Text Tee Personalize Graphic Clothing','p',39000,'2025/08/kf-S72eeafeefca34093bd954fa47be1c4e5I.webp'),
(33,31167,'MaiLun 1pc Custom Photo Heart Locket Pendant Necklace Women Necklace Personalized Souvenir Gift','p',35000,'2025/08/kf-S6d3dc6303d1b4ae7bcc9913a917326f8l.webp'),
(34,31134,'35mm Custom Made Photo Circle Necklace Hip Hop Round Pendant Iced Out Cubic Zircon Fashion Jewelry Gift for him/her','p',48000,'2025/08/kf-Sf72f8dc16132432ea51d46ce34010431V.webp'),
(35,31132,'Semi-circle Key Blank B009 Locksmith Blank Keys [20pcs/lot]','a',55000,'2025/08/kf-S8766344bf3704fa99958c2eb14cdcf88U.webp'),
(36,31125,'6PC D-322GB Is Suitable for Large Handle Cardless Bailey Straight Bar Bailey Key Blanks and Civilian Computer Key Blanks','a',35000,'2025/08/kf-Se1de615f408e49f4a24a1445e97827ffY.webp'),
(37,31123,'YP503 House Key blanks Locksmith Supplies Home Blank keys 3 pieces/ lot','a',45000,'2025/08/kf-UTB8cQzqz8ahduJk43Jaq6zM8FXaG.webp'),
(38,31119,'25PCS/LOT House Home Door Key Blanks Locksmith Supplies B064 Blank Keys','a',35000,'2025/08/kf-S6cef3f7806c94806b76a15023fc95f60U.webp'),
(39,31103,'Book Light LED Moon Light Galaxy Light, Moon Night Light, Girl, Boy, Child Birthday Gift, Bedroom Decoration Indoor lighting','y',25000,'2025/08/kf-S07809ef61b4841389f9bbb113197a984X.webp'),
(40,31092,'2pcs/set Custom name anniversary couple Bracelet titanium steel 18K gold plating high quality jewelry gift for men and women','p',30000,'2025/08/kf-S0d192f6231bb4b53b48c6736b53202d9Z.webp'),
(41,31070,'Unique 3D Crystal Ball Night Light Led Lamp Bedside Table Glowing Galaxy Lamp Saturn Planets Moon Children Birthday Gift Toy 5cm','y',30000,'2025/08/kf-S770c78f1a15d40f197331a86c2d07f8a7.webp'),
(42,30957,'Men’s Running Tracksuit Anime Print Training Fitness Sportswear Set Compression Leggings Sport Gym Performance Shorts Rash Guard','a',35000,'2025/08/kf-Sbfd15f82074e4ca0865e47fc0045e649C.webp'),
(43,30887,'Oversized Men 7XL Polo Shirt 8XL 2025 Summer 95% Cotton Breathable Short Sleeve Collar Business Shirt Golf Man Top Clothes','a',30000,'2025/08/kf-Sb626c70b87e94e6aa6750f65552f56c9e.webp'),
(44,30875,'Romantic Love 3D Acrylic Led Lamp for Home Children’s Night Light Table Lamp Birthday Party Decor Valentine’s Day Bedside Lamp','y',30000,'2025/08/kf-S04a11b99a7bb49ca8fa4661cd798e565X.webp'),
(45,30863,'Soap Rose Bundle Gift Box for Girls Valentine’s Day Teacher’s Day Gift Suitable for Party Housewives Birthday Graduation Gift','f',35000,'2025/08/kf-S8bdf41dc31e04c5ca8b6c469e2584752u.webp'),
(46,30818,'3.4 Fl. Oz/100ML Original Armaf 9AM 9PM Rebel Cologne for Men Men Eau De Toilette Arabic Perfume Women Men Noble High Quality','g',35000,'2025/08/kf-S5f6cac409c7e4001ad0b514f6387395cz.webp'),
(47,30810,'Orientica Royal Amber Rouge Oud Saffron Men Women Eau De spray Unisex Neutral Glass Bottle Rose Cologne long lasting smell','g',35000,'2025/08/kf-S6b608c8a429e4503b9244404269db43eI.webp'),
(48,30802,'Top Selling Brand Eau De Toilette for Men – Fresh Romantic Fougere Scent Woody Notes 50ml Cologne Perfume Long Lasting','g',50000,'2025/08/kf-Sc793e61b8a6d4855a1d059e2c68ac54fX.webp'),
(49,30794,'Lattafa Asad Bourbon Eau De Parfum Spray 3.4 oz (100ml) Unisex New in Box Sealed Original','g',35000,'2025/08/kf-S11d527351c1f4bccb532889f0455b6e4K.webp'),
(50,30783,'High Quality Perfume Men 100ml Pheromone Fragrance Spray Perfumes Masculinos Lasting Cologne Scent Parfum Herren Original Brand','g',60000,'2025/08/kf-S2ca431374cfe49a1acb4f8eba378c183N.webp'),
(51,30747,'2024 New Men’s Running Shoes Summer Outdoor Mesh Breathable Sneakers for Mens Male Lightweight Shock Absorption Sports Shoes','a',60000,'2025/08/kf-S11f03fb0b2fc4574b4444092c2edb87de.webp'),
(52,30730,'Glass Rhinestones Party Gold Clutch Purse Evening Bags Luxury Designer Women’s Handbag Mini Square Tassel Bags','a',45000,'2025/08/kf-S1a676c33f4a047ca853db61881ed4886P.webp'),
(53,30718,'Fashion Elegant Clutch Bag New 2023 Hot Selling Chain Dinner Bag Bride Bridesmaid Lady Handbag Factory Outlet','a',35000,'2025/08/kf-Sb704ae6769ee4ce39e711dd0a51ac06c6.webp'),
(54,30666,'Popular In Nigeria Exquisite Evening Bags With Diamond Design Fashion Handle Clutch Rhinestone Embellished Long Chain Bag','a',50000,'2025/08/kf-S0e33d0c83a1a4864a866fbb45cf7b97eh.webp'),
(55,30640,'Luxury High Design Women Evening Bag Brand Party Banquet Glitter Bag for Ladies Wedding Clutch Handbag Shoulder Bag Chain Bolsas','a',35000,'2025/08/kf-Sc29ee4c6f913458087846801f42a6cbf5.webp'),
(56,30377,'2025 Luxury Prong Setting-Rings For Women With Deep Blue Zircon Stone Anniversary Gift Wife Micro Paved Middle','j',35000,'2025/08/kf-S56d59c038ad94727989a0e3959f3bc0ae.webp'),
(57,30366,'Graduation season gift small sunflower plastic set Mother’s Day send wife send mother Valentine’s Day eternal flower gift Birthday','f',35000,'2025/08/kf-Scdbbabfceb7c40988930a559af039e5cA.webp'),
(58,30273,'Classic Wedding Rings Big Cubic Zircon Couple Rings Stainless Steel for Men Women Wedding Engagement Charm Jewelry Accessories','j',35000,'2025/08/kf-Se8303bee534b4fdc9bce820d3f929e59G.webp'),
(59,30173,'Huitan Aesthetic Brilliant Heart Designed Rings for Women Shiny Cubic Zirconia Finger Accessories Exquisite Engagement Jewelry','j',35000,'2025/08/kf-S0356e849623d4d8b8715901d5fa2eb5bO.webp'),
(60,30142,'Classic Wedding Band Finger Ring for Female 925 Sterling Silver High Class AAA Zircon Stones Charming Party Jewellery','j',35000,'2025/08/kf-Sa2fbf779c31d4ecaab26902e7c3dbfc1D.webp'),
(61,30132,'ENCHEN Blackstone Electrical Rotary Shaver for Men 3D Floating Blade Washable Type-C USB Rechargeable Shaving Beard Machine','a',65000,'2025/08/kf-Sab08ed2eb4ef4ef48da842f3969fbbbfh.webp'),
(62,30117,'COLMI P81 Voice Calling Smart Watch Ultra 1.9 inch Screen 24H Health Monitor 100+ Sports Modes, Bluetooth Smartwatch Men Women','j',40000,'2025/08/kf-S193225ef6a144748b4b80b13427008aaT.webp'),
(63,30092,'For Huawei Xiaomi New Ultra Thin Smart Watch Women Screen Always Display Time Sports Bracelet Bluetooth Call Fashion Smartwatch','j',50000,'2025/08/kf-Sdcc344c2a08a490494e7e19e058a0151s.webp'),
(64,30015,'Valentine’s Day roses teddy bear animal plush toys for girls teddy bear dolls','t',55000,'2025/08/kf-S0f08b4e86adf477dbb8582a3f895853et.webp'),
(65,30004,'Nice New Hot High Quality 2 Colors Teddy Bear With Love Stuffed Animals Plush Toys Doll Pillow Kids Lovers Birthday Baby Gift','t',55000,'2025/08/kf-S40239a8e8ca7480092320b2f581c49e0g.webp'),
(66,29988,'Custom Photo Wooden Picture Frame For Walls 10X15 15X20 20X25cm Vintage Photo Frame Stand For Pictures Couple Commemorative Gift','p',35000,'2025/08/kf-S95ff661e14754d45ac45f49ac15c6a47M.webp'),
(67,29972,'3D Laser Engraved Moon with Whale Crystal Ball Night Light, Modern Polished Glass Decoration','y',50000,'2025/08/kf-Sb493b38225ad4e4cbd4e2c76c300f146f.webp'),
(68,29910,'25cm Artificial Teddy Rose Flower Bear with Box Romantic Valentines Day Gift Girlfriend Women Anniversary Wedding Party Supplies','t',35000,'2025/08/kf-Sa17c383276084509a414fb13cf909f7a4.webp'),
(69,29896,'Eternal Roses Gift Box with Design Necklace 100 Languages Love You Birthday Gifts for Her Women Wife Mom Girlfriend Valentines','f',45000,'2025/08/kf-Sf598fb0ce1354edc999e719d0d831e34V.webp'),
(70,29879,'DIY Custom envelopes letter, Valentine’s Day letter customization, friend blessing letters, Company documents print, Mail a letter','p',25000,'2025/08/kf-Sc8c2bd2aa2b74d60bd1e14185c5a05c0u.webp'),
(71,29857,'Forever Preserved Real Rose in Glass Dome Women Valentines Day Gifts Eternal Flower for Mother’s Day Anniversary Birthday','f',75000,'2025/08/kf-Safdb7b733d154367b13a7ed0c4156402c.webp'),
(72,29836,'Top Explosive Christmas Gift Apple Box Jewelry Rose Flower Box Girlfriend Birthday Party Valentine’s Day New Year Gift','f',65000,'2025/08/kf-Sb97abb87f8714c5cb17ffd7bea1386d6O.webp'),
(73,29821,'Heart Zircon 925 Silver Jewelry Sets Elegant Women’s Ring Earrings Necklace Wedding Bridal Engagement Accessories','j',30000,'2025/08/kf-S678ec467365e446eaad50c1ab3c0bbedm.webp'),
(74,29814,'2023 Hot Sale Bridal Wedding Jewelry Sets for Women 4 Pieces Wedding Party Zirconia Necklace Bracelet with Adjustable Chain','j',70000,'2025/08/kf-S222e2868da8b4e0fb90db623d0a3f262f.webp'),
(75,29802,'Fashion Stainless Steel Cross Pendant Necklace For Women Men Link Chain Charm Necklace Cool Boys Girls Punk Hip Hop Jewelry Gift','j',35000,'2025/08/kf-S86b1bde5ea0b415984b824108cc0fc1a1.webp'),
(76,29791,'Womens Watches 5Pcs Set Luxury Rhinestone Women Fashion Elegant Wristwatch Quartz Watch For Girl WristWatch Bracelet Gift','j',35000,'2025/08/kf-S39855ef8ca9140ea8da0d0ccb9318bd0Y.webp'),
(77,29780,'Sunflower Necklace Gift Box, Mother’s Day, Nurses’ Day, Thanksgiving, Christmas, fall gifts, anniversaries, graduation gifts','g',35000,'2025/08/kf-Sb4849c60771940adbf4b6f9198eb500fL.webp'),
(78,29695,'Stainless Steel Non Fading Minimalist Creative Plant Live Leaf Petal Flower Pendant Necklace Earrings Bracelet Jewelry Set','j',30000,'2025/08/kf-Saf626e6dc140487dadb77fb0e41426ebY.webp'),
(79,29687,'6PCS/Set Fashion Heart Women’s Watch Plastic Band Analog Golden Quartz Watches Butterfly Jewelry Set (Without Box)','j',35000,'2025/08/kf-Sfe991b196be84b3898515e84edf6c41fZ.webp'),
(80,29634,'Fashion Men Stainless Steel Watch Luxury Calendar Quartz Wrist Watch Mens Business Watches for Man Clock Montre Homme','j',40000,'2025/08/kf-S47dad591bfbb46438ad64c62b8ec427cQ.webp'),
(81,29586,'Artificial Rose Flowers Eternal Rose LED Light Foil Flower in Glass Cover Simulation Rose Flower Mothers Day Gifts Party Supply','f',35000,'2025/08/kf-Scbf4b66c4b6d4aa999bfe2642e3e4fdea.webp'),
(82,29518,'Men’s and Women’s Hooded Pullover, Customized Team Loose Casual Clothing, Fashionable and Personalized 80% Polyester, 20% Cotton','p',55000,'2025/08/kf-S2a0e9b5d8d8d4536b866b0ec330a00258.webp'),
(83,29504,'DIY Customized LOGO Printing Adjustable Pure Cotton Baseball Cap for Women Men Unisex Hats for Outdoor Sunscreen Windproof','p',35000,'2025/08/kf-Secfe679cda33402da5e0e8d4c64e10abJ.webp'),
(84,29487,'OLEVS Top Original Men Quartz Watch Green Waterproof Watch for Men Stainless Steel Quartz Men Luxury Watch Luminous Wristwatch','j',50000,'2025/08/kf-S77941a83322d4b908b88991b16ee1a58A.webp'),
(85,29465,'POEDAGAR Luxury Watch For Woman Elegant Waterproof Calendar Ladies Watch Rectangle Stainless Steel Quartz Women’s Watches Female','j',44692,'2025/08/kf-Sb784069a42d74b67bd96fad068c0f7f3p.webp'),
(86,29410,'25cm Artificial Teddy Rose Flower Bear with Box Romantic Valentines Day Gift Girlfriend Women Anniversary Wedding Party Supplies (Large)','t',45000,'2025/06/kf-Sfee7076161cd4adebc09c1b14c812f21s.webp'),
(87,29383,'New Stainless Steel Cross Pendant Necklace for Men Women Minimalist Gold Color Jewelry Male Female Necklaces Chokers Gifts 2024','j',30000,'2025/06/kf-S268430fd873f41b7a0a922b7a400cbf1b.webp'),
(88,29367,'8mm Men Rings Jewelry Black Groove Matte Stainless Steel Wedding Engagement Party Gift Anniversary Rings Jewelry','j',35000,'2025/06/kf-Scf0b83e3d03246fc81ca3e3a5e575013F.webp')
) AS v(ord, id, n, c, price, img)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category_slug = EXCLUDED.category_slug,
  price_cents = EXCLUDED.price_cents,
  currency = EXCLUDED.currency,
  description = EXCLUDED.description,
  image_url = EXCLUDED.image_url,
  image_urls = EXCLUDED.image_urls,
  in_stock = EXCLUDED.in_stock,
  featured = EXCLUDED.featured;

-- Migration complete! All categories, products, schemas, roles, and policies are configured.
