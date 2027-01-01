import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type AppSettings } from '../db/database';
import { BodyWeightTab } from './fitness/BodyWeightTab';
import { FastingTab } from './fitness/FastingTab';
import { FitnessOnboardingCard } from './fitness/FitnessOnboardingCard';
import { GymOverviewTab } from './fitness/GymOverviewTab';
import { ProgressReportsTab } from './fitness/ProgressReportsTab';

interface GymViewProps {
  settings: AppSettings;
  onOpenSettings: () => void;
}

type GymSubTab = 'overview' | 'body' | 'fasting' | 'reports';

const SUB_TABS: { id: GymSubTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'body', label: 'Body & Weight' },
  { id: 'fasting', label: 'Fasting' },
  { id: 'reports', label: 'Progress & Reports' },
];

export function GymView({ settings, onOpenSettings }: GymViewProps) {
  const [subTab, setSubTab] = useState<GymSubTab>('overview');

  const gymLogs = useLiveQuery(() => db.gymLogs.toArray(), []) ?? [];
  const weightLogs = useLiveQuery(() => db.weightLogs.toArray(), []) ?? [];
  const measurements = useLiveQuery(() => db.bodyMeasurements.toArray(), []) ?? [];
  const dietLogs = useLiveQuery(() => db.dietCompliance.toArray(), []) ?? [];
  const cleanLogs = useLiveQuery(() => db.cleanEatingLogs.toArray(), []) ?? [];
  const fastingSessions = useLiveQuery(() => db.fastingSessions.toArray(), []) ?? [];
  const photos = useLiveQuery(() => db.progressPhotos.toArray(), []) ?? [];
  const prs = useLiveQuery(() => db.personalRecords.toArray(), []) ?? [];
  const wins = useLiveQuery(() => db.nonScaleWins.toArray(), []) ?? [];
  const futureNotes = useLiveQuery(() => db.futureSelfNotes.toArray(), []) ?? [];

  const profile = settings.fitnessProfile;

  if (!profile) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
        <FitnessOnboardingCard onComplete={() => setSubTab('overview')} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3.5 px-4 py-4 pb-10">
      {/* Clean 4 Sub-Tabs (horizontal scroll-safe on 360px phones) */}
      <div
        className="flex gap-1 overflow-x-auto rounded-xl border p-1"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        {SUB_TABS.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              aria-pressed={active}
              className="min-h-[36px] shrink-0 rounded-lg px-2.5 text-[11px] font-semibold transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'overview' && (
        <GymOverviewTab
          settings={settings}
          profile={profile}
          gymLogs={gymLogs}
          weightLogs={weightLogs}
          dietLogs={dietLogs}
          prs={prs}
          wins={wins}
          futureNotes={futureNotes}
          onOpenSettings={onOpenSettings}
        />
      )}

      {subTab === 'body' && (
        <BodyWeightTab
          profile={profile}
          weightLogs={weightLogs}
          measurements={measurements}
        />
      )}

      {subTab === 'fasting' && (
        <FastingTab
          settings={settings}
          profile={profile}
          sessions={fastingSessions}
        />
      )}

      {subTab === 'reports' && (
        <ProgressReportsTab
          profile={profile}
          gymLogs={gymLogs}
          weightLogs={weightLogs}
          measurements={measurements}
          dietLogs={dietLogs}
          cleanLogs={cleanLogs}
          photos={photos}
        />
      )}
    </div>
  );
}
