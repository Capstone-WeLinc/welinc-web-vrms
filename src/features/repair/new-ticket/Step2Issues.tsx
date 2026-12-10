import { useMemo } from 'react';
import { AlertTriangle, BookOpen, Check, History, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ListError } from '@/components/shared/ListError';
import { cn } from '@/lib/utils';
import type { EntryOption, IssueCategory } from '@/lib/api/knowledgeApi';
import { rootCausesFor } from '@/lib/repairOptions';
import { formatHours, formatShortDate } from '@/lib/utils/format';
import { DESCRIPTION_LIMIT, MAX_ISSUES } from '../lib/repairFormSchema';
import type { ReadState } from './useNewTicketData';
import { singleIssueHours } from './logic';
import type {
  CommonIssueItem,
  GuideMatchItem,
  NewTicketIssueDraft,
  NewTicketTruck,
  NewTicketVehicleSummary,
} from './types';

export interface Step2IssuesProps {
  now: Date;
  truck: NewTicketTruck | null;
  summary: NewTicketVehicleSummary | null;
  issues: NewTicketIssueDraft[];
  openIssueIndex: number;
  categories: IssueCategory[];
  entries: EntryOption[];
  guideMatches: GuideMatchItem[];
  categoriesRead: ReadState;
  entriesRead: ReadState;
  guideRead: ReadState;
  knowledgeEnabled: boolean;
  /** Create was refused: mark what the open issue is missing. */
  showValidationErrors: boolean;
  onOpenIssueChange: (index: number) => void;
  onAddIssue: () => void;
  onRemoveIssue: (index: number) => void;
  onUpdateIssue: (index: number, patch: Partial<NewTicketIssueDraft>) => void;
  onApplyGuide: (index: number, guide: GuideMatchItem) => void;
  onUnlinkGuide: (index: number) => void;
  onPickCommonChip: (chip: CommonIssueItem) => void;
}

export function Step2Issues({
  now,
  truck,
  summary,
  issues,
  openIssueIndex,
  categories,
  entries,
  guideMatches,
  categoriesRead,
  entriesRead,
  guideRead,
  knowledgeEnabled,
  showValidationErrors,
  onOpenIssueChange,
  onAddIssue,
  onRemoveIssue,
  onUpdateIssue,
  onApplyGuide,
  onUnlinkGuide,
  onPickCommonChip,
}: Step2IssuesProps) {
  const safeIndex = Math.min(Math.max(0, openIssueIndex), Math.max(0, issues.length - 1));
  const openIssue = issues[safeIndex];

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const entriesById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);

  const activeCategoryId = openIssue?.categoryId || guideMatches[0]?.categoryId || '';
  const activeCategory = activeCategoryId ? categoriesById.get(activeCategoryId) : undefined;

  // AC-8: comeback card when the truck has a recurring issue in this system
  const comeback = useMemo(() => {
    if (!summary || !activeCategoryId) return null;
    const item = summary.recurringIssues.find((r) => r.categoryId === activeCategoryId);
    if (!item) return null;
    const daysAgo = Math.max(1, Math.round((now.getTime() - Date.parse(item.lastClosedAt)) / 86_400_000));
    return {
      ...item,
      daysAgo,
      mechanicNames: item.lastMechanics.map((m) => m.name).join(', '),
    };
  }, [activeCategoryId, now, summary]);

  const duplicateWarning = useMemo(() => {
    if (!openIssue) return null;
    const duplicate = issues.find((other, idx) => {
      if (idx === safeIndex) return false;
      if (openIssue.knowledgeEntryId && other.knowledgeEntryId === openIssue.knowledgeEntryId) return true;
      return Boolean(
        openIssue.categoryId &&
          openIssue.rootCause &&
          other.categoryId === openIssue.categoryId &&
          other.rootCause === openIssue.rootCause,
      );
    });
    return duplicate ? 'A similar issue is already listed on this ticket.' : null;
  }, [issues, openIssue, safeIndex]);

  const earlierRepairs = useMemo(() => {
    if (!summary || !activeCategoryId) return [];
    return summary.recentRepairs.filter((r) => r.categoryIds.includes(activeCategoryId));
  }, [activeCategoryId, summary]);

  const commonIssues = summary?.commonIssues ?? [];
  const openEntry = openIssue?.knowledgeEntryId ? entriesById.get(openIssue.knowledgeEntryId) : undefined;
  const openSummaryText = openIssue?.description.trim() || openEntry?.name || 'No description yet';

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 px-4 pt-3.5 pb-4 new-ticket-side-grid md:px-5">
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-0.5">
        <div className="flex flex-col gap-2">
          {issues.map((issue, idx) => {
            const isOpen = idx === safeIndex;
            const cat = issue.categoryId ? categoriesById.get(issue.categoryId) : undefined;
            const linkedEntry = issue.knowledgeEntryId ? entriesById.get(issue.knowledgeEntryId) : undefined;
            const hours = singleIssueHours(issue, entriesById, categoriesById, knowledgeEnabled);

            if (!isOpen) {
              const title = issue.description.trim() || linkedEntry?.name;
              return (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => onOpenIssueChange(idx)}
                  className="flex w-full items-center gap-3 rounded-xl border border-card-edge bg-card px-3.5 py-2.5 text-left transition-colors outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-caption font-semibold text-muted-strong tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-small font-medium text-foreground">
                    {title || <span className="font-normal text-muted-foreground">No description yet</span>}
                  </span>
                  <span className="shrink-0 text-caption">
                    {cat ? (
                      issue.rootCause ? (
                        <span className="text-muted-foreground">
                          {cat.name}, {issue.rootCause.toLowerCase()}
                        </span>
                      ) : (
                        <span className="text-warning">Needs a root cause</span>
                      )
                    ) : (
                      <span className="text-warning">Needs a system</span>
                    )}
                  </span>
                  {hours > 0 && (
                    <span className="shrink-0 text-caption font-medium text-muted-foreground tabular-nums">
                      {formatHours(hours)}
                    </span>
                  )}
                </button>
              );
            }

            const causes = cat ? rootCausesFor(cat.name) : [];
            const linkedHours =
              linkedEntry && knowledgeEnabled ? (linkedEntry.typicalHours ?? linkedEntry.estimatedHours) : null;
            const text = issue.description.trim();
            const badDescription =
              showValidationErrors && ((!text && !issue.knowledgeEntryId) || text.length > DESCRIPTION_LIMIT);
            const badSystem = showValidationErrors && !issue.categoryId;
            const badCause = showValidationErrors && !issue.rootCause;

            return (
              <div
                key={issue.id}
                className="flex flex-col gap-2.5 rounded-xl border-2 border-primary bg-card p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-caption font-semibold text-primary-foreground tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="flex-1 text-small font-semibold text-foreground">Issue {idx + 1}</span>
                  {issues.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-foreground"
                      aria-label={`Remove issue ${idx + 1}`}
                      onClick={() => onRemoveIssue(idx)}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>

                <div>
                  <Textarea
                    rows={2}
                    maxLength={DESCRIPTION_LIMIT}
                    value={issue.description}
                    onChange={(e) => onUpdateIssue(idx, { description: e.target.value })}
                    placeholder="What is wrong, and what the driver reported"
                    aria-label={`Issue ${idx + 1} description`}
                    aria-invalid={badDescription || undefined}
                    className="min-h-16"
                  />
                </div>

                {linkedEntry && (
                  <div className="flex flex-wrap items-center gap-1.5 text-caption text-muted-foreground">
                    <BookOpen aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>
                      Guide <strong className="font-semibold text-foreground">{linkedEntry.name}</strong> set the
                      system and cause{linkedHours ? `, about ${formatHours(linkedHours)}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnlinkGuide(idx)}
                      className="ml-1 font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      Unlink
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={`nt-sys-${issue.id}`} className="mb-1 block text-label">
                      System
                    </label>
                    <Select
                      value={issue.categoryId || undefined}
                      onValueChange={(nextCategoryId) => {
                        const nextCat = categoriesById.get(nextCategoryId);
                        const nextCauses = nextCat ? rootCausesFor(nextCat.name) : [];
                        const keepCause = nextCauses.includes(issue.rootCause);
                        const keepGuide =
                          Boolean(issue.knowledgeEntryId) &&
                          entriesById.get(issue.knowledgeEntryId)?.categoryId === nextCategoryId;
                        onUpdateIssue(idx, {
                          categoryId: nextCategoryId,
                          rootCause: keepCause ? issue.rootCause : '',
                          knowledgeEntryId: keepGuide ? issue.knowledgeEntryId : '',
                        });
                      }}
                    >
                      <SelectTrigger id={`nt-sys-${issue.id}`} className="w-full" aria-invalid={badSystem || undefined}>
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent align="start">
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {categoriesRead.failed && <ListError message="The systems didn’t load." onRetry={categoriesRead.retry} />}
                  </div>

                  <div>
                    <label htmlFor={`nt-cause-${issue.id}`} className="mb-1 block text-label">
                      Root cause
                    </label>
                    <Select
                      value={issue.rootCause || undefined}
                      disabled={!cat}
                      onValueChange={(nextCause) => onUpdateIssue(idx, { rootCause: nextCause })}
                    >
                      <SelectTrigger id={`nt-cause-${issue.id}`} className="w-full" aria-invalid={badCause || undefined}>
                        <SelectValue placeholder={cat ? 'Choose' : 'Pick a system first'} />
                      </SelectTrigger>
                      <SelectContent align="start">
                        {causes.map((cause) => (
                          <SelectItem key={cause} value={cause}>
                            {cause}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {cat ? `${causes.length} causes fit ${cat.name}` : 'The system narrows this list'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={issues.length >= MAX_ISSUES}
            onClick={onAddIssue}
            className="border-transparent bg-info-bg text-primary hover:bg-accent"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add issue
          </Button>
        </div>

        {truck && commonIssues.length > 0 && (
          <section className="mt-1 flex flex-col gap-2">
            <p className="text-label">
              Common on {[truck.make, truck.model].filter(Boolean).join(' ')}, with times logged in the last 12 months
            </p>
            <div className="flex flex-wrap gap-2">
              {commonIssues.slice(0, 5).map((chip) => {
                const used = issues.some((i) => i.knowledgeEntryId === chip.knowledgeEntryId);
                return (
                  <button
                    key={chip.knowledgeEntryId}
                    type="button"
                    disabled={used || issues.length >= MAX_ISSUES}
                    onClick={() => onPickCommonChip(chip)}
                    title={`Logged ${chip.count} times on this model`}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-caption font-medium transition-colors outline-none tabular-nums',
                      'focus-visible:ring-2 focus-visible:ring-ring',
                      used
                        ? 'border-transparent bg-success-bg text-success'
                        : 'border-border bg-card text-primary hover:bg-info-bg disabled:opacity-50',
                    )}
                  >
                    {used ? (
                      <Check aria-hidden="true" className="size-3.5 shrink-0" />
                    ) : (
                      <Plus aria-hidden="true" className="size-3.5 shrink-0" />
                    )}
                    <span>{chip.name}</span>
                    <span className="font-semibold text-muted-strong">{chip.count}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <aside
        aria-label="Issue help"
        className="flex max-h-full flex-col gap-3 self-start overflow-y-auto rounded-xl bg-muted p-4"
      >
        <div className="flex flex-col gap-1">
          <div className="text-caption font-semibold text-muted-foreground">Help for issue {safeIndex + 1}</div>
          <div className="line-clamp-2 text-body font-medium text-foreground">{openSummaryText}</div>
        </div>

        {comeback && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg bg-error-bg p-3 text-caption text-error"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <div>
              <strong className="font-semibold">Comeback.</strong> {comeback.categoryName} repair on this truck{' '}
              {comeback.daysAgo} {comeback.daysAgo === 1 ? 'day' : 'days'} ago,{' '}
              <span className="font-mono font-medium whitespace-nowrap">{comeback.lastRepairNumber}</span>
              {comeback.mechanicNames ? ` by ${comeback.mechanicNames}` : ''}. Check that work first.
            </div>
          </div>
        )}

        {duplicateWarning && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg bg-warning-bg p-2.5 text-caption text-warning"
          >
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{duplicateWarning}</span>
          </div>
        )}

        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
            <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Suggested guides</span>
          </div>
          {guideMatches.length > 0 && !openIssue?.knowledgeEntryId && (
            <p className="text-caption text-muted-foreground">One tap sets the system and hours</p>
          )}
          {(guideRead.failed || entriesRead.failed) && (
            <ListError
              message="The guides didn’t load."
              onRetry={() => {
                guideRead.retry();
                entriesRead.retry();
              }}
            />
          )}
          {guideMatches.length > 0 ? (
            <div className="flex flex-col gap-2">
              {guideMatches.map((guide) => {
                const isUsed = openIssue?.knowledgeEntryId === guide.id;
                return (
                  <button
                    key={guide.id}
                    type="button"
                    onClick={() => onApplyGuide(safeIndex, guide)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isUsed
                        ? 'border-success bg-success-bg'
                        : 'border-border bg-card hover:bg-accent',
                    )}
                  >
                    <BookOpen aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-small font-semibold text-foreground">{guide.name}</span>
                      <span className="block text-caption text-muted-foreground">
                        {guide.categoryName}
                        {guide.hours ? `, about ${formatHours(guide.hours)}` : ''}
                      </span>
                    </span>
                    {isUsed ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-caption font-semibold text-success">
                        <Check aria-hidden="true" className="size-3.5" />
                        Used
                      </span>
                    ) : (
                      <span className="flex shrink-0 flex-col items-end text-caption tabular-nums">
                        {guide.fixedFirstTime != null && (
                          <strong className="font-semibold text-muted-strong">{guide.fixedFirstTime}% first time</strong>
                        )}
                        <span className="font-semibold text-primary">Use</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-small text-muted-foreground">
              {(openIssue?.description.trim().length ?? 0) < 12
                ? 'Type at least 12 characters and matching guides show here.'
                : 'No guide matches yet. Choose the system and root cause by hand.'}
            </p>
          )}
        </section>

        <section className="flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
            <History aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Earlier on {truck ? truck.plateNumber : 'this truck'}</span>
          </div>
          <p className="text-caption text-muted-foreground">
            {activeCategory ? `${activeCategory.name} repairs, newest first` : 'Shows once the issue has a system'}
          </p>
          {activeCategory &&
            (earlierRepairs.length > 0 ? (
              <div className="flex flex-col gap-2">
                {earlierRepairs.map((repair) => (
                  <div key={repair.repairNumber} className="flex flex-col gap-0.5 text-small">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{repair.work}</span>
                      <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                        {repair.closedAt ? formatShortDate(repair.closedAt, now) : '—'}
                      </span>
                    </div>
                    <div className="text-caption text-muted-foreground">
                      {repair.mechanics.join(', ') || 'Unassigned'},{' '}
                      <span className="font-mono whitespace-nowrap">{repair.repairNumber}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-small text-muted-foreground">
                No {activeCategory.name.toLowerCase()} repairs in VRMS
              </p>
            ))}
        </section>
      </aside>
    </div>
  );
}
