import { useState } from 'react';
import { Search } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { GarageFilter } from '../../garages/GarageFilter';
import { useGarageFilter } from '../../garages/useGarageFilter';
import { RecentExports } from '../components/RecentExports';
import { ReportList } from '../components/ReportList';
import { ReportPanel } from '../components/ReportPanel';
import { ReportRail } from '../components/ReportRail';
import { SavedReportList } from '../components/SavedReportList';
import { ScheduleDialog } from '../components/ScheduleDialog';
import { ScheduledList } from '../components/ScheduledList';
import { useSavedReports } from '../hooks/useSavedReports';
import { useSubscriptions } from '../hooks/useSubscriptions';
import { useReportExport } from '../hooks/useReportExport';
import { useReportsLanding } from '../hooks/useReportsLanding';
import { FREQUENCY_LABELS, inView, landingQuery, listSections, searchReports, type View } from '../lib/reports';

// Spec 0041, AC-2 and AC-44 to AC-47: a rail, one list and a preview panel. On a wide screen the
// list and the panel share one height and scroll inside, so the page itself does not.
const BOX = 'reports-pane rounded-xl bg-card shadow-card';

export function ReportsPage() {
  const { reports, error, loadCatalog, favorites, toggleFavorite, exports, exportsError, loadExports } = useReportsLanding();
  const { busy, run } = useReportExport(loadExports);
  const saved = useSavedReports();
  const subscriptions = useSubscriptions();
  // The paused notice and the notification settings link here (AC-40)
  const { hash } = useLocation();
  const [view, setView] = useState<View>(hash === '#scheduled' ? 'scheduled' : 'all');
  const [scheduling, setScheduling] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  // The page's own garage filter (QA): it fills in the garage when a ready made report opens
  const garageChoices = useGarageFilter();
  const [garage, setGarage] = useState<string | undefined>(undefined);
  const garageId = garageChoices.resolve(garage);

  // The old anchor (earlier notifications and links) lands on the new one
  if (hash === '#subscriptions') return <Navigate to="/reports#scheduled" replace />;

  const found = reports ? searchReports(inView(reports, view, favorites), search) : [];
  // QA: in All reports the favorites lead; the list and the first pick follow that order
  const sections = listSections(found, favorites, view === 'all');
  const shown = sections.flatMap((section) => section.items);
  // The panel follows the list: the picked report while it is listed, else the first one
  const selected = shown.find((r) => r.key === picked) ?? shown[0] ?? reports?.find((r) => r.key === picked) ?? reports?.[0];
  const subscribed = Object.fromEntries(
    (subscriptions.items ?? []).filter((s) => !s.savedReportId).map((s) => [s.reportKey, FREQUENCY_LABELS[s.frequency]]),
  );
  const favoriteCount = reports?.filter((r) => favorites.includes(r.key)).length ?? 0;

  const changeView = (next: View) => {
    setView(next);
    if (next === 'exports') loadExports();
  };

  return (
    <>
      <PageHeader title="Reports" help="reports" context="Pick a report to see what it holds, then open it or export it." />
      {error ? (
        <ErrorState kind="page" message={error} onRetry={loadCatalog} />
      ) : !reports ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="reports-columns grid items-start gap-4">
          <ReportRail
            reports={reports}
            view={view}
            onView={changeView}
            favoriteCount={favoriteCount}
            exportCount={exports?.length ?? 0}
            savedCount={saved.items?.length ?? 0}
            subscriptionCount={subscriptions.items?.length ?? 0}
          />
          <div className={`flex min-w-0 flex-col gap-1 p-3 ${BOX}`}>
            {view !== 'exports' && view !== 'scheduled' && (
              <div className="flex shrink-0 flex-wrap gap-1.5">
                <div className="relative min-w-40 flex-1">
                  <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input type="search" aria-label="Search reports" placeholder="Search reports" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
                </div>
                <GarageFilter choices={garageChoices} value={garageId} onChange={setGarage} />
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {view === 'exports' ? (
                <RecentExports
                  exports={exports}
                  error={exportsError}
                  onRetry={loadExports}
                  busy={busy}
                  onAgain={(item, format) => void run(item.id, item.reportKey, format, item.query ?? '')}
                />
              ) : view === 'saved' ? (
                <SavedReportList saved={saved} search={search} onClearSearch={() => setSearch('')} onDeleted={subscriptions.reload} />
              ) : view === 'scheduled' ? (
                <ScheduledList subscriptions={subscriptions} />
              ) : (
                <ReportList
                  subscribed={subscribed}
                  sections={sections}
                  selected={selected?.key ?? null}
                  onSelect={setPicked}
                  favorites={favorites}
                  onToggleFavorite={(key) => void toggleFavorite(key)}
                  search={search}
                  onClearSearch={() => setSearch('')}
                />
              )}
            </div>
          </div>
          {selected && (
            <div className={`min-w-0 overflow-y-auto p-5 ${BOX}`}>
              <ReportPanel
                report={selected}
                favorite={favorites.includes(selected.key)}
                onToggleFavorite={() => void toggleFavorite(selected.key)}
                busy={busy}
                onExport={(format) => void run(`${selected.key}:${format}`, selected.key, format, landingQuery(selected, garageId))}
                saved={saved.items?.filter((s) => s.reportKey === selected.key) ?? []}
                subscribed={subscribed[selected.key]}
                onSchedule={() => setScheduling(true)}
                garageId={garageId}
              />
            </div>
          )}
        </div>
      )}
      {selected && scheduling && (
        <ScheduleDialog report={selected} onClose={() => setScheduling(false)} onScheduled={subscriptions.reload} />
      )}
    </>
  );
}
