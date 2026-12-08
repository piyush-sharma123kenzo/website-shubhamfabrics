// One-time import of the products that used to be hardcoded in the website (frontend/src/data/products.js).
// Safe to run again: existing categories, collections, fabrics and products are matched by slug and left unchanged.
//   npm run catalog:seed
import "dotenv/config";
import { products } from "../../frontend/src/data/products.js";
import { categories as categoryDefinitions } from "../../frontend/src/components/clothing/categories.js";
import { prisma } from "../src/lib/prisma.js";
import { slugify } from "../src/services/catalog.js";

async function upsertBySlug(model, data) {
  const existing = await model.findUnique({ where: { slug: data.slug }, select: { id: true } });
  if (existing) return { id: existing.id, created: false };
  const created = await model.create({ data, select: { id: true } });
  return { id: created.id, created: true };
}

async function main() {
  const categoryIds = new Map();
  const collectionIds = new Map();
  const fabricIds = new Map();
  const counts = { categories: 0, collections: 0, fabrics: 0, products: 0, skippedProducts: 0 };
  let order = 0;

  for (const item of products) {
    if (item.category && !categoryIds.has(item.category)) {
      const definition = categoryDefinitions.find((entry) => entry.slug === item.category);
      const result = await upsertBySlug(prisma.category, {
        name: definition?.name || item.categoryName || item.category,
        slug: item.category,
        subtitle: definition?.subtitle || null,
        description: definition?.description || null,
        subcategories: definition?.subcategories || [],
        displayOrder: ++order,
        status: "ACTIVE",
      });
      categoryIds.set(item.category, result.id);
      if (result.created) counts.categories++;
    }
    if (item.collection && !collectionIds.has(item.collection)) {
      const result = await upsertBySlug(prisma.collection, {
        name: item.collection,
        slug: slugify(item.collection),
        displayOrder: ++order,
        status: "ACTIVE",
      });
      collectionIds.set(item.collection, result.id);
      if (result.created) counts.collections++;
    }
    if (item.fabricSlug && !fabricIds.has(item.fabricSlug)) {
      const result = await upsertBySlug(prisma.fabric, {
        name: item.fabric || item.fabricSlug,
        slug: item.fabricSlug,
        description: item.fabricDescription || null,
        displayOrder: ++order,
        status: "ACTIVE",
      });
      fabricIds.set(item.fabricSlug, result.id);
      if (result.created) counts.fabrics++;
    }
  }

  let displayOrder = 0;
  for (const item of products) {
    displayOrder++;
    const slug = slugify(item.slug || item.name);
    if (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
      counts.skippedProducts++;
      continue;
    }
    // Looks are seeded first (npm run looks:seed). If the linked Look is missing, the product is imported without it.
    const look = item.lookSlug ? await prisma.look.findUnique({ where: { slug: item.lookSlug }, select: { id: true } }) : null;
    await prisma.product.create({
      data: {
        name: item.name,
        slug,
        subcategory: item.subcategory || null,
        description: item.description || null,
        story: item.story || null,
        fabricDescription: item.fabricDescription || null,
        careInstructions: item.careInstructions || null,
        details: item.details || [],
        categoryId: categoryIds.get(item.category) ?? null,
        collectionId: collectionIds.get(item.collection) ?? null,
        fabricId: fabricIds.get(item.fabricSlug) ?? null,
        lookId: look?.id ?? null,
        status: item.status === "active" ? "ACTIVE" : "DRAFT",
        isFeatured: Boolean(item.featured),
        isNewArrival: Boolean(item.newArrival),
        isBestSeller: Boolean(item.bestSeller),
        isFallInLove: Boolean(item.fallInLove),
        displayOrder,
      },
    });
    counts.products++;
  }

  console.log("Catalogue import finished:", counts);
}

main()
  .catch((error) => {
    console.error("Catalogue import failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
