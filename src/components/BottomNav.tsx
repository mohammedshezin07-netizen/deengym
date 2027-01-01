import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CheckSquare,
  Clock,
  Dumbbell,
  HeartHandshake,
  Home,
  ScrollText,
  type LucideIcon,
} from 'lucide-react';
import type { AppSpace, DeenTab, DunyaTab } from '../types/navigation';

interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
}

const DEEN_TABS: NavItem<DeenTab>[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'namaz', label: 'Namaz', icon: Clock },
  { id: 'quran', label: 'Quran', icon: BookOpen },
  { id: 'duas', label: 'Duas', icon: HeartHandshake },
  { id: 'stories', label: 'Stories', icon: ScrollText },
];

const DUNYA_TABS: NavItem<DunyaTab>[] = [
  { id: 'today', label: 'Today', icon: CalendarCheck2 },
  { id: 'gym', label: 'Gym', icon: Dumbbell },
  { id: 'habits', label: 'Habits', icon: CheckSquare },
  { id: 'stats', label: 'Stats', icon: BarChart3 },
];

interface BottomNavProps {
  space: AppSpace;
  activeDeenTab: DeenTab;
  activeDunyaTab: DunyaTab;
  onSelectDeenTab: (tab: DeenTab) => void;
  onSelectDunyaTab: (tab: DunyaTab) => void;
}

export function BottomNav({
  space,
  activeDeenTab,
  activeDunyaTab,
  onSelectDeenTab,
  onSelectDunyaTab,
}: BottomNavProps) {
  return (
    <nav
      aria-label={space === 'deen' ? 'Deen navigation' : 'Dunya navigation'}
      className="safe-bottom shrink-0 border-t"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {space === 'deen' ? (
        <div className="grid grid-cols-5 px-1 py-1.5">
          {DEEN_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeDeenTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDeenTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="tap-target flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors"
                style={{
                  color: active ? 'var(--accent)' : 'var(--muted)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[11px] font-medium leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-4 px-2 py-1.5">
          {DUNYA_TABS.map((item) => {
            const Icon = item.icon;
            const active = activeDunyaTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectDunyaTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="tap-target flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 transition-colors"
                style={{
                  color: active ? 'var(--accent)' : 'var(--muted)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className="text-[11px] font-medium leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </nav>
  );
}
