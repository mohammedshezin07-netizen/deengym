import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Camera,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Pause,
  Play,
  Share2,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  db,
  type BodyMeasurement,
  type CleanEatingLog,
  type DietComplianceEntry,
  type FitnessProfile,
  type GymLog,
  type PhotoAngle,
  type ProgressPhoto,
  type WeightLog,
} from '../../db/database';
import { CleanCutAnalytics } from './CleanCutAnalytics';
import { addDaysToKey, getLastNDaysKeys, getLocalDateKey } from '../../utils/dates';
import {
  compressProgressPhoto,
  computeMonthlyConsistencyScore,
  computeXpFromHistory,
  exportFitnessCsv,
  exportShareableProgressPng,
  formatLength,
  formatWeight,
  formatWeightDelta,
  getRankForXp,
  hashSecret,
  round1,
  sortWeightLogsAsc,
} from '../../utils/fitnessEngine';

interface ProgressReportsTabProps {
  profile: FitnessProfile;
  gymLogs: GymLog[];
  weightLogs: WeightLog[];
  measurements: BodyMeasurement[];
  dietLogs: DietComplianceEntry[];
  cleanLogs: CleanEatingLog[];
  photos: ProgressPhoto[];
}

export function ProgressReportsTab({
  profile,
  gymLogs,
  weightLogs,
  measurements,
  dietLogs,
  cleanLogs,
  photos,
}: ProgressReportsTabProps) {
  const unit = profile.weightUnit;
  const todayKey = getLocalDateKey();

  // Photo Vault PIN lock state
  const hasPin = Boolean(profile.photoVaultPinHash);
  const [unlocked, setUnlocked] = useState(false);
  const [blurImages, setBlurImages] = useState(true);
  const [pinEntry, setPinEntry] = useState('');
  const [setupPin, setSetupPin] = useState('');
  const [setupQ, setSetupQ] = useState('What city were you born in?');
  const [setupA, setSetupA] = useState('');
  const [recovering, setRecovering] = useState(false);
  const [recoverAns, setRecoverAns] = useState('');
  const [vaultError, setVaultError] = useState<string | null>(null);

  // Photo Upload + Comparison + Timelapse
  const [angle, setAngle] = useState<PhotoAngle>('front');
  const [photoDate, setPhotoDate] = useState(todayKey);
  const [photoNote, setPhotoNote] = useState('');
  const [compareSlider, setCompareSlider] = useState(50);
  const [playingTimelapse, setPlayingTimelapse] = useState(false);
  const [timelapseIdx, setTimelapseIdx] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Object URLs for Blobs
  const photoUrls = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of photos) {
      if (p.id === undefined) continue;
      if (p.imageBlob instanceof Blob) {
        map.set(p.id, URL.createObjectURL(p.imageBlob));
      } else {
        map.set(p.id, String(p.imageBlob));
      }
    }
    return map;
  }, [photos]);

  useEffect(() => {
    return () => {
      for (const u of photoUrls.values()) {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      }
    };
  }, [photoUrls]);

  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.date.localeCompare(b.date)),
    [photos],
  );
  const anglePhotos = useMemo(
    () => sortedPhotos.filter((p) => p.angle === angle),
    [sortedPhotos, angle],
  );

  useEffect(() => {
    if (!playingTimelapse || anglePhotos.length < 2) return;
    const t = window.setInterval(() => {
      setTimelapseIdx((i) => (i + 1) % anglePhotos.length);
    }, 800);
    return () => window.clearInterval(t);
  }, [playingTimelapse, anglePhotos.length]);

  const updateProfile = async (patch: Partial<FitnessProfile>) => {
    await db.settings.update('default', { fitnessProfile: { ...profile, ...patch } });
  };

  const handleSetPin = async () => {
    if (!/^\d{4}$/.test(setupPin)) {
      setVaultError('PIN must be exactly 4 digits.');
      return;
    }
    if (!setupA.trim()) {
      setVaultError('Enter a recovery answer.');
      return;
    }
    setVaultError(null);
    const [pinHash, ansHash] = await Promise.all([
      hashSecret(setupPin),
      hashSecret(setupA),
    ]);
    await updateProfile({
      photoVaultPinHash: pinHash,
      photoVaultRecoveryQuestion: setupQ.trim() || 'Recovery question',
      photoVaultRecoveryAnswerHash: ansHash,
    });
    setSetupPin('');
    setSetupA('');
    setUnlocked(true);
  };

  const handleUnlock = async () => {
    if (!profile.photoVaultPinHash) return;
    const hash = await hashSecret(pinEntry);
    if (hash === profile.photoVaultPinHash) {
      setVaultError(null);
      setPinEntry('');
      setUnlocked(true);
    } else {
      setVaultError('Incorrect PIN.');
    }
  };

  const handleRecoverPin = async () => {
    if (!profile.photoVaultRecoveryAnswerHash) return;
    const hash = await hashSecret(recoverAns);
    if (hash === profile.photoVaultRecoveryAnswerHash) {
      setVaultError(null);
      setRecoverAns('');
      setRecovering(false);
      await updateProfile({ photoVaultPinHash: null });
      setUnlocked(true);
    } else {
      setVaultError('Incorrect recovery answer.');
    }
  };

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVaultError(null);
    try {
      const compressed = await compressProgressPhoto(file);
      await db.progressPhotos.add({
        date: photoDate,
        angle,
        imageBlob: compressed,
        note: photoNote.trim(),
      });
      setPhotoNote('');
    } catch (err) {
      setVaultError(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  };

  // Analytics & Reports
  const sortedWeights = useMemo(() => sortWeightLogsAsc(weightLogs), [weightLogs]);
  const day1Weight = sortedWeights[0]?.weightKg ?? profile.startWeightKg;
  const todayWeight = sortedWeights[sortedWeights.length - 1]?.weightKg ?? profile.startWeightKg;
  const totalDeltaKg = round1(todayWeight - day1Weight);

  const sortedMeasures = useMemo(
    () => [...measurements].sort((a, b) => a.date.localeCompare(b.date)),
    [measurements],
  );
  const firstWaist = sortedMeasures.find((m) => m.waistCm !== null)?.waistCm ?? null;
  const latestWaist = [...sortedMeasures].reverse().find((m) => m.waistCm !== null)?.waistCm ?? null;

  const keys7 = useMemo(() => new Set(getLastNDaysKeys(7)), []);
  const keys30 = useMemo(() => new Set(getLastNDaysKeys(30)), []);
  const keys90 = useMemo(() => new Set(getLastNDaysKeys(90)), []);

  const gym7 = gymLogs.filter((g) => keys7.has(g.date) && g.status === 'went').length;
  const gym30 = gymLogs.filter((g) => keys30.has(g.date) && g.status === 'went').length;
  const gym90 = gymLogs.filter((g) => keys90.has(g.date) && g.status === 'went').length;

  const diet30On = dietLogs.filter((d) => keys30.has(d.date) && d.status === 'on_target').length;
  const diet30Total = dietLogs.filter((d) => keys30.has(d.date)).length;

  const weight90Ago = useMemo(() => {
    const cutoff = addDaysToKey(todayKey, -90);
    const match = sortedWeights.find((w) => w.date >= cutoff);
    return match ? round1(todayWeight - match.weightKg) : null;
  }, [sortedWeights, todayKey, todayWeight]);

  const consistencyScore = useMemo(
    () => computeMonthlyConsistencyScore(gymLogs, dietLogs, weightLogs, profile.weeklyGymTarget, todayKey),
    [gymLogs, dietLogs, weightLogs, profile.weeklyGymTarget, todayKey],
  );
  const xp = useMemo(
    () => computeXpFromHistory(gymLogs, weightLogs, dietLogs, profile.xpTotal),
    [gymLogs, weightLogs, dietLogs, profile.xpTotal],
  );
  const rank = useMemo(() => getRankForXp(xp), [xp]);

  // Split Balance Chart (all time)
  const splitCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of gymLogs) {
      if (log.status !== 'went') continue;
      for (const tag of log.tags) map.set(tag, (map.get(tag) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [gymLogs]);
  const maxSplitCount = splitCounts[0]?.[1] ?? 1;

  const beforePhoto = anglePhotos[0];
  const nowPhoto = anglePhotos.length > 1 ? anglePhotos[anglePhotos.length - 1] : null;
  const beforeUrl = beforePhoto?.id !== undefined ? photoUrls.get(beforePhoto.id) : undefined;
  const nowUrl = nowPhoto?.id !== undefined ? photoUrls.get(nowPhoto.id) : undefined;
  const tlPhoto = anglePhotos[timelapseIdx % Math.max(1, anglePhotos.length)];
  const tlUrl = tlPhoto?.id !== undefined ? photoUrls.get(tlPhoto.id) : undefined;

  return (
    <div className="space-y-4">
      {/* 1. Private Progress Photos Vault (PIN Protected + Blur + Compare + Timelapse) */}
      <section className="space-y-3 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {unlocked ? (
              <Unlock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            ) : (
              <Lock className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            )}
            <h2 className="text-sm font-semibold">Private Progress Photos</h2>
          </div>
          {unlocked && (
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBlurImages((b) => !b)}
                className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                {blurImages ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                <span>{blurImages ? 'Unblur' : 'Blur'}</span>
              </button>
              <button
                type="button"
                onClick={() => setUnlocked(false)}
                className="rounded-lg border px-2 py-1 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--muted)' }}
              >
                Lock
              </button>
            </div>
          )}
        </div>

        {!hasPin && !unlocked && (
          <div className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-xs font-semibold">Set a 4-digit Vault PIN (local only)</p>
            <input type="password" inputMode="numeric" maxLength={4} value={setupPin} onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, ''))} placeholder="4-digit PIN" className="min-h-[38px] w-full rounded-lg border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            <input type="text" value={setupQ} onChange={(e) => setSetupQ(e.target.value)} placeholder="Security recovery question" className="min-h-[38px] w-full rounded-lg border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            <input type="text" value={setupA} onChange={(e) => setSetupA(e.target.value)} placeholder="Recovery answer" className="min-h-[38px] w-full rounded-lg border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
            <button type="button" onClick={() => void handleSetPin()} className="min-h-[38px] w-full rounded-lg text-xs font-bold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>
              Enable Private Vault
            </button>
          </div>
        )}

        {hasPin && !unlocked && (
          <div className="space-y-2 rounded-xl border p-3" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            {!recovering ? (
              <>
                <div className="flex gap-2">
                  <input type="password" inputMode="numeric" maxLength={4} value={pinEntry} onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))} placeholder="Enter 4-digit PIN" className="min-h-[38px] flex-1 rounded-lg border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                  <button type="button" onClick={() => void handleUnlock()} className="min-h-[38px] rounded-lg px-4 text-xs font-bold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>
                    Unlock
                  </button>
                </div>
                <button type="button" onClick={() => setRecovering(true)} className="text-[11px] font-medium underline" style={{ color: 'var(--muted)' }}>
                  Forgot PIN? Use recovery question
                </button>
              </>
            ) : (
              <>
                <p className="text-xs">{profile.photoVaultRecoveryQuestion}</p>
                <div className="flex gap-2">
                  <input type="text" value={recoverAns} onChange={(e) => setRecoverAns(e.target.value)} placeholder="Your answer" className="min-h-[38px] flex-1 rounded-lg border px-3 text-xs outline-none" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }} />
                  <button type="button" onClick={() => void handleRecoverPin()} className="min-h-[38px] rounded-lg px-3 text-xs font-bold" style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}>
                    Reset PIN
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {vaultError && (
          <p className="text-xs" style={{ color: 'var(--danger)' }}>{vaultError}</p>
        )}

        {unlocked && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {(['front', 'side'] as PhotoAngle[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => { setAngle(a); setTimelapseIdx(0); setPlayingTimelapse(false); }}
                  className="min-h-[34px] rounded-xl border text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: angle === a ? 'var(--accent)' : 'var(--elevated)',
                    borderColor: angle === a ? 'transparent' : 'var(--border)',
                    color: angle === a ? 'var(--bg)' : 'var(--muted)',
                  }}
                >
                  {a} Angle ({sortedPhotos.filter((p) => p.angle === a).length})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <input type="date" value={photoDate} max={todayKey} onChange={(e) => setPhotoDate(e.target.value)} className="min-h-[36px] rounded-lg border px-2 text-[11px] outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input type="text" value={photoNote} onChange={(e) => setPhotoNote(e.target.value)} placeholder="Optional note" className="min-h-[36px] flex-1 rounded-lg border px-2.5 text-xs outline-none" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input ref={fileRef} type="file" accept="image/*" onChange={(e) => void handleUploadPhoto(e)} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 text-xs font-bold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
              >
                <Camera className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
              Auto-compressed client-side (max 1080px JPEG · 75% quality). Never leaves your device.
            </p>

            {/* Before vs Now Comparison Slider */}
            {beforeUrl && nowUrl && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold">Before ({beforePhoto.date}) vs Now ({nowPhoto?.date})</p>
                <div className="relative h-56 w-full overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                  <img
                    src={beforeUrl}
                    alt="Before progress"
                    className={`h-full w-full object-cover transition-all ${blurImages ? 'blur-lg' : ''}`}
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 0 0 ${compareSlider}%)` }}
                  >
                    <img
                      src={nowUrl}
                      alt="Current progress"
                      className={`h-full w-full object-cover transition-all ${blurImages ? 'blur-lg' : ''}`}
                    />
                  </div>
                  <div className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${compareSlider}%` }} />
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={compareSlider}
                  onChange={(e) => setCompareSlider(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            )}

            {/* Offline Timelapse Slideshow */}
            {anglePhotos.length >= 2 && tlUrl && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold">Offline Timelapse ({tlPhoto.date})</p>
                  <button
                    type="button"
                    onClick={() => setPlayingTimelapse((p) => !p)}
                    className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--accent)' }}
                  >
                    {playingTimelapse ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    <span>{playingTimelapse ? 'Pause' : 'Play'}</span>
                  </button>
                </div>
                <img
                  src={tlUrl}
                  alt={`Timelapse ${tlPhoto.date}`}
                  className={`h-44 w-full rounded-xl border object-cover transition-all ${blurImages ? 'blur-lg' : ''}`}
                  style={{ borderColor: 'var(--border)' }}
                />
              </div>
            )}

            {/* Timeline Grid */}
            {anglePhotos.length === 0 ? (
              <div className="flex flex-col items-center gap-1 rounded-xl border py-6 text-xs" style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}>
                <ImageIcon className="h-5 w-5 opacity-60" />
                <span>No {angle} photos saved yet.</span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {anglePhotos.map((p) => {
                  const u = p.id !== undefined ? photoUrls.get(p.id) : undefined;
                  return (
                    <div key={p.id} className="relative overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                      {u && (
                        <img
                          src={u}
                          alt={p.date}
                          className={`h-24 w-full object-cover transition-all ${blurImages ? 'blur-md' : ''}`}
                        />
                      )}
                      <div className="flex items-center justify-between px-1.5 py-1 text-[9px]" style={{ backgroundColor: 'var(--elevated)' }}>
                        <span className="truncate tabular-nums">{p.date}</span>
                        <button type="button" onClick={() => p.id !== undefined && void db.progressPhotos.delete(p.id)} style={{ color: 'var(--danger)' }}>
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Day 1 vs Today & Monthly Consistency Score */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <p className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>Day 1 vs Today</p>
          <p className="mt-1 text-sm font-bold tabular-nums">
            {formatWeight(day1Weight, unit)} → {formatWeight(todayWeight, unit)}
          </p>
          <p className="text-xs font-semibold tabular-nums" style={{ color: totalDeltaKg <= 0 ? '#10B981' : 'var(--warn)' }}>
            {formatWeightDelta(totalDeltaKg, unit)}
          </p>
          {firstWaist !== null && latestWaist !== null && (
            <p className="mt-0.5 text-[10px]" style={{ color: 'var(--muted)' }}>
              Waist: {formatLength(firstWaist, unit)} → {formatLength(latestWaist, unit)}
            </p>
          )}
        </div>

        <div className="rounded-2xl border p-3.5" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <p className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>Monthly Score</p>
          <p className="mt-1 text-3xl font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
            {consistencyScore}
            <span className="text-xs font-normal" style={{ color: 'var(--muted)' }}> /100</span>
          </p>
          <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Rank: {rank.current.name}</p>
        </div>
      </div>

      {/* 3. Weekly Check-In, Monthly Recap & 90-Day Transformation Report */}
      <section className="space-y-2.5 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
        <h2 className="text-sm font-semibold">Fitness Reports</h2>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>Weekly</p>
            <p className="text-base font-bold tabular-nums">{gym7}</p>
            <p className="text-[9px]" style={{ color: 'var(--muted)' }}>sessions</p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>30-Day Recap</p>
            <p className="text-base font-bold tabular-nums">{gym30}</p>
            <p className="text-[9px]" style={{ color: 'var(--muted)' }}>
              {diet30Total > 0 ? `${Math.round((diet30On / diet30Total) * 100)}% diet on` : 'sessions'}
            </p>
          </div>
          <div className="rounded-xl border p-2.5" style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}>
            <p className="text-[10px]" style={{ color: 'var(--muted)' }}>90-Day Report</p>
            <p className="text-base font-bold tabular-nums">{gym90}</p>
            <p className="text-[9px]" style={{ color: 'var(--muted)' }}>
              {weight90Ago !== null ? formatWeightDelta(weight90Ago, unit) : 'sessions'}
            </p>
          </div>
        </div>
      </section>

      {/* 4. Split Balance Chart */}
      {splitCounts.length > 0 && (
        <section className="space-y-2 rounded-2xl border p-4" style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-semibold">Split Balance Chart</h2>
          {splitCounts.map(([tag, count]) => (
            <div key={tag} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="truncate font-medium">{tag}</span>
                <span className="tabular-nums" style={{ color: 'var(--muted)' }}>{count}×</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--elevated)' }}>
                <div className="h-full rounded-full" style={{ width: `${Math.round((count / maxSplitCount) * 100)}%`, backgroundColor: 'var(--accent)' }} />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 4b. Sugar & Oil Cut Analytics (Dunya Only) */}
      <CleanCutAnalytics
        cleanLogs={cleanLogs}
        dietLogs={dietLogs}
        gymLogs={gymLogs}
      />

      {/* 5. Shareable PNG Progress Card & CSV Export */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() =>
            exportShareableProgressPng({
              title: 'My Progress',
              startWeight: formatWeight(day1Weight, unit),
              currentWeight: formatWeight(todayWeight, unit),
              lostLabel: formatWeightDelta(totalDeltaKg, unit),
              gymSessions30d: gym30,
              consistencyScore,
              rankName: rank.current.name,
            })
          }
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--bg)' }}
        >
          <Share2 className="h-4 w-4" /> Share Card (.png)
        </button>

        <button
          type="button"
          onClick={() => exportFitnessCsv(weightLogs, gymLogs, dietLogs, cleanLogs)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold"
          style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          <Download className="h-4 w-4" /> Export (.csv)
        </button>
      </div>
    </div>
  );
}
