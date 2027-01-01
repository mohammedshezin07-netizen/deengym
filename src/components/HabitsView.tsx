import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Archive, ArchiveRestore, Check, Pencil, Plus, ShieldAlert, Sparkles, X } from 'lucide-react';
import { FARD_PRAYER_LABELS } from '../constants/prayer';
import { db, type Habit, type HabitAnchor, type HabitType } from '../db/database';
import { getLocalDateKey } from '../utils/dates';

const ANCHOR_OPTIONS: { id: HabitAnchor; label: string }[] = [
  { id: 'anytime', label: 'Anytime' },
  { id: 'fajr', label: `After ${FARD_PRAYER_LABELS.fajr}` },
  { id: 'dhuhr', label: `After ${FARD_PRAYER_LABELS.dhuhr}` },
  { id: 'asr', label: `After ${FARD_PRAYER_LABELS.asr}` },
  { id: 'maghrib', label: `After ${FARD_PRAYER_LABELS.maghrib}` },
  { id: 'isha', label: `After ${FARD_PRAYER_LABELS.isha}` },
];

export function HabitsView() {
  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? [];
  const [showArchived, setShowArchived] = useState(false);

  // Create form state
  const [title, setTitle] = useState('');
  const [type, setType] = useState<HabitType>('build');
  const [anchor, setAnchor] = useState<HabitAnchor>('anytime');
  const [formError, setFormError] = useState<string | null>(null);

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState<HabitType>('build');
  const [editAnchor, setEditAnchor] = useState<HabitAnchor>('anytime');

  const visibleHabits = habits.filter((h) => Boolean(h.archived) === showArchived);
  const activeCount = habits.filter((h) => !h.archived).length;
  const archivedCount = habits.filter((h) => h.archived).length;

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const trimmed = title.trim();
    if (!trimmed) {
      setFormError('Enter a habit name.');
      return;
    }

    await db.habits.add({
      title: trimmed,
      type,
      anchor: type === 'avoid' ? 'anytime' : anchor,
      createdAt: getLocalDateKey(),
      archived: false,
    });

    setTitle('');
    setType('build');
    setAnchor('anytime');
  };

  const handleStartEdit = (habit: Habit) => {
    if (habit.id === undefined) return;
    setEditingId(habit.id);
    setEditTitle(habit.title);
    setEditType(habit.type);
    setEditAnchor(habit.anchor);
  };

  const handleSaveEdit = async (id: number) => {
    const trimmed = editTitle.trim();
    if (!trimmed) return;
    await db.habits.update(id, {
      title: trimmed,
      type: editType,
      anchor: editType === 'avoid' ? 'anytime' : editAnchor,
    });
    setEditingId(null);
  };

  const handleToggleArchive = async (habit: Habit) => {
    if (habit.id === undefined) return;
    await db.habits.update(habit.id, { archived: !habit.archived });
    if (editingId === habit.id) setEditingId(null);
  };

  const getAnchorLabel = (id: HabitAnchor): string =>
    ANCHOR_OPTIONS.find((opt) => opt.id === id)?.label ?? 'Anytime';

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4 pb-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Habits Manager</h1>
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Build prayer-anchored routines or track clean days for habits you avoid.
        </p>
      </div>

      {/* Create New Habit Card */}
      <section
        className="rounded-2xl border p-4"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <h2 className="mb-3 text-sm font-semibold">Add Habit</h2>
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder={
              type === 'build'
                ? 'e.g., Read 10 pages, Walk 20 mins'
                : 'e.g., No late-night scrolling'
            }
            className="min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />

          <div
            className="grid grid-cols-2 gap-1.5 rounded-xl border p-1"
            style={{
              backgroundColor: 'var(--elevated)',
              borderColor: 'var(--border)',
            }}
          >
            <button
              type="button"
              onClick={() => setType('build')}
              aria-pressed={type === 'build'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors"
              style={{
                backgroundColor: type === 'build' ? 'var(--accent)' : 'transparent',
                color: type === 'build' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Build Habit</span>
            </button>
            <button
              type="button"
              onClick={() => setType('avoid')}
              aria-pressed={type === 'avoid'}
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors"
              style={{
                backgroundColor: type === 'avoid' ? 'var(--danger)' : 'transparent',
                color: type === 'avoid' ? 'var(--bg)' : 'var(--muted)',
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Avoid Habit</span>
            </button>
          </div>

          {type === 'build' && (
            <div>
              <label
                htmlFor="habit-anchor"
                className="mb-1 block text-xs font-medium"
                style={{ color: 'var(--muted)' }}
              >
                Prayer Anchor
              </label>
              <select
                id="habit-anchor"
                value={anchor}
                onChange={(e) => setAnchor(e.target.value as HabitAnchor)}
                className="min-h-[44px] w-full rounded-xl border px-3 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--elevated)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {ANCHOR_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {formError && (
            <p className="text-xs font-medium" style={{ color: 'var(--danger)' }}>
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--bg)',
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Create Habit</span>
          </button>
        </form>
      </section>

      {/* Active / Archived Switcher */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
          {showArchived ? 'Archived Habits' : 'Active Habits'} ({visibleHabits.length})
        </h2>
        <div
          className="inline-flex rounded-xl border p-0.5 text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className="rounded-lg px-2.5 py-1.5"
            style={{
              backgroundColor: !showArchived ? 'var(--accent-soft)' : 'transparent',
              color: !showArchived ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className="rounded-lg px-2.5 py-1.5"
            style={{
              backgroundColor: showArchived ? 'var(--accent-soft)' : 'transparent',
              color: showArchived ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            Archived ({archivedCount})
          </button>
        </div>
      </div>

      {/* Habit List */}
      <div className="space-y-2.5">
        {visibleHabits.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed px-4 py-8 text-center text-xs"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            {showArchived
              ? 'No archived habits.'
              : 'No habits yet. Create your first routine above.'}
          </div>
        ) : (
          visibleHabits.map((habit) => {
            const isEditing = habit.id !== undefined && editingId === habit.id;
            return (
              <div
                key={habit.id}
                className="rounded-2xl border p-3.5"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: isEditing ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {isEditing && habit.id !== undefined ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      autoFocus
                      className="min-h-[42px] w-full rounded-xl border px-3 text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--elevated)',
                        borderColor: 'var(--border)',
                        color: 'var(--text)',
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value as HabitType)}
                        className="min-h-[40px] rounded-xl border px-2.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--elevated)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      >
                        <option value="build">Build Habit</option>
                        <option value="avoid">Avoid Habit</option>
                      </select>

                      {editType === 'build' ? (
                        <select
                          value={editAnchor}
                          onChange={(e) => setEditAnchor(e.target.value as HabitAnchor)}
                          className="min-h-[40px] rounded-xl border px-2.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--elevated)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        >
                          {ANCHOR_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className="flex items-center justify-center rounded-xl border text-[11px]"
                          style={{
                            borderColor: 'var(--border)',
                            color: 'var(--muted)',
                          }}
                        >
                          Days Clean counter
                        </span>
                      )}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border px-3 text-xs font-medium"
                        style={{
                          borderColor: 'var(--border)',
                          color: 'var(--muted)',
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveEdit(habit.id!)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-3 text-xs font-semibold"
                        style={{
                          backgroundColor: 'var(--accent)',
                          color: 'var(--bg)',
                        }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{habit.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase"
                          style={{
                            backgroundColor:
                              habit.type === 'build'
                                ? 'var(--accent-soft)'
                                : 'var(--danger-soft)',
                            color:
                              habit.type === 'build'
                                ? 'var(--accent)'
                                : 'var(--danger)',
                          }}
                        >
                          {habit.type === 'build' ? 'Build' : 'Avoid'}
                        </span>
                        {habit.type === 'build' && (
                          <span
                            className="rounded-md border px-2 py-0.5 text-[10px] font-medium"
                            style={{
                              borderColor: 'var(--border)',
                              color: 'var(--muted)',
                            }}
                          >
                            {getAnchorLabel(habit.anchor)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!habit.archived && (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(habit)}
                          aria-label={`Edit ${habit.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl"
                          style={{ color: 'var(--muted)' }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleArchive(habit)}
                        aria-label={
                          habit.archived
                            ? `Restore ${habit.title}`
                            : `Archive ${habit.title}`
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl"
                        style={{
                          color: habit.archived ? 'var(--accent)' : 'var(--muted)',
                        }}
                      >
                        {habit.archived ? (
                          <ArchiveRestore className="h-4 w-4" />
                        ) : (
                          <Archive className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
