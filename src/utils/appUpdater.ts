import { getLocalDateKey } from './dates';

export const GITHUB_REPO = 'mohammedshezin07-netizen/deengym';
export const CURRENT_APP_VERSION = '1.7.13';

const LAST_CHECK_KEY = 'deengym_last_update_check_at';
const DISMISSED_VERSION_KEY = 'deengym_dismissed_update_version';
const LAST_PROMPT_DATE_KEY = 'deengym_last_update_prompt_date';
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 5000;

export type AppUpdateResult =
  | { status: 'idle' }
  | { status: 'up-to-date' }
  | { status: 'offline-or-error' }
  | {
      status: 'update-available';
      latestVersion: string;
      downloadUrl: string;
      releaseNotes: string;
    };

interface GitHubAsset {
  name?: unknown;
  browser_download_url?: unknown;
}

interface GitHubReleasePayload {
  tag_name?: unknown;
  html_url?: unknown;
  body?: unknown;
  assets?: unknown;
}

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Compares two semantic version strings (major.minor.patch).
 * Returns >0 if `remote` is newer than `current`, 0 if equal, <0 if older.
 */
export function compareSemver(remote: string, current: string): number {
  const rParts = normalizeVersion(remote)
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const cParts = normalizeVersion(current)
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(3, rParts.length, cParts.length);
  for (let i = 0; i < len; i += 1) {
    const r = rParts[i] ?? 0;
    const c = cParts[i] ?? 0;
    if (r !== c) return r - c;
  }
  return 0;
}

export function isDismissedUpdateVersion(version: string): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_VERSION_KEY) === normalizeVersion(version);
  } catch {
    return false;
  }
}

export function dismissUpdateVersion(version: string): void {
  try {
    window.localStorage.setItem(DISMISSED_VERSION_KEY, normalizeVersion(version));
  } catch {
    // Ignore storage errors in restricted webviews
  }
}

export function hasShownUpdatePromptToday(): boolean {
  try {
    return window.localStorage.getItem(LAST_PROMPT_DATE_KEY) === getLocalDateKey();
  } catch {
    return false;
  }
}

export function markUpdatePromptShownToday(): void {
  try {
    window.localStorage.setItem(LAST_PROMPT_DATE_KEY, getLocalDateKey());
  } catch {
    // Ignore storage errors in restricted webviews
  }
}

/**
 * Strips raw markdown clutter from GitHub Release notes and returns 2-4 concise bullet lines.
 */
export function parseReleaseNotesBullets(rawBody: string, maxItems = 4): string[] {
  if (!rawBody || !rawBody.trim()) return [];

  const cleanLine = (line: string): string =>
    line
      .replace(/^\s*(?:[-*•+]|\d+\.)\s+/, '')
      .replace(/^\s*#+\s+/, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const lines = rawBody
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[-_=]{3,}$/.test(l))
    .map(cleanLine)
    .filter((l) => l.length >= 4);

  const items: string[] = [];
  if (lines.length === 1 && lines[0].length > 95 && /[.!;]/.test(lines[0])) {
    const parts = lines[0]
      .split(/(?<=[.!;])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 4);
    for (const p of parts) {
      if (items.length >= maxItems) break;
      items.push(p.length > 110 ? `${p.slice(0, 107).trimEnd()}…` : p);
    }
    return items;
  }

  for (const l of lines) {
    if (items.length >= maxItems) break;
    items.push(l.length > 110 ? `${l.slice(0, 107).trimEnd()}…` : l);
  }
  return items;
}

export function openUpdateDownload(url: string): void {
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    // Silently ignore if blocked
  }
}

/**
 * Lightweight, 100% offline-safe GitHub Releases update checker.
 * - Never throws unhandled rejections.
 * - Silent `{ status: 'idle' }` when offline or placeholder repo is still configured.
 * - Rate-limited to once per 24h when `force === false`.
 */
export async function checkForAppUpdate(force = false): Promise<AppUpdateResult> {
  try {
    if (GITHUB_REPO.includes('YOUR_USERNAME') || !GITHUB_REPO.includes('/')) {
      return force ? { status: 'up-to-date' } : { status: 'idle' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return force ? { status: 'offline-or-error' } : { status: 'idle' };
    }

    if (!force) {
      try {
        const lastRaw = window.localStorage.getItem(LAST_CHECK_KEY);
        const lastMs = lastRaw ? Number(lastRaw) : 0;
        if (Number.isFinite(lastMs) && Date.now() - lastMs < CHECK_INTERVAL_MS) {
          return { status: 'idle' };
        }
      } catch {
        // Proceed if localStorage unavailable
      }
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const response = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
        {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json' },
        },
      );
      if (!response.ok) {
        return { status: 'offline-or-error' };
      }
      const data = (await response.json()) as GitHubReleasePayload;
      const rawTag = typeof data.tag_name === 'string' ? data.tag_name : '';
      const latestVersion = normalizeVersion(rawTag);
      if (!latestVersion) {
        return { status: 'offline-or-error' };
      }

      try {
        window.localStorage.setItem(LAST_CHECK_KEY, String(Date.now()));
      } catch {
        // Ignore storage write errors
      }

      if (compareSemver(latestVersion, CURRENT_APP_VERSION) > 0) {
        const assets = Array.isArray(data.assets) ? (data.assets as GitHubAsset[]) : [];
        const apkAsset = assets.find(
          (a) =>
            typeof a.name === 'string' &&
            a.name.toLowerCase().endsWith('.apk') &&
            typeof a.browser_download_url === 'string',
        );
        const fallbackUrl = typeof data.html_url === 'string' ? data.html_url : '';
        const downloadUrl =
          typeof apkAsset?.browser_download_url === 'string'
            ? apkAsset.browser_download_url
            : fallbackUrl;

        if (!downloadUrl) {
          return { status: 'offline-or-error' };
        }

        return {
          status: 'update-available',
          latestVersion,
          downloadUrl,
          releaseNotes: typeof data.body === 'string' ? data.body.trim() : '',
        };
      }

      return { status: 'up-to-date' };
    } finally {
      window.clearTimeout(timerId);
    }
  } catch {
    return { status: 'offline-or-error' };
  }
}
