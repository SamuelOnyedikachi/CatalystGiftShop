#!/usr/bin/env node
/**
 * Automated Database Migration Script for Catalyst Gift Shop
 *
 * Usage:
 *   node scripts/migrate-to-new-database.js <DATABASE_URL>
 *
 * Example:
 *   node scripts/migrate-to-new-database.js "postgres://postgres.newproject:password@aws-0-eu-central-1.pooler.supabase.com:6543/postgres"
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbUrl = process.argv[2] || process.env.NEW_DATABASE_URL || process.env.DATABASE_URL;

if (!dbUrl) {
  console.error("\x1b[31mError: No target DATABASE_URL provided.\x1b[0m\n");
  console.log("Usage:");
  console.log('  node scripts/migrate-to-new-database.js "postgres://postgres.[ref]:[password]@[host]:5432/postgres"\n');
  console.log("Alternatively, copy and paste the contents of:");
  console.log("  supabase/migrations/20261111_full_database_migration.sql");
  console.log("into your Supabase project's SQL Editor and click 'Run'.\n");
  process.exit(1);
}

const sqlPath = path.resolve(__dirname, "../supabase/migrations/20261111_full_database_migration.sql");
const sqlContent = fs.readFileSync(sqlPath, "utf-8");

console.log("Connecting to target database...");
const sql = postgres(dbUrl, { max: 1, ssl: "require" });

async function run() {
  try {
    console.log("Applying consolidated migration & seed data...");
    await sql.unsafe(sqlContent);
    console.log("\x1b[32m✔ Migration completed successfully!\x1b[0m");
    console.log("  - Schema, enums, tables, and RLS policies created.");
    console.log("  - 8 categories and 88 products inserted.");
    console.log("  - Storage policies configured.\n");
    console.log("Next steps:");
    console.log("1. Update your .env file with your new Supabase project credentials:");
    console.log("   VITE_SUPABASE_PROJECT_ID=\"<your-project-id>\"");
    console.log("   VITE_SUPABASE_URL=\"https://<your-project-id>.supabase.co\"");
    console.log("   VITE_SUPABASE_PUBLISHABLE_KEY=\"<your-publishable-key>\"");
    console.log("   SUPABASE_PROJECT_ID=\"<your-project-id>\"");
    console.log("   SUPABASE_URL=\"https://<your-project-id>.supabase.co\"");
    console.log("   SUPABASE_PUBLISHABLE_KEY=\"<your-publishable-key>\"");
    console.log("   SUPABASE_SERVICE_ROLE_KEY=\"<your-service-role-key>\"");
  } catch (err) {
    console.error("\x1b[31mMigration failed:\x1b[0m", err.message);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

run();
