-- Admin product CRUD needs SQL table privileges as well as RLS policies.
-- RLS still limits these mutations to rows approved by the existing admin policies.
GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
