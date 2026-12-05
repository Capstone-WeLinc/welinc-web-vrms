import { Star } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { cn } from '@/lib/utils';
import { GROUPS } from '../lib/reports';
import { FavoriteButton } from './FavoriteButton';
import { REPORT_ICONS } from './reportIcons';
import { SubscribedChip } from './SubscribedChip';

interface Props {
  reports: ReportInfo[];
  selected: string | null;
  onSelect: (key: string) => void;
  favorites: string[];
  /** "Daily" for a report the caller subscribes to (AC-2) */
  subscribed: Record<string, string>;
  onToggleFavorite: (key: string) => void;
  /** Set when a search is on, so an empty list can offer to clear it */
  search: string;
  onClearSearch: () => void;
}

export function ReportList({ reports, selected, onSelect, favorites, subscribed, onToggleFavorite, search, onClearSearch }: Props) {
  if (reports.length === 0) {
    return search.trim() ? (
      <EmptyState
        title="No reports match"
        action={
          <Button variant="outline" onClick={onClearSearch}>
            Clear search
          </Button>
        }
      />
    ) : (
      <EmptyState icon={Star} title="No favorites yet" description="Star a report to keep it here." />
    );
  }
  return (
    <>
      {GROUPS.map((group) => {
        const items = reports.filter((r) => r.group === group);
        if (items.length === 0) return null;
        return (
          <section key={group} aria-label={group}>
            <h2 className="px-3 pt-2 pb-1 text-caption font-semibold text-muted-foreground">{group}</h2>
            <ul>
              {items.map((report) => {
                const Icon = REPORT_ICONS[report.key];
                const on = report.key === selected;
                return (
                  <li key={report.key} className={cn('flex items-center gap-1 rounded-lg pr-1', on ? 'bg-secondary' : 'hover:bg-muted')}>
                    <button
                      type="button"
                      aria-current={on ? 'true' : undefined}
                      onClick={() => onSelect(report.key)}
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card shadow-card">
                        {Icon && <Icon aria-hidden="true" className="size-4 text-primary" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-body font-semibold text-foreground">{report.title}</span>
                        <span className="block truncate text-small text-muted-foreground">{report.description}</span>
                      </span>
                    </button>
                    {subscribed[report.key] && <SubscribedChip frequency={subscribed[report.key]} />}
                    <FavoriteButton title={report.title} on={favorites.includes(report.key)} onToggle={() => onToggleFavorite(report.key)} />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
