import { useState } from 'react';
import { Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { RecentExports } from '../components/RecentExports';
import { ReportList } from '../components/ReportList';
import { ReportPanel } from '../components/ReportPanel';
import { ReportRail } from '../components/ReportRail';
import { useReportExport } from '../hooks/useReportExport';
import { useReportsLanding } from '../hooks/useReportsLanding';
import { inView, searchReports, type View } from '../lib/reports';

// Spec 0041, AC-2 and AC-44 to AC-47: a rail, one list and a preview panel. On a wide screen the
// list and the panel share one height and scroll inside, so the page itself does not.
const BOX = 'reports-pane rounded-xl bg-card shadow-card';

export function ReportsPage() {
  const { reports, error, loadCatalog, favorites, toggleFavorite, exports, exportsError, loadExports } = useReportsLanding();
  const { busy, run } = useReportExport(loadExports);
  const [view, setView] = useState<View>('all');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const shown = reports ? searchReports(inView(reports, view, favorites), search) : [];
  // The panel follows the list: the picked report while it is listed, else the first one
  const selected = shown.find((r) => r.key === picked) ?? shown[0] ?? reports?.find((r) => r.key === picked) ?? reports?.[0];
  const favoriteCount = reports?.filter((r) => favorites.includes(r.key)).length ?? 0;

  const changeView = (next: View) => {
    setView(next);
    if (next === 'exports') loadExports();
  };

  return (
    <>
      <PageHeader title="Reports" context="Pick a report to see what it holds, then open it or export it." />
      {error ? (
        <ErrorState kind="page" message={error} onRetry={loadCatalog} />
      ) : !reports ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="reports-columns grid items-start gap-4">
          <ReportRail reports={reports} view={view} onView={changeView} favoriteCount={favoriteCount} exportCount={exports?.length ?? 0} />
          <div className={`flex min-w-0 flex-col gap-1 p-3 ${BOX}`}>
            {view !== 'exports' && (
              <div className="relative shrink-0">
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" aria-label="Search reports" placeholder="Search reports" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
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
              ) : (
                <ReportList
                  reports={shown}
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
                onExport={(format) => void run(`${selected.key}:${format}`, selected.key, format)}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
