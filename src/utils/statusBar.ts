import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';

const THEME_BG_COLORS: Record<string, string> = {
  amoled: '#000000',
  'midnight-gold': '#0C101C',
  slate: '#0f172a',
  forest: '#0a1612',
  light: '#f8fafc',
  cream: '#fbf8f1',
  sepia: '#f5ecd7',
};

const LIGHT_THEMES = new Set(['light', 'cream', 'sepia']);

/**
 * Syncs native Android status bar icon color & background with the active theme.
 * Dark icons on light themes (Paper/Light/Sepia), light icons on dark themes (Slate/AMOLED/Forest).
 */
export async function syncNativeStatusBar(theme: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const isLight = LIGHT_THEMES.has(theme);
    await StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark });
    const bg = THEME_BG_COLORS[theme] ?? '#000000';
    await StatusBar.setBackgroundColor({ color: bg });
  } catch {
    // Gracefully ignore on unsupported WebView/Android versions
  }
}
