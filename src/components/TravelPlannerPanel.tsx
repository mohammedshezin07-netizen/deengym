import { Clock, Home, Link2, MapPin, Navigation, X } from 'lucide-react';
import { FARD_PRAYER_LABELS } from '../constants/prayer';
import type { TravelPlanSettings } from '../db/database';
import { formatClockTime } from '../utils/dates';
import { DEFAULT_TRAVEL_PLAN, type TravelPlanAnalysis } from '../utils/travelPlanner';

interface TravelPlannerPanelProps {
  travelPlan: TravelPlanSettings;
  analysis: TravelPlanAnalysis;
  onUpdatePlan: (next: TravelPlanSettings) => void;
}

export function TravelPlannerPanel({
  travelPlan,
  analysis,
  onUpdatePlan,
}: TravelPlannerPanelProps) {
  const { recommendation } = analysis;

  return (
    <div
      className="space-y-3 border-t px-4 pb-4 pt-3.5"
      style={{ borderColor: 'var(--border)' }}
    >
      {/* Distance Reminder Badge */}
      <div
        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-medium"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
          color: 'var(--muted)',
        }}
      >
        <MapPin className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
        <span>Applies to journeys ~80 km+ outside your home city</span>
      </div>

      {/* Journey Inputs */}
      <div
        className="rounded-xl border p-3"
        style={{
          backgroundColor: 'var(--elevated)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="travel-arrival-time"
            className="text-xs font-semibold"
          >
            Estimated Arrival at Home
          </label>
          <button
            type="button"
            onClick={() =>
              onUpdatePlan({
                ...travelPlan,
                travelingAllDay: !travelPlan.travelingAllDay,
              })
            }
            aria-pressed={travelPlan.travelingAllDay}
            className="min-h-[30px] rounded-lg border px-2.5 text-[10px] font-semibold transition-colors"
            style={{
              backgroundColor: travelPlan.travelingAllDay
                ? 'var(--accent)'
                : 'var(--surface)',
              borderColor: travelPlan.travelingAllDay
                ? 'transparent'
                : 'var(--border)',
              color: travelPlan.travelingAllDay ? 'var(--bg)' : 'var(--muted)',
            }}
          >
            {travelPlan.travelingAllDay
              ? '✓ Traveling all day'
              : 'Still traveling all day'}
          </button>
        </div>

        {!travelPlan.travelingAllDay && (
          <div className="mt-2.5 flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <input
              id="travel-arrival-time"
              type="time"
              value={travelPlan.arrivalTime}
              onChange={(e) =>
                onUpdatePlan({
                  ...travelPlan,
                  arrivalTime: e.target.value || DEFAULT_TRAVEL_PLAN.arrivalTime,
                })
              }
              className="min-h-[40px] flex-1 rounded-lg border px-3 text-sm font-semibold tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
            {analysis.arrivalFormatted && (
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--muted)' }}
              >
                Home ~{analysis.arrivalFormatted}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Live "What to Do Right Now" Recommendation Card */}
      <div
        className="rounded-xl border p-3.5"
        style={{
          backgroundColor:
            recommendation.tone === 'qasr'
              ? 'var(--accent-soft)'
              : recommendation.tone === 'home'
                ? 'var(--warn-soft)'
                : 'var(--elevated)',
          borderColor:
            recommendation.tone === 'qasr'
              ? 'var(--accent)'
              : recommendation.tone === 'home'
                ? 'var(--warn)'
                : 'var(--border)',
        }}
      >
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: recommendation.tone === 'home' ? 'var(--warn)' : 'var(--accent)' }}>
          {recommendation.tone === 'home' ? (
            <Home className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Navigation className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>What to Do Right Now</span>
        </div>
        <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
          {recommendation.windowLabel}
        </p>
        <p className="mt-1 text-sm font-bold leading-snug">
          {recommendation.headline}
        </p>
        <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
          {recommendation.detail}
        </p>
      </div>

      {/* Today's Travel Prayer Breakdown */}
      <div>
        <p
          className="mb-2 text-[11px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--muted)' }}
        >
          Today&apos;s Travel Breakdown
        </p>

        <div className="space-y-1.5">
          {analysis.orderedItems.map((item) => {
            const showDhuhrAsrConnector =
              item.prayer === 'dhuhr' && analysis.canCombineDhuhrAsr;
            const showMaghribIshaConnector =
              item.prayer === 'maghrib' && analysis.canCombineMaghribIsha;

            const badgeBg =
              item.badgeTone === 'qasr'
                ? 'var(--accent-soft)'
                : item.badgeTone === 'home'
                  ? 'var(--warn-soft)'
                  : 'var(--elevated)';
            const badgeColor =
              item.badgeTone === 'qasr'
                ? 'var(--accent)'
                : item.badgeTone === 'home'
                  ? 'var(--warn)'
                  : 'var(--muted)';

            return (
              <div key={item.prayer}>
                <div
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold">
                      {FARD_PRAYER_LABELS[item.prayer]}
                    </span>
                    <span
                      className="text-[10px] tabular-nums"
                      style={{ color: 'var(--muted)' }}
                    >
                      {formatClockTime(item.start)}
                    </span>
                  </div>

                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: badgeBg,
                      color: badgeColor,
                    }}
                  >
                    {item.badgeLabel}
                  </span>
                </div>

                {(showDhuhrAsrConnector || showMaghribIshaConnector) && (
                  <div className="my-0.5 flex items-center justify-center">
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--accent)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Link2 className="h-2.5 w-2.5" />
                      <span>
                        Can Combine:{' '}
                        {showDhuhrAsrConnector
                          ? 'Dhuhr (2) + Asr (2)'
                          : 'Maghrib (3) + Isha (2)'}
                      </span>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step-by-Step Jam' Taqdim vs Jam' Ta'khir */}
      <div className="grid grid-cols-1 gap-2">
        <div
          className="rounded-xl border p-3 text-[11px] leading-relaxed"
          style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
        >
          <p className="font-bold" style={{ color: 'var(--accent)' }}>
            Jam&apos; Taqdim (Combining Early)
          </p>
          <p className="mt-0.5" style={{ color: 'var(--text)' }}>
            During <strong>Dhuhr time</strong>: pray Dhuhr first (<strong>2 Qasr</strong>), then immediately pray Asr (<strong>2 Qasr</strong>). Same for <strong>Maghrib (3) + Isha (2)</strong> during Maghrib time.
          </p>
        </div>
        <div
          className="rounded-xl border p-3 text-[11px] leading-relaxed"
          style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
        >
          <p className="font-bold" style={{ color: 'var(--accent)' }}>
            Jam&apos; Ta&apos;khir (Combining Late)
          </p>
          <p className="mt-0.5" style={{ color: 'var(--text)' }}>
            Make intention before Dhuhr ends. During <strong>Asr time</strong>: pray Dhuhr first (<strong>2</strong>), then Asr (<strong>2</strong>). Same for <strong>Maghrib (3) + Isha (2)</strong> in Isha time.
          </p>
        </div>
        <p className="px-1 text-[10px]" style={{ color: 'var(--muted)' }}>
          Note: <strong>Fajr (2)</strong> and <strong>Maghrib (3)</strong> are never shortened. Behind a resident Imam, pray <strong>Full (4)</strong>.
        </p>
      </div>

      {/* Collapsible Quran & Sunnah Evidence */}
      <details
        className="rounded-xl border px-3 py-2 text-[11px]"
        style={{ backgroundColor: 'var(--elevated)', borderColor: 'var(--border)' }}
      >
        <summary className="cursor-pointer font-semibold" style={{ color: 'var(--accent)' }}>
          Quran &amp; Sunnah on Qasr &amp; Jam&apos;
        </summary>
        <div className="mt-2 space-y-2 leading-relaxed" style={{ color: 'var(--text)' }}>
          <p>
            <strong>Surah An-Nisa (4:101):</strong> &ldquo;When you travel through the land, there is no blame upon you for shortening the prayer.&rdquo;
          </p>
          <p>
            <strong>Sahih Muslim (686):</strong> When asked about shortening prayer during travel, the Prophet (SAW) said: &ldquo;It is a charity (<em>sadaqah</em>) that Allah has bestowed upon you, so accept His charity.&rdquo;
          </p>
          <p>
            <strong>Sahih al-Bukhari (1107, 1109):</strong> The Prophet (SAW) used to combine Dhuhr with Asr and Maghrib with Isha while traveling.
          </p>
        </div>
      </details>
    </div>
  );
}

export function TravelGuideModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travel-guide-title"
      onClick={onClose}
    >
      <div
        className="safe-bottom max-h-[85dvh] w-full max-w-[440px] overflow-y-auto rounded-t-3xl border border-b-0 p-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          color: 'var(--text)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              Traveler Guide
            </span>
            <h2
              id="travel-guide-title"
              className="mt-1.5 text-lg font-bold tracking-tight"
            >
              How to Pray Qasr &amp; Jam&apos;
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Qasr and Jam guide"
            className="tap-target flex items-center justify-center rounded-xl border"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs leading-relaxed">
          <GuideBlock title="Which prayers shorten (Qasr)">
            <ul className="space-y-1">
              <li>• <strong>Dhuhr:</strong> 4 → <strong>2</strong> rak&apos;ahs</li>
              <li>• <strong>Asr:</strong> 4 → <strong>2</strong> rak&apos;ahs</li>
              <li>• <strong>Isha:</strong> 4 → <strong>2</strong> rak&apos;ahs</li>
              <li>• <strong>Fajr (2)</strong> and <strong>Maghrib (3)</strong> never shorten.</li>
            </ul>
          </GuideBlock>

          <GuideBlock title="Which prayers combine (Jam')">
            <p>
              Only <strong>Dhuhr + Asr</strong> and <strong>Maghrib + Isha</strong>{' '}
              may be combined while traveling. Never combine Fajr with Dhuhr, or
              Asr with Maghrib.
            </p>
          </GuideBlock>

          <GuideBlock title="Jam' Taqdim vs. Jam' Ta'khir">
            <ul className="space-y-1.5">
              <li>
                • <strong>Jam&apos; Taqdim (Combine Early):</strong> Pray the second
                prayer right after the first during the first prayer&apos;s window
                (e.g., Dhuhr 2 + Asr 2 during Dhuhr time).
              </li>
              <li>
                • <strong>Jam&apos; Ta&apos;khir (Combine Late):</strong> Make the
                intention before the first prayer&apos;s time ends to delay it, then
                pray both together during the second prayer&apos;s window.
              </li>
            </ul>
          </GuideBlock>

          <GuideBlock title="Reaching Home Rule">
            <p>
              As soon as you enter your home city limits or room, traveler status
              (Qasr) ends immediately — pray all remaining prayers (and any prayer
              you delayed into that window) in <strong>full</strong>.
            </p>
          </GuideBlock>

          <GuideBlock title="Sunnah While Traveling">
            <p>
              Regular Rawatib Sunnah prayers on Dhuhr, Maghrib, and Isha are
              excused while traveling. Keep the <strong>2 Sunnah of Fajr</strong>{' '}
              and <strong>Witr</strong> at night.
            </p>
          </GuideBlock>

          <GuideBlock title="Quran & Sunnah Evidence">
            <div className="space-y-2 leading-relaxed">
              <p>
                <strong>Surah An-Nisa (4:101):</strong> &ldquo;When you travel through the land, there is no blame upon you for shortening the prayer.&rdquo;
              </p>
              <p>
                <strong>Sahih Muslim (686):</strong> Shortening prayer is a charity (<em>sadaqah</em>) bestowed by Allah.
              </p>
              <p>
                <strong>Sahih al-Bukhari (1107, 1109):</strong> The Prophet (SAW) combined Dhuhr+Asr and Maghrib+Isha while traveling.
              </p>
            </div>
          </GuideBlock>
        </div>
      </div>
    </div>
  );
}

function GuideBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-2xl border p-3.5"
      style={{
        backgroundColor: 'var(--elevated)',
        borderColor: 'var(--border)',
      }}
    >
      <p
        className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider"
        style={{ color: 'var(--accent)' }}
      >
        {title}
      </p>
      <div style={{ color: 'var(--text)' }}>{children}</div>
    </div>
  );
}
