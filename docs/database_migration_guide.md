# Database Migration Guide: Migrating to a New Supabase Account

If you do not have access to the previous Supabase account or database, you can migrate to a brand new Supabase project using the consolidated migration and seed files included in this project.

All database schema definitions (categories, products, user roles, admin privileges, support messages, sales payments, storage policies) and all **88 live products and categories** (with images, prices in NGN, stock statuses, descriptions, and slugs) are fully preserved.

---

## Option 1: Quick 1-Click Migration via Supabase SQL Editor (Recommended)

1. **Create a new Supabase Project**:
   - Go to [database.new](https://database.new) or [Supabase Dashboard](https://supabase.com/dashboard).
   - Sign in or create a new account, then click **New project**.
   - Note down your project reference ID, database password, API URL, and keys.

2. **Run the Consolidated Migration Script**:
   - In your new Supabase project dashboard, open the **SQL Editor** from the left sidebar.
   - Click **New query**.
   - Copy the full contents of:
     `supabase/migrations/20261111_full_database_migration.sql`
   - Paste it into the SQL Editor and click **Run**.
   - All tables, constraints, RLS policies, functions, storage configs, and all 88 products will be created instantly.

3. **Verify in Table Editor**:
   - Go to the **Table Editor** in Supabase.
   - You will see:
     - `categories`: 8 rows
     - `products`: 88 rows
     - `user_roles`, `admin_users`, `support_messages`, `sales_payments`
   - Go to **Storage**:
     - The `product-images` bucket is registered with read policies.

4. **Assign Yourself Admin Role (Optional for Shop Management)**:
   - Go to **Authentication** in Supabase and sign up with your email.
   - Run this SQL query in the SQL Editor to grant yourself admin permissions:
     ```sql
     INSERT INTO public.user_roles (user_id, role)
     SELECT id, 'admin'::public.app_role FROM auth.users WHERE email = 'your-email@example.com';

     INSERT INTO public.admin_users (user_id)
     SELECT id FROM auth.users WHERE email = 'your-email@example.com';
     ```

---

## Option 2: Automated Migration via Script

If you have your new Supabase database connection string (from Project Settings -> Database -> Connection string URI):

```bash
node scripts/migrate-to-new-database.js "postgres://postgres.[YOUR-PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"
```

---

## Updating Environment Variables

Once your new database is set up, update `.env` in the root of your project:

```env
# New Supabase Project Credentials
SUPABASE_PROJECT_ID="your-new-project-id"
SUPABASE_URL="https://your-new-project-id.supabase.co"
SUPABASE_PUBLISHABLE_KEY="your-new-anon-publishable-key"

VITE_SUPABASE_PROJECT_ID="your-new-project-id"
VITE_SUPABASE_URL="https://your-new-project-id.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-new-anon-publishable-key"

# Optional: Service role key for admin server operations
SUPABASE_SERVICE_ROLE_KEY="your-new-service-role-key"
```

Restart your dev server:
```bash
npm run dev
```
The site will immediately load all products from your new database!
