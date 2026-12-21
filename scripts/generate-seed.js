import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sqlPath = path.resolve(__dirname, "../supabase/migrations/20261111_full_database_migration.sql");
const sql = fs.readFileSync(sqlPath, "utf-8");

// Parse categories
const catRegex = /\('([^']+)',\s*'([^']+)',\s*'([^']+)',\s*(\d+)\)/g;
const categories = [];
let catM;
while ((catM = catRegex.exec(sql)) !== null) {
  categories.push({ slug: catM[1], name: catM[2], image: catM[3] });
}

// Parse products
const prodMatch = sql.match(/FROM \(VALUES\s*([\s\S]*?)\)\s*AS v/i);
const products = [];
if (prodMatch) {
  const lines = prodMatch[1].trim().split("\n");
  for (const line of lines) {
    const clean = line.trim().replace(/^\(/, "").replace(/\),?$/, "");
    const m = clean.match(/^(\d+),(\d+),'(.*)','([a-z])',(\d+),'(.*)'$/);
    if (m) {
      const ord = parseInt(m[1], 10);
      const id = m[2];
      const name = m[3].replace(/''/g, "'");
      const c = m[4];
      const catSlug =
        c === "g" ? "gift-boxes" :
        c === "t" ? "teddy-bears" :
        c === "j" ? "jewelry" :
        c === "p" ? "personalized" :
        c === "a" ? "accessories" :
        c === "f" ? "flowers" : "toys";
      const price = parseInt(m[5], 10);
      const img = "https://catalystgiftshop.online/wp-content/uploads/" + m[6];
      products.push({
        id: "cgs-" + id,
        name,
        category: catSlug,
        price,
        image: img,
        images: [img],
        description: name,
        inStock: true,
        featured: ord <= 8
      });
    }
  }
}

console.log(`Parsed ${categories.length} categories, ${products.length} products.`);
const outPath = path.resolve(__dirname, "../src/lib/catalog-seed.json");
fs.writeFileSync(outPath, JSON.stringify({ categories, products }, null, 2));
