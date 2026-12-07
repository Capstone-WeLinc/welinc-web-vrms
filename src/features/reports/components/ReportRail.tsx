import { Banknote, CalendarDays, Download, FileText, Layers, Mail, Star, Users, Wrench, type LucideIcon } from 'lucide-react';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { cn } from '@/lib/utils';
import { GROUPS, type View } from '../lib/reports';

const GROUP_ICONS: Record<string, LucideIcon> = { 'Daily operations': CalendarDays, Repairs: Wrench, Costs: Banknote, People: Users };

interface Props {
  reports: ReportInfo[];
  view: View;
  onView: (view: View) => void;
  favoriteCount: number;
  exportCount: number;
  savedCount: number;
  subscriptionCount: number;
}

export function ReportRail({ reports, view, onView, favoriteCount, exportCount, savedCount, subscriptionCount }: Props) {
  const item = (id: View, label: string, Icon: LucideIcon, count: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={view === id}
      onClick={() => onView(id)}
      className={cn(
        'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring',
        view === id ? 'bg-secondary font-semibold text-primary' : 'text-foreground hover:bg-muted',
      )}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className="text-caption text-muted-foreground tabular-nums">{count}</span>
    </button>
  );
  const heading = (text: string) => <p className="px-3 pt-4 pb-1 text-caption font-semibold text-muted-foreground">{text}</p>;

  return (
    <nav aria-label="Report groups" className="flex flex-col gap-0.5 rounded-xl bg-card p-2 shadow-card">
      {item('all', 'All reports', Layers, reports.length)}
      {item('favorites', 'Favorites', Star, favoriteCount)}
      {heading('Library')}
      {GROUPS.map((group) => {
        const count = reports.filter((r) => r.group === group).length;
        return count > 0 && item(group, group, GROUP_ICONS[group] ?? Layers, count);
      })}
      {heading('Yours')}
      {item('saved', 'Saved reports', FileText, savedCount)}
      {item('scheduled', 'Scheduled reports', Mail, subscriptionCount)}
      {item('exports', 'Recent exports', Download, exportCount)}
    </nav>
  );
}
