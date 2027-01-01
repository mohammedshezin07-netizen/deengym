# Project Plan: Deen & Discipline (Offline-First Personal App)

## 1. App Metadata
- **App Name:** Deen & Discipline
- **Capacitor App ID:** `com.deendiscipline.app` (can be changed later before publishing)
- **Web Dir:** `dist`

## 2. Core Concept
A 100% offline-first Android mobile app built with React and Capacitor that strictly separates two spaces:
- **Deen Space (Spiritual):** Calm, distraction-free UI for Namaz (Fard, Sunnah, Nafl, Qaza), Full Offline Quran (Arabic, English, Simple English, Audio, Khatm Tracker), Duas, Mood-Based Quran Quotes, Adhkar/Tasbih, and Detailed Prophet Stories & Seerah.
- **Dunya Space (Discipline):** Clean, focused UI for Habit Tracking (with prayer-anchored routines, heatmaps, and excused days) and a **Simplified Gym Logger** (attendance status + customizable split/activity tags—no rep/weight counters).

## 3. Tech Stack
- **Frontend:** React + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`) + `lucide-react`
- **Offline Database:** `dexie` + `dexie-react-hooks` (IndexedDB wrapper for fast local persistence and 1-tap JSON backup/restore)
- **Offline Prayer & Qibla Engine:** `adhan` (astronomical calculation of prayer times, `SunnahTimes`, and `Qibla` direction completely offline from saved coordinates)
- **Native Android Wrapper:** Capacitor 9 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`). Use standard CSS `env(safe-area-inset-*)` for mobile notches and system bars (Capacitor 9 defaults `SystemBars` `insetsHandling` to `'native'`). Note that Capacitor 9 enables R8 (`minifyEnabled`) by default on Android release builds—remember to verify release builds in Phase 4.
- **Phase 2–4 Capacitor Plugins (install later as needed):** `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/filesystem`, `@capacitor/geolocation`

## 4. Design System (Palette & Typography Tokens)
Define CSS custom properties (`:root` / `[data-theme="..."]`) so switching themes updates the whole app instantaneously:
- **`AMOLED Dark` (default):**
  - Background: `#000000` | Surface: `#0D0F12` | Elevated: `#15181E` | Border: `#1E242B`
  - Text: `#F4F5F7` | Muted: `#8B95A1`
  - Deen Accent: `#10B981` (calm emerald) | Dunya Accent: `#38BDF8` (crisp sky blue)
- **`Calm Light`:**
  - Background: `#F8FAFC` | Surface: `#FFFFFF` | Elevated: `#F1F5F9` | Border: `#E2E8F0`
  - Text: `#0F172A` | Muted: `#64748B`
  - Deen Accent: `#059669` | Dunya Accent: `#0284C7`
- **`Mushaf Sepia` (default `quranTheme`, also selectable as preview):**
  - Background: `#F5ECD7` | Surface: `#EDE0C4` | Elevated: `#E6D5B3` | Border: `#D6C5A3`
  - Text: `#2C2217` | Muted: `#6E5A42` | Accent: `#7C5A2B`
- **Typography:**
  - UI Sans: `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`
  - Arabic Ready (Phase 3): `'Amiri', 'Noto Naskh Arabic', 'Traditional Arabic', serif` with `dir="rtl"` and generous line-height (`2.1`)
- **Layout:** Mobile-first `390×844` portrait target, centered cleanly on desktop preview, bottom nav with `env(safe-area-inset-bottom)`, minimum `44px` tap targets.

## 5. Strict Engineering Rules
1. **Offline-First:** Zero required backend servers, zero login walls, zero cloud dependencies. All user data lives in IndexedDB (`dexie`).
2. **Never Generate Quran/Hadith Text from Memory:** In Phase 3+, bundle verified open-source JSON datasets into `public/data/`.
3. **Simplified Gym Rule:** Never add set/rep/weight tracking. Only log daily status (`went`, `rest`, `sick`, `skipped`) and selectable custom activity/split tags.
4. **Local Dates Only:** Use local `YYYY-MM-DD` date keys (never `toISOString().slice(0, 10)`) so dates never shift at midnight due to UTC offsets.

## 6. Offline Database Schema (Dexie.js — `src/db/database.ts`)
Database name: `DeenAndDisciplineDB`
- `settings`: `id` (PK, singleton `'default'`), `theme` (`'amoled' | 'light' | 'sepia'`), `quranTheme` (`'amoled' | 'light' | 'sepia'`), `lat` (number), `lng` (number), `cityLabel` (string), `calcMethod` (string), `madhab` (`'shafi' | 'hanafi'`), `ramadanMode` (boolean), `customGymTags` (string[]), `khatmTargetDate` (string | null)
- `namazLogs`: `++id, [date+prayer], date, prayer` — fields: `status` (`'jamaah' | 'on_time' | 'delayed' | 'missed'`), `sunnahDone` (boolean), `naflTags` (string[]), `khushuRating` (`1 | 2 | 3 | null`), `isQasr` (boolean)
- `qazaBank`: `prayer` (PK: `'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'`), `count` (number)
- `gymLogs`: `date` (PK), `status` (`'went' | 'rest' | 'sick' | 'skipped'`), `tags` (string[]), `note` (string)
- `habits`: `++id, title, anchor, type, createdAt, archived` — `anchor`: `'anytime' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'`, `type`: `'build' | 'avoid'`
- `habitLogs`: `++id, [date+habitId], date, habitId, status` — `status`: `'done' | 'excused' | 'missed'`
- `quranState`: `id` (PK, singleton `'default'`), `lastSurah` (number), `lastAyah` (number), `completedJuz` (number[]), `bookmarks` (object[]), `ayahsReadToday` (number)
- `spiritualLogs`: `date` (PK), `morningAdhkar` (boolean), `eveningAdhkar` (boolean), `tasbihTotal` (number), `salawatTotal` (number), `muhasabahNote` (string), `shukrLine` (string)
- `personalDuas`: `++id, title, body, category, answered, createdAt`

## 7. Phase 1 Seed Defaults
- `settings` (`'default'`):
  - `theme`: `'amoled'`
  - `quranTheme`: `'sepia'`
  - `lat`: `10.9506`, `lng`: `76.3490`, `cityLabel`: `'Thachanattukara, Kerala 678583'`
  - `calcMethod`: `'Karachi'`
  - `madhab`: `'shafi'`
  - `ramadanMode`: `false`
  - `customGymTags`: `["Cardio", "Aerobics", "Core", "Chest + Wings + Biceps", "Shoulders + Triceps + Legs"]`
  - `khatmTargetDate`: `null`
- `qazaBank`: initialize `fajr`, `dhuhr`, `asr`, `maghrib`, `isha` all to `count: 0`
- `quranState` (`'default'`): `lastSurah: 1, lastAyah: 1, completedJuz: [], bookmarks: [], ayahsReadToday: 0`

## 8. Phased Implementation Roadmap
- **Phase 1 (Foundation & Navigation):** Scaffold Vite + React + TS + Tailwind v4 + Dexie + Adhan + Capacitor 9 Android. Build top-level **Deen / Dunya** space switcher, separate bottom nav bars per space (`Deen`: `Home`, `Namaz`, `Quran`, `Duas`, `Stories`; `Dunya`: `Today`, `Gym`, `Habits`, `Stats`), theme switcher (`AMOLED Dark`, `Calm Light`, `Mushaf Sepia`), Dexie DB with seed helper, and full **Settings** screen (offline lat/lng, calc method, madhab, custom gym split tag CRUD, working JSON export/import backup for all tables). Placeholder views for Phase 2–4 tabs.
- **Phase 2 (Namaz, Simple Gym & Habits):** Integrate `adhan` for offline prayer times + countdown + Tahajjud last-third + Qibla bearing + Hijri date via `Intl.DateTimeFormat`. Build Namaz logger + Qaza Bank, Simplified Gym Logger, Habits with Prayer Anchors + Excused Days, and 365-day contribution heatmaps.
- **Phase 3 (Full Offline Quran, Duas & Mood Quotes):** Bundle open-source Quran JSON datasets (Arabic + English + Simple English). Build Quran Reader (4 view modes), Khatm tracker, offline audio caching, Hifz mode, Categorized Duas, Mood-to-Ayah engine, and Haptic Tasbih/Adhkar counter.
- **Phase 4 (Stories, Seerah, Notifications & Polish):** Add detailed offline Prophet Stories, Seerah timeline, Sahabah biographies, end-of-story quizzes, Ramadan Mode toggle, local Android notifications via Capacitor, and final Android APK / release build verification.
