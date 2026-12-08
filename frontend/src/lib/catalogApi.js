import { getJson } from "./looksApi";

// Public catalogue data (categories, collections, fabrics, products). Everything comes from the backend database.

export async function fetchCategories() {
  return (await getJson("/catalog/categories")).categories;
}

export async function fetchCollections() {
  return (await getJson("/catalog/collections")).collections;
}

export async function fetchFabrics() {
  return (await getJson("/catalog/fabrics")).fabrics;
}

// filters: { category, collection, fabric, featured, newArrival, bestSeller, fallInLove } (only truthy values are sent)
export async function fetchProducts(filters = {}) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value).map(([key, value]) => [key, String(value)]));
  const query = params.toString();
  return (await getJson(`/catalog/products${query ? `?${query}` : ""}`)).products;
}

export async function fetchProductBySlug(slug) {
  return (await getJson(`/catalog/products/${encodeURIComponent(slug)}`)).product;
}
