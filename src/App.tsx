import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, initializeDatabase, DEFAULT_SETTINGS, updateSettings } from './db/database';
import { dispatchBackButton } from './utils/backStack';
import {
  registerNotificationTapListener,
  syncLocalPrayerNotifications,
} from './utils/notifications';
import { syncNativeStatusBar } from './utils/statusBar';
import {
  checkForAppUpdate,
  dismissUpdateVersion,
  hasShownUpdatePromptToday,
  isDismissedUpdateVersion,
  markUpdatePromptShownToday,
} from './utils/appUpdater';
import { Download, X } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { BottomNav } from './components/BottomNav';
import { SettingsView } from './components/SettingsView';
import { DeenHomeView } from './components/DeenHomeView';
import { NamazView } from './components/NamazView';
import { QuranView } from './components/QuranView';
import { DuasView } from './components/DuasView';
import { StoriesView } from './components/StoriesView';
import { DunyaTodayView } from './components/DunyaTodayView';
import { GymView } from './components/GymView';
import { HabitsView } from './components/HabitsView';
import { StatsView } from './components/StatsView';
import type { AppSpace, AppTheme, DeenTab, DunyaTab } from './types/navigation';

const THEME_META_COLOR: Record<AppTheme, string> = {
  amoled: '#000000',
  light: '#F8FAFC',
  sepia: '#F5ECD7',
  'midnight-gold': '#0C101C',
};

export default function App() {
  const [space, setSpace] = useState<AppSpace>('deen');
  const [activeDeenTab, setActiveDeenTab] = useState<DeenTab>('home');
  const [activeDunyaTab, setActiveDunyaTab] = useState<DunyaTab>('today');
  const [quranInitialSubTab, setQuranInitialSubTab] = useState<'khatm' | null>(null);
  const [quranSurahJump, setQuranSurahJump] = useState<{ surah: number; ayah: number } | null>(null);
  const [duasInitialCatId, setDuasInitialCatId] = useState<string | null>(null);
  const [openJumuahTrigger, setOpenJumuahTrigger] = useState(0);
  const [openRamadanTrigger, setOpenRamadanTrigger] = useState(0);
  const [openOfflineTrigger, setOpenOfflineTrigger] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const appliedStartupRef = useRef(false);
  const [exitToast, setExitToast] = useState(false);
  const exitToastTimerRef = useRef<number | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<{
    latestVersion: string;
    downloadUrl: string;
    releaseNotes: string;
  } | null>(null);
  const [updateBannerVisible, setUpdateBannerVisible] = useState(false);
  const [openUpdateTrigger, setOpenUpdateTrigger] = useState(0);
  const updateToastTimerRef = useRef<number | null>(null);

  // Silent, offline-safe, once-a-day update toast on startup
  useEffect(() => {
    let active = true;
    void checkForAppUpdate(false).then((res) => {
      if (!active) return;
      if (
        res.status === 'update-available' &&
        !isDismissedUpdateVersion(res.latestVersion) &&
        !hasShownUpdatePromptToday()
      ) {
        markUpdatePromptShownToday();
        setAvailableUpdate({
          latestVersion: res.latestVersion,
          downloadUrl: res.downloadUrl,
          releaseNotes: res.releaseNotes,
        });
        setUpdateBannerVisible(true);
        if (updateToastTimerRef.current) window.clearTimeout(updateToastTimerRef.current);
        updateToastTimerRef.current = window.setTimeout(() => {
          setUpdateBannerVisible(false);
        }, 6000);
      }
    });
    return () => {
      active = false;
      if (updateToastTimerRef.current) window.clearTimeout(updateToastTimerRef.current);
    };
  }, []);
  const lastBackPressRef = useRef<number>(0);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (exitToastTimerRef.current) window.clearTimeout(exitToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    initializeDatabase()
      .then(() => {
        if (active) setDbReady(true);
      })
      .catch((error: unknown) => {
        if (active) {
          setDbError(
            error instanceof Error
              ? error.message
              : 'Failed to initialize offline database.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const settings =
    useLiveQuery(async () => {
      const row = await db.settings.get('default');
      return row ?? DEFAULT_SETTINGS;
    }, []) ?? DEFAULT_SETTINGS;

  // Apply default startup space once DB loads (Deen / Dunya / Last-Used)
  useEffect(() => {
    if (!dbReady || appliedStartupRef.current) return;
    appliedStartupRef.current = true;
    const pref = settings.defaultStartupSpace ?? 'last';
    if (pref === 'deen' || pref === 'dunya') {
      setSpace(pref);
    } else if (settings.lastUsedSpace === 'deen' || settings.lastUsedSpace === 'dunya') {
      setSpace(settings.lastUsedSpace);
    }
  }, [dbReady, settings.defaultStartupSpace, settings.lastUsedSpace]);

  // Sync offline local prayer, Jumu'ah & Ramadan notifications ONLY when relevant notification/location fields change
  const hijriOverridesSig = JSON.stringify(settings.hijriMonthOverrides ?? {});
  const moonPromptSig = JSON.stringify(settings.moonPromptState ?? {});
  useEffect(() => {
    if (!dbReady) return;
    void syncLocalPrayerNotifications(settings);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dbReady,
    settings.notifPrayerEnd,
    settings.notifGoldenHour,
    settings.notifSuhoorEnd,
    settings.notifIftarGolden,
    settings.hijriRegionPreset,
    hijriOverridesSig,
    moonPromptSig,
    settings.ramadanModeEnabled,
    settings.ramadanPreviewDay,
    settings.lat,
    settings.lng,
    settings.calcMethod,
  ]);

  // Deep-link routing when tapping local notifications (Jumu'ah / Al-Kahf / Ramadan / Namaz / Fasting)
  useEffect(() => {
    if (!dbReady) return;
    let cleanup = () => {};
    void registerNotificationTapListener((route) => {
      setSettingsOpen(false);
      if (route === 'jumuah') {
        setSpace('deen');
        setActiveDeenTab('home');
        setOpenJumuahTrigger((n) => n + 1);
      } else if (route === 'ramadan') {
        setSpace('deen');
        setActiveDeenTab('home');
        setOpenRamadanTrigger((n) => n + 1);
      } else if (route === 'kahf') {
        void db.quranState.get('default').then((q) => {
          const resumeAyah = q?.lastSurah === 18 ? q.lastAyah : 1;
          setSpace('deen');
          setQuranSurahJump({ surah: 18, ayah: resumeAyah });
          setActiveDeenTab('quran');
        });
      } else if (route === 'namaz') {
        setSpace('deen');
        setActiveDeenTab('namaz');
      } else if (route === 'fasting') {
        setSpace('dunya');
        setActiveDunyaTab('gym');
      }
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, [dbReady]);

  // Tag native platform for safe-area CSS shield
  useEffect(() => {
    document.body.dataset.native = Capacitor.getPlatform();
  }, []);

  // Apply theme & space tokens to document root instantaneously + sync native status bar
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.space = space;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', THEME_META_COLOR[settings.theme]);
    }
    void syncNativeStatusBar(settings.theme);
  }, [settings.theme, space]);

  // Global Android hardware/gesture back-button priority stack
  const navStateRef = useRef({ space, activeDeenTab, activeDunyaTab, settingsOpen });
  navStateRef.current = { space, activeDeenTab, activeDunyaTab, settingsOpen };

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    void CapApp.addListener('backButton', () => {
      // 1-3. Modals/sheets -> Full-screen Immersion -> Reader/detail screens
      if (dispatchBackButton()) return;
      const cur = navStateRef.current;
      // 4. Settings -> close; non-Home tab -> Home
      if (cur.settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (cur.space === 'deen' && cur.activeDeenTab !== 'home') {
        setActiveDeenTab('home');
        return;
      }
      if (cur.space === 'dunya' && cur.activeDunyaTab !== 'today') {
        setActiveDunyaTab('today');
        return;
      }
      // 5. Already on Home -> double-tap back within 2s to exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        setExitToast(true);
        if (exitToastTimerRef.current) window.clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = window.setTimeout(() => setExitToast(false), 2000);
      }
    }).then((h) => {
      listenerHandle = h;
    });
    return () => {
      void listenerHandle?.remove();
    };
  }, []);

  const handleSpaceChange = (nextSpace: AppSpace) => {
    setSpace(nextSpace);
    setSettingsOpen(false);
    void updateSettings({ lastUsedSpace: nextSpace });
  };

  const handleSelectDeenTab = (tab: DeenTab) => {
    setActiveDeenTab(tab);
    setSettingsOpen(false);
  };

  const handleSelectDunyaTab = (tab: DunyaTab) => {
    setActiveDunyaTab(tab);
    setSettingsOpen(false);
  };

  const openSettings = () => setSettingsOpen(true);

  if (dbError) {
    return (
      <div className="app-shell items-center justify-center px-6 text-center">
        <p className="text-sm font-semibold" style={{ color: 'var(--danger)' }}>
          Offline Database Error
        </p>
        <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
          {dbError}
        </p>
      </div>
    );
  }

  const renderContent = () => {
    if (!dbReady) {
      return (
        <div className="flex h-full items-center justify-center px-6">
          <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
            Initializing local database…
          </p>
        </div>
      );
    }

    if (settingsOpen) {
      return (
        <SettingsView
          settings={settings}
          onClose={() => setSettingsOpen(false)}
          openUpdateTrigger={openUpdateTrigger}
          initialUpdate={availableUpdate}
        />
      );
    }

    if (space === 'deen') {
      if (activeDeenTab === 'home') {
        return (
          <DeenHomeView
            settings={settings}
            onGoToNamaz={() => setActiveDeenTab('namaz')}
            onGoToKhatm={() => {
              setQuranInitialSubTab('khatm');
              setActiveDeenTab('quran');
            }}
            onOpenSurahKahf={(ayah) => {
              setQuranSurahJump({ surah: 18, ayah });
              setActiveDeenTab('quran');
            }}
            onContinueQuran={(surah, ayah) => {
              setQuranSurahJump({ surah, ayah });
              setActiveDeenTab('quran');
            }}
            onGoToFasting={() => {
              setSpace('dunya');
              setActiveDunyaTab('gym');
            }}
            onGoToTab={(tab) => setActiveDeenTab(tab)}
            onOpenDuaCategory={(catId) => {
              setDuasInitialCatId(catId);
              setActiveDeenTab('duas');
            }}
            onOpenSettings={openSettings}
            openJumuahTrigger={openJumuahTrigger}
            openRamadanTrigger={openRamadanTrigger}
          />
        );
      }
      if (activeDeenTab === 'namaz') {
        return (
          <NamazView settings={settings} onOpenSettings={openSettings} />
        );
      }
      if (activeDeenTab === 'quran') {
        return (
          <QuranView
            settings={settings}
            initialSubTab={quranInitialSubTab}
            onSubTabConsumed={() => setQuranInitialSubTab(null)}
            initialSurahJump={quranSurahJump}
            onSurahJumpConsumed={() => setQuranSurahJump(null)}
            openOfflineTrigger={openOfflineTrigger}
            onOfflineTriggerConsumed={() => setOpenOfflineTrigger(0)}
          />
        );
      }
      if (activeDeenTab === 'duas') {
        return (
          <DuasView
            initialCategoryId={duasInitialCatId}
            onCategoryConsumed={() => setDuasInitialCatId(null)}
          />
        );
      }
      return <StoriesView />;
    }

    if (activeDunyaTab === 'today') {
      return (
        <DunyaTodayView
          onGoToGym={() => setActiveDunyaTab('gym')}
          onGoToHabits={() => setActiveDunyaTab('habits')}
        />
      );
    }
    if (activeDunyaTab === 'gym') {
      return <GymView settings={settings} onOpenSettings={openSettings} />;
    }
    if (activeDunyaTab === 'habits') {
      return <HabitsView />;
    }
    return <StatsView />;
  };

  return (
    <div className="app-shell" data-space={space}>
      <TopBar
        space={space}
        onSpaceChange={handleSpaceChange}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
        onOpenDownloads={() => {
          setSettingsOpen(false);
          setSpace('deen');
          setActiveDeenTab('quran');
          setOpenOfflineTrigger((n) => n + 1);
        }}
      />

      <main key={`${space}-${settingsOpen ? 'settings' : space === 'deen' ? activeDeenTab : activeDunyaTab}`} className="scroll-area space-fade">
        {updateBannerVisible && availableUpdate && (
          <div className="mx-auto w-full max-w-md px-4 pt-3">
            <div
              role="status"
              onClick={() => {
                if (updateToastTimerRef.current) window.clearTimeout(updateToastTimerRef.current);
                setUpdateBannerVisible(false);
                setSettingsOpen(true);
                setOpenUpdateTrigger((n) => n + 1);
              }}
              className="tap-press flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs shadow-sm"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
              }}
            >
              <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold" style={{ color: 'var(--text)' }}>
                <Download className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span className="truncate">
                  DeenGym v{availableUpdate.latestVersion} is available — Tap to update
                </span>
              </span>
              <button
                type="button"
                aria-label="Dismiss update banner"
                onClick={(e) => {
                  e.stopPropagation();
                  if (updateToastTimerRef.current) window.clearTimeout(updateToastTimerRef.current);
                  dismissUpdateVersion(availableUpdate.latestVersion);
                  setUpdateBannerVisible(false);
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                style={{ color: 'var(--muted)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
        {renderContent()}
      </main>

      <BottomNav
        space={space}
        activeDeenTab={activeDeenTab}
        activeDunyaTab={activeDunyaTab}
        onSelectDeenTab={handleSelectDeenTab}
        onSelectDunyaTab={handleSelectDunyaTab}
      />

      {exitToast && (
        <div
          role="status"
          className="safe-bottom fixed inset-x-0 bottom-20 z-[80] flex justify-center pointer-events-none"
        >
          <span
            className="rounded-full border px-4 py-2 text-xs font-semibold shadow-lg"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            Press back again to exit
          </span>
        </div>
      )}
    </div>
  );
}
