import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BackLink } from '@/components/shared/BackLink';
import { Button } from '@/components/ui/button';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { NumberKey } from '@/lib/api/analyticsApi';
import { useCan, useModuleOn } from '@/lib/permissions/usePermissions';
import { AnalyticsFilters } from '../components/AnalyticsFilters';
import { NumberList } from '../components/NumberList';
import { NumberPane } from '../components/NumberPane';
import { useNumber } from '../hooks/useNumber';
import { useAnalyticsChoices, useNumbers } from '../hooks/useNumbers';
import { formatPeriodComparison } from '../lib/numbers';
import {
  allowedNumberKeys,
  hasActiveFilters,
  parseAnalyticsQuery,
  resetAnalyticsFilters,
  resolveAnalyticsPeriod,
  toAnalyticsParams,
  toRequestParams,
  type AnalyticsQuery,
} from '../lib/query';

export function AnalyticsPage() {
  const [params, setParams] = useSearchParams();
  const phone = useMediaQuery('(max-width: 767px)');
  const paneHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const canViewCosts = useCan('ticket.costs.view');
  const canViewOutsourceCosts = useCan('ticket.outsource.costs');
  const canViewReports = useCan('reports.view');
  const aiOn = useModuleOn('ai');

  const allowedKeys = useMemo(
    () => allowedNumberKeys({ canViewCosts, aiOn }),
    [canViewCosts, aiOn],
  );
  const { choices, loading: choicesLoading, error: choicesError } = useAnalyticsChoices();
  const query = useMemo(() => {
    const parsed = parseAnalyticsQuery(params, allowedKeys);
    // Spec 0051, AC-18: a model key the choices don't hold falls back to All
    const unknown =
      parsed.model !== null &&
      !choicesLoading &&
      !choicesError &&
      !choices.models.some((m) => m.id === parsed.model);
    return unknown ? { ...parsed, model: null } : parsed;
  }, [params, allowedKeys, choices, choicesLoading, choicesError]);
  const phoneDetail = phone && query.rawNumber !== null;

  const reqParams = useMemo(() => toRequestParams(query), [query]);
  const access = useMemo(
    () => ({ canViewCosts, canViewOutsourceCosts, aiOn }),
    [canViewCosts, canViewOutsourceCosts, aiOn],
  );

  const numbersState = useNumbers(reqParams, access);
  const activePaneKey: NumberKey | null = phone && !phoneDetail ? null : query.number;
  const paneState = useNumber(activePaneKey, reqParams, access);

  const fallbackPeriod = useMemo(() => resolveAnalyticsPeriod(reqParams), [reqParams]);
  const periodRange = numbersState.data?.period ?? paneState.data?.period ?? fallbackPeriod;
  const periodSubtitle = formatPeriodComparison(periodRange);

  const closedSummary = numbersState.data?.numbers.find((n) => n.key === 'closed');
  const closedRepairsCount = closedSummary ? (closedSummary.value ?? closedSummary.sample) : undefined;
  const filtersDirty = hasActiveFilters(query);

  useEffect(() => {
    if (phoneDetail && !paneState.loading) {
      paneHeadingRef.current?.focus();
    }
  }, [phoneDetail, query.number, paneState.loading]);

  const handlePickNumber = (nextKey: NumberKey) => {
    if (phone) {
      setParams(toAnalyticsParams(query, { number: nextKey, keepDefaultNumber: true }), {
        replace: false,
      });
    } else {
      setParams(toAnalyticsParams(query, { number: nextKey, keepDefaultNumber: false }), {
        replace: true,
      });
    }
  };

  const handleFiltersChange = (nextQuery: AnalyticsQuery) => {
    if (phone && !phoneDetail) {
      setParams(toAnalyticsParams(nextQuery, { number: null }), { replace: true });
    } else if (phoneDetail) {
      setParams(toAnalyticsParams(nextQuery, { number: query.number, keepDefaultNumber: true }), {
        replace: true,
      });
    } else {
      setParams(toAnalyticsParams(nextQuery, { number: query.number, keepDefaultNumber: false }), {
        replace: true,
      });
    }
  };

  const handleResetFilters = () => {
    handleFiltersChange(resetAnalyticsFilters(query));
  };

  const handleSelectGarage = (garageId: string) => {
    handleFiltersChange({ ...query, garageId });
  };

  const handleSelectModel = (model: string) => {
    handleFiltersChange({ ...query, model });
  };

  if (phone) {
    if (phoneDetail) {
      const listSearch = toAnalyticsParams(query, { number: null }).toString();
      const listHref = listSearch ? `/analytics?${listSearch}` : '/analytics';
      const garageName = choices.garages.find((g) => g.id === query.garageId)?.name;
      const categoryName = choices.issueTypes.find((c) => c.id === query.categoryId)?.name;
      const modelName = choices.models.find((m) => m.id === query.model)?.name;

      return (
        <div className="flex flex-col">
          <BackLink to={listHref} label="Analytics" />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-small text-muted-foreground">
              {periodSubtitle}
              {garageName ? `, ${garageName}` : ''}
              {categoryName ? `, ${categoryName}` : ''}
              {modelName ? `, ${modelName}` : ''}
            </p>
            {filtersDirty && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-muted-strong"
              >
                Reset
              </Button>
            )}
          </div>
          <NumberPane
            numberKey={query.number}
            detail={paneState.data}
            loading={paneState.loading}
            error={paneState.error}
            closedRepairsCount={closedRepairsCount}
            garageId={query.garageId}
            categoryId={query.categoryId}
            model={query.model}
            hasFilters={filtersDirty}
            canViewReports={canViewReports}
            headingRef={paneHeadingRef}
            onSelectGarage={handleSelectGarage}
            onSelectModel={handleSelectModel}
            onResetFilters={handleResetFilters}
            onRetry={paneState.retry}
          />
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-3">
          <div className="min-w-0">
            <h1 className="text-title text-foreground">Analytics</h1>
            <p className="mt-1 text-small text-muted-foreground">{periodSubtitle}</p>
          </div>
          <AnalyticsFilters
            query={query}
            periodRange={periodRange}
            choices={choices}
            onChange={handleFiltersChange}
            onReset={handleResetFilters}
          />
        </header>

        <NumberList
          numbers={numbersState.data?.numbers ?? null}
          selectedKey={null}
          loading={numbersState.loading}
          error={numbersState.error}
          skeletonCount={allowedKeys.length}
          onPick={handlePickNumber}
          onRetry={numbersState.retry}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:h-below-topbar">
      <header className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-title text-foreground">Analytics</h1>
          <p className="mt-1 text-small text-muted-foreground">{periodSubtitle}</p>
        </div>
        <AnalyticsFilters
          query={query}
          periodRange={periodRange}
          choices={choices}
          onChange={handleFiltersChange}
          onReset={handleResetFilters}
        />
      </header>

      <div className="analytics-columns grid min-h-0 flex-1 gap-4">
        <NumberList
          numbers={numbersState.data?.numbers ?? null}
          selectedKey={query.number}
          loading={numbersState.loading}
          error={numbersState.error}
          skeletonCount={allowedKeys.length}
          onPick={handlePickNumber}
          onRetry={numbersState.retry}
        />

        <NumberPane
          numberKey={query.number}
          detail={paneState.data}
          loading={paneState.loading}
          error={paneState.error}
          closedRepairsCount={closedRepairsCount}
          garageId={query.garageId}
          categoryId={query.categoryId}
          model={query.model}
          hasFilters={filtersDirty}
          canViewReports={canViewReports}
          onSelectGarage={handleSelectGarage}
            onSelectModel={handleSelectModel}
          onResetFilters={handleResetFilters}
          onRetry={paneState.retry}
        />
      </div>
    </div>
  );
}
