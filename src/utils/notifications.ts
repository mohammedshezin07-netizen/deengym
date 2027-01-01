import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { AppSettings } from '../db/database';
import { addDays } from './dates';
import { getRamadanWindowStatus } from './hijriCalendar';
import { computeDailyPrayerTimes } from './prayerEngine';

const HORIZON_DAYS = 7;
// Disjoint, collision-free notification ID ranges:
// - Prayer window closing alerts: 2100 + dayOffset*10 + slot (2101..2164)
// - Jumu'ah Golden Hour: 2201, Surah Al-Kahf: 2202
// - Fasting milestones (16h/24h/32h): 2316, 2324, 2332
// - Ramadan Suhoor/Iftar: 2400 + dayOffset*2 (+0 = Suhoor, +1 = Iftar) (2400..2413)
const ID_PRAYER_BASE = 2100;
const ID_GOLDEN_HOUR = 2201;
const ID_JUMUAH_KAHF = 2202;
const ID_FAST_BASE = 2300;
const ID_RAMADAN_BASE = 2400;

export type NotificationDeepLinkRoute = 'jumuah' | 'kahf' | 'ramadan' | 'namaz' | 'fasting';

export interface PlannedNotification {
  id: number;
  title: string;
  body: string;
  route: NotificationDeepLinkRoute;
  at: Date;
}

export function getAllManagedPrayerNotificationIds(): number[] {
  const ids: number[] = [ID_GOLDEN_HOUR, ID_JUMUAH_KAHF];
  for (let d = 0; d < HORIZON_DAYS; d += 1) {
    for (let slot = 1; slot <= 4; slot += 1) {
      ids.push(ID_PRAYER_BASE + d * 10 + slot);
    }
    ids.push(ID_RAMADAN_BASE + d * 2);
    ids.push(ID_RAMADAN_BASE + d * 2 + 1);
  }
  return ids;
}

/**
 * Pure planner (testable offline without native plugins) generating a 7-day
 * rolling horizon with guaranteed unique, collision-free integer notification IDs.
 */
export function buildPlannedPrayerNotifications(
  settings: AppSettings,
  now: Date = new Date(),
): PlannedNotification[] {
  const wantPrayer = Boolean(settings.notifPrayerEnd);
  const wantGolden = Boolean(settings.notifGoldenHour);
  const wantSuhoor = Boolean(settings.notifSuhoorEnd);
  const wantIftar = Boolean(settings.notifIftarGolden);
  if (!wantPrayer && !wantGolden && !wantSuhoor && !wantIftar) return [];

  const planned: PlannedNotification[] = [];
  const minAtMs = now.getTime() + 15_000;

  for (let dayOffset = 0; dayOffset < HORIZON_DAYS; dayOffset += 1) {
    const targetDay = addDays(now, dayOffset);
    const daily = computeDailyPrayerTimes(settings, targetDay);
    if (!daily.valid) continue;

    if (wantPrayer) {
      const windows = [
        { slot: 1, label: 'Fajr', end: daily.times.sunrise },
        { slot: 2, label: targetDay.getDay() === 5 ? "Jumu'ah" : 'Dhuhr', end: daily.times.asr },
        { slot: 3, label: 'Asr', end: daily.times.maghrib },
        { slot: 4, label: 'Maghrib', end: daily.times.isha },
      ];
      for (const w of windows) {
        if (!w.end) continue;
        const at = new Date(w.end.getTime() - 10 * 60_000);
        if (at.getTime() > minAtMs) {
          planned.push({
            id: ID_PRAYER_BASE + dayOffset * 10 + w.slot,
            title: `${w.label} window closing soon`,
            body: `10 minutes left before ${w.label} ends.`,
            route: 'namaz',
            at,
          });
        }
      }
    }

    if (wantSuhoor || wantIftar) {
      const ramadanAtDay = getRamadanWindowStatus(settings, targetDay);
      if (ramadanAtDay.active && !ramadanAtDay.isPreview) {
        if (wantSuhoor && daily.times.fajr) {
          const at = new Date(daily.times.fajr.getTime() - 15 * 60_000);
          if (at.getTime() > minAtMs) {
            planned.push({
              id: ID_RAMADAN_BASE + dayOffset * 2,
              title: 'Suhoor Ending Soon',
              body: '15 minutes left before Fajr — tap to open Ramadan Sanctuary.',
              route: 'ramadan',
              at,
            });
          }
        }
        if (wantIftar && daily.times.maghrib) {
          const at = new Date(daily.times.maghrib.getTime() - 15 * 60_000);
          if (at.getTime() > minAtMs) {
            planned.push({
              id: ID_RAMADAN_BASE + dayOffset * 2 + 1,
              title: 'Iftar Golden Minutes',
              body: '15 minutes until Maghrib — tap for Iftar dua in Ramadan Sanctuary.',
              route: 'ramadan',
              at,
            });
          }
        }
      }
    }
  }

  if (wantGolden) {
    const daysUntilFri = (5 - now.getDay() + 7) % 7;
    const baseFri = addDays(now, daysUntilFri);
    const nextFri = addDays(baseFri, 7);

    // Resolve next upcoming Golden Hour independently
    let goldenFri = baseFri;
    let goldenTimes = computeDailyPrayerTimes(settings, goldenFri);
    let goldenAt =
      goldenTimes.valid && goldenTimes.times.maghrib
        ? new Date(goldenTimes.times.maghrib.getTime() - 60 * 60_000)
        : null;
    if (!goldenAt || goldenAt.getTime() <= minAtMs) {
      goldenFri = nextFri;
      goldenTimes = computeDailyPrayerTimes(settings, goldenFri);
      goldenAt =
        goldenTimes.valid && goldenTimes.times.maghrib
          ? new Date(goldenTimes.times.maghrib.getTime() - 60 * 60_000)
          : null;
    }
    if (goldenAt && goldenAt.getTime() > minAtMs) {
      planned.push({
        id: ID_GOLDEN_HOUR,
        title: "Jumu'ah Golden Hour",
        body: "1 hour left until Friday Maghrib — tap to open Jumu'ah Sanctuary.",
        route: 'jumuah',
        at: goldenAt,
      });
    }

    // Resolve next upcoming Surah Al-Kahf reminder independently (fixes Friday mid-morning gap)
    let kahfFri = baseFri;
    let kahfTimes = computeDailyPrayerTimes(settings, kahfFri);
    let kahfAt =
      kahfTimes.valid && kahfTimes.times.sunrise
        ? new Date(kahfTimes.times.sunrise.getTime() + 2 * 60 * 60_000)
        : null;
    if (!kahfAt || kahfAt.getTime() <= minAtMs) {
      kahfFri = nextFri;
      kahfTimes = computeDailyPrayerTimes(settings, kahfFri);
      kahfAt =
        kahfTimes.valid && kahfTimes.times.sunrise
          ? new Date(kahfTimes.times.sunrise.getTime() + 2 * 60 * 60_000)
          : null;
    }
    if (kahfAt && kahfAt.getTime() > minAtMs) {
      planned.push({
        id: ID_JUMUAH_KAHF,
        title: 'Surah Al-Kahf Reminder',
        body: 'Tap to resume Surah Al-Kahf (Surah 18) right where you left off.',
        route: 'kahf',
        at: kahfAt,
      });
    }
  }

  return planned;
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

/**
 * Registers deep-link tap listener so tapping Jumu'ah, Al-Kahf, Ramadan,
 * Namaz, or Fasting local notifications routes straight into the target screen.
 */
export async function registerNotificationTapListener(
  onRoute: (route: NotificationDeepLinkRoute) => void,
): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {};
  try {
    const handle = await LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (action) => {
        const extra = action.notification.extra as { route?: NotificationDeepLinkRoute } | undefined;
        if (extra?.route) {
          onRoute(extra.route);
        }
      },
    );
    return () => {
      void handle.remove();
    };
  } catch {
    return () => {};
  }
}

export async function syncLocalPrayerNotifications(settings: AppSettings): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const ids = getAllManagedPrayerNotificationIds();
    await LocalNotifications.cancel({
      notifications: ids.map((id) => ({ id })),
    });

    const planned = buildPlannedPrayerNotifications(settings, new Date());
    if (planned.length === 0) return;

    const granted = await ensureNotificationPermission();
    if (!granted) return;

    await LocalNotifications.schedule({
      notifications: planned.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        extra: { route: p.route },
        schedule: { at: p.at, allowWhileIdle: true },
      })),
    });
  } catch {
    // Gracefully ignore on unsupported devices or denied permissions
  }
}

export async function scheduleFastingMilestoneNotifications(
  startTimeIso: string,
  enabled: boolean,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [
        { id: ID_FAST_BASE + 16 },
        { id: ID_FAST_BASE + 24 },
        { id: ID_FAST_BASE + 32 },
      ],
    });
    if (!enabled) return;
    const granted = await ensureNotificationPermission();
    if (!granted) return;
    const startMs = new Date(startTimeIso).getTime();
    if (Number.isNaN(startMs)) return;
    const nowMs = Date.now();
    const milestones = [
      { h: 16, msg: '16 hours complete — strong metabolic flexibility.' },
      { h: 24, msg: '24 hours complete — stay steady and keep electrolytes up.' },
      { h: 32, msg: '32 hours complete — prepare a calm, light refeed.' },
    ];
    const notifications = milestones
      .map((m) => ({
        id: ID_FAST_BASE + m.h,
        title: `${m.h}h Fast Milestone`,
        body: m.msg,
        extra: { route: 'fasting' as NotificationDeepLinkRoute },
        schedule: { at: new Date(startMs + m.h * 3_600_000), allowWhileIdle: true },
      }))
      .filter((n) => n.schedule.at.getTime() > nowMs + 15_000);
    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // Ignore
  }
}
