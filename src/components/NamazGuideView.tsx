import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, BookOpen } from 'lucide-react';
import {
  SALAH_CAREFUL_SECTIONS,
  SALAH_STEPS,
} from '../data/namazGuideData';
import { useKeepScreenAwake } from '../utils/keepAwake';
import { SalahPostureIllustration } from './SalahPostureIllustration';
import { loadHisnDuas, type DuaItem } from '../utils/offlineData';

interface NamazGuideViewProps {
  onClose: () => void;
}

type GuideTab = 'steps' | 'careful';

export function NamazGuideView({ onClose }: NamazGuideViewProps) {
  useKeepScreenAwake(true);
  const [tab, setTab] = useState<GuideTab>('steps');
  const [duasById, setDuasById] = useState<Map<string, DuaItem>>(new Map());
  const [selectedOption, setSelectedOption] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    loadHisnDuas()
      .then((file) => {
        if (!active) return;
        const map = new Map<string, DuaItem>();
        for (const cat of file.categories) {
          for (const d of cat.duas) {
            map.set(d.id, d);
          }
        }
        setDuasById(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadedCount = useMemo(() => duasById.size, [duasById]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-10">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back to Namaz tracker"
          className="tap-target flex items-center justify-center rounded-xl border"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Complete Namaz Guide</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Step-by-step walkthrough · Verified authentic duas
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div
        className="grid grid-cols-2 gap-1.5 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('steps')}
          aria-pressed={tab === 'steps'}
          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
          style={{
            backgroundColor: tab === 'steps' ? 'var(--accent)' : 'transparent',
            color: tab === 'steps' ? 'var(--bg)' : 'var(--muted)',
          }}
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Step-by-Step (11)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('careful')}
          aria-pressed={tab === 'careful'}
          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
          style={{
            backgroundColor: tab === 'careful' ? 'var(--accent)' : 'transparent',
            color: tab === 'careful' ? 'var(--bg)' : 'var(--muted)',
          }}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Things to Watch</span>
        </button>
      </div>

      {tab === 'steps' ? (
        <div className="space-y-3">
          {SALAH_STEPS.map((step) => {
            const optionIdx = selectedOption[step.id] ?? 0;
            const duaOptions = step.duas ?? [];
            const activeRef = duaOptions[optionIdx] ?? duaOptions[0];
            const activeDua = activeRef ? duasById.get(activeRef.hisnId) : undefined;

            return (
              <article
                key={step.id}
                className="rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <div className="space-y-3">
                  <div>
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--accent)' }}
                    >
                      Step {step.stepNumber}
                    </span>
                    <h2 className="text-sm font-bold leading-tight">{step.title}</h2>
                  </div>

                  <SalahPostureIllustration posture={step.posture} />

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                    {step.summary}
                  </p>
                </div>

                <p
                  className="mt-2.5 rounded-xl border px-3 py-2 text-[11px] italic"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  Tip: {step.tip}
                </p>

                {/* Verified Multiple Authentic Duas Selector */}
                {duaOptions.length > 0 && (
                  <div
                    className="mt-3 border-t pt-3"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    {duaOptions.length > 1 && (
                      <div className="mb-2.5 flex flex-wrap gap-1.5">
                        {duaOptions.map((opt, idx) => {
                          const active = idx === optionIdx;
                          return (
                            <button
                              key={opt.hisnId}
                              type="button"
                              onClick={() =>
                                setSelectedOption((prev) => ({
                                  ...prev,
                                  [step.id]: idx,
                                }))
                              }
                              aria-pressed={active}
                              className="min-h-[30px] rounded-lg border px-2.5 text-[10px] font-semibold"
                              style={{
                                backgroundColor: active
                                  ? 'var(--accent)'
                                  : 'var(--elevated)',
                                borderColor: active ? 'transparent' : 'var(--border)',
                                color: active ? 'var(--bg)' : 'var(--muted)',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {loadedCount === 0 || !activeDua ? (
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Loading verified dua…
                      </p>
                    ) : (
                      <div
                        className="rounded-xl border p-3"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                        }}
                      >
                        <p className="arabic-text text-right text-lg" style={{ color: 'var(--text)' }}>
                          {activeDua.arabic}
                        </p>
                        {activeDua.transliteration && (
                          <p
                            className="mt-2 text-[11px] italic leading-relaxed"
                            style={{ color: 'var(--accent)' }}
                          >
                            {activeDua.transliteration}
                          </p>
                        )}
                        <p className="mt-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                          {activeDua.translation}
                        </p>
                        {activeDua.reference && (
                          <p className="mt-1.5 text-[10px] font-medium" style={{ color: 'var(--muted)' }}>
                            {activeDua.reference}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {SALAH_CAREFUL_SECTIONS.map((section) => (
            <section
              key={section.title}
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
              }}
            >
              <h2 className="mb-2.5 text-sm font-bold" style={{ color: 'var(--accent)' }}>
                {section.title}
              </h2>
              <ul className="space-y-2 text-xs leading-relaxed">
                {section.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span style={{ color: 'var(--text)' }}>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
