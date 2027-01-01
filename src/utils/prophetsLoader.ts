import type { ProphetDocument, ProphetIndexFile } from '../types/prophets';

const prophetCache = new Map<string, ProphetDocument>();
let indexCache: ProphetIndexFile | null = null;

export async function loadProphetsIndex(): Promise<ProphetIndexFile> {
  if (indexCache) return indexCache;
  const res = await fetch('/data/prophets/index.json');
  if (!res.ok) {
    throw new Error(`Failed to load prophets index (${res.status})`);
  }
  const data = (await res.json()) as ProphetIndexFile;
  indexCache = data;
  return data;
}

export async function loadProphetByFilename(filename: string): Promise<ProphetDocument> {
  const cached = prophetCache.get(filename);
  if (cached) return cached;
  const res = await fetch(`/data/prophets/${filename}`);
  if (!res.ok) {
    throw new Error(`Failed to load prophet ${filename} (${res.status})`);
  }
  const data = (await res.json()) as ProphetDocument;
  prophetCache.set(filename, data);
  return data;
}
