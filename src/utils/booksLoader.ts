import type { BookCatalogIndex, BookDocument } from '../types/books';

const bookCache = new Map<string, BookDocument>();
let catalogCache: BookCatalogIndex | null = null;

export async function loadBooksCatalog(): Promise<BookCatalogIndex> {
  if (catalogCache) return catalogCache;
  const res = await fetch('/data/books/index.json');
  if (!res.ok) {
    throw new Error(`Failed to load books catalog (${res.status})`);
  }
  const data = (await res.json()) as BookCatalogIndex;
  catalogCache = data;
  return data;
}

export async function loadBookByFilename(filename: string): Promise<BookDocument> {
  const cached = bookCache.get(filename);
  if (cached) return cached;
  const res = await fetch(`/data/books/${filename}`);
  if (!res.ok) {
    throw new Error(`Failed to load book ${filename} (${res.status})`);
  }
  const data = (await res.json()) as BookDocument;
  bookCache.set(filename, data);
  return data;
}
