import { useEffect, useMemo, useState } from 'react';
import type { UpcomingTrips } from '../../../lib/api/expediteApi';
import { getCategories, getEntryOptions, searchEntries, type EntryOption, type IssueCategory } from '../../../lib/api/knowledgeApi';
import {
  getLastDriver,
  getNewTicketAssignees,
  getNewTicketSummary,
  getNewTicketTrips,
} from '../../../lib/api/newTicketApi';
import { getLookup, type DriverOption, type LookupOption } from '../../../lib/api/vrmsConfigApi';
import { useModuleOn } from '../../../lib/permissions/usePermissions';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { useDriverSearch } from '../hooks/useDriverSearch';
import { useVehicleSchedule } from '../hooks/useVehicleSchedule';
import type { GuideMatchItem, LastDriverAnswer, NewTicketAssignee, NewTicketTruckTrip, NewTicketVehicleSummary } from './types';

// The reads behind the new ticket form (spec 0048). Each loads and fails on its own, so one missing
// answer never blocks the rest of the form.

const GUIDES_SHOWN = 4;
const GUIDE_DELAY_MS = 300;
/** Shorter descriptions say too little to search on, unless a system narrows them. */
const GUIDE_MIN_CHARS = 12;

export interface ReadState {
  failed: boolean;
  retry: () => void;
}

export interface UseNewTicketDataParams {
  garageId: string;
  /** The highlighted truck on step 1, previewed in the panel. */
  previewVehicleId: string | null;
  selectedVehicleId: string | null;
  /** The VMMS referral the ticket opens from, so the driver is looked up as of its inspection. */
  referralId?: string;
  /** Unique category ids across the ticket's issues. */
  categoryIds: string[];
  openIssueId: string;
  openIssueQuery: string;
  openIssueCategoryId: string;
  driverQuery: string;
  canAssign: boolean;
  /** Text typed in the mechanic search; with it, mechanics from other garages can be found. */
  mechanicSearch: string;
  /** Garages of the truck rows on screen that this person may read trips for. */
  tripGarageIds: string[];
  /** Every truck with its home garage, to mark a failed garage's trips unavailable. */
  truckGarages: ReadonlyMap<string, string>;
}

export interface NewTicketData {
  tripsByVehicleId: Record<string, NewTicketTruckTrip>;
  tripsLoading: boolean;
  previewSummary: NewTicketVehicleSummary | null;
  selectedSummary: NewTicketVehicleSummary | null;
  /** The panel's truck: the highlighted one, else the picked one. */
  summaryRead: ReadState;
  selectedSchedule: UpcomingTrips | null;
  /** Spec 0052, AC-42: the picked truck's driver candidates; `answer` is null while loading or when the read failed. */
  lastDriver: {
    vehicleId: string;
    answer: LastDriverAnswer | null;
    state: "loading" | "ready" | "error";
  } | null;
  assignees: NewTicketAssignee[];
  /** True once the list on screen answers the current garage, truck and systems. */
  assigneesReady: boolean;
  assigneesRead: ReadState & { loading: boolean };
  /** Mechanics from other garages found by a search, kept while the garage stays the same. */
  extraAssignees: NewTicketAssignee[];
  /** The extras the current search found. */
  searchHitIds: ReadonlySet<string>;
  /** Every mechanic's name seen, listed or not, for the dropped tick note. */
  mechanicNames: ReadonlyMap<string, string>;
  categories: IssueCategory[];
  categoriesRead: ReadState;
  entries: EntryOption[];
  entriesRead: ReadState;
  corporations: LookupOption[];
  corporationsRead: ReadState;
  drivers: DriverOption[];
  driversRead: ReadState;
  guideMatches: GuideMatchItem[];
  guideRead: ReadState;
}

const fetchSummary = (id: string) => getNewTicketSummary(id);
const fetchLastDriver = (key: string) => {
  const [vehicleId, referralId] = key.split("|");
  return getLastDriver(vehicleId, referralId || undefined);
};
const fetchCategories = () => getCategories();
const fetchCorporations = () => getLookup('corporation');
const fetchEntries = (key: string): Promise<EntryOption[]> => (key === 'off' ? Promise.resolve([]) : getEntryOptions());
const fetchAssignees = (key: string) => {
  const [garageId, vehicleId, categories] = key.split('|');
  return getNewTicketAssignees(garageId, vehicleId, categories ? categories.split(',') : []);
};
const fetchAssigneeSearch = (key: string) => {
  const [garageId, vehicleId, categories, search] = JSON.parse(key) as [string, string, string, string];
  return getNewTicketAssignees(garageId, vehicleId, categories ? categories.split(',') : [], search);
};
const sameGarage = (previous: string, next: string) => previous.split('|')[0] === next.split('|')[0];
const fetchGuides = async (key: string): Promise<GuideMatchItem[]> => {
  const { q, system } = JSON.parse(key) as { q: string; system: string };
  const found = await searchEntries({ q: q || undefined, system: system || undefined, sort: 'best', limit: GUIDES_SHOWN });
  return found.data.map((entry) => ({
    id: entry.id,
    name: entry.name,
    categoryId: entry.category.id,
    categoryName: entry.category.name,
    hours: entry.typicalHours ?? entry.estimatedHours,
    uses: entry.uses,
  }));
};

function useDebounced(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

type GarageTrips = NewTicketTruckTrip[] | 'failed';

/** Trips per garage (AC-2): each garage is asked once, so the truck list never waits on BMS. */
function useGarageTrips(garageIds: string[], truckGarages: ReadonlyMap<string, string>) {
  const [byGarage, setByGarage] = useState<Record<string, GarageTrips>>({});
  const [asked] = useState(() => new Set<string>());
  const key = garageIds.join(',');

  useEffect(() => {
    for (const garageId of key ? key.split(',') : []) {
      if (asked.has(garageId)) continue;
      asked.add(garageId);
      getNewTicketTrips(garageId).then(
        (trips) => setByGarage((prev) => ({ ...prev, [garageId]: trips })),
        () => setByGarage((prev) => ({ ...prev, [garageId]: 'failed' })),
      );
    }
  }, [asked, key]);

  const tripsByVehicleId = useMemo(() => {
    const map: Record<string, NewTicketTruckTrip> = {};
    for (const [garageId, trips] of Object.entries(byGarage)) {
      if (trips !== 'failed') {
        for (const trip of trips) map[trip.vehicleId] = trip;
        continue;
      }
      for (const [vehicleId, home] of truckGarages) {
        if (home === garageId) map[vehicleId] = { vehicleId, available: false, next: null, countThisWeek: 0 };
      }
    }
    return map;
  }, [byGarage, truckGarages]);

  return { tripsByVehicleId, tripsLoading: garageIds.some((id) => !byGarage[id]) };
}

export function useNewTicketData({
  garageId,
  previewVehicleId,
  selectedVehicleId,
  referralId,
  categoryIds,
  openIssueId,
  openIssueQuery,
  openIssueCategoryId,
  driverQuery,
  canAssign,
  mechanicSearch,
  tripGarageIds,
  truckGarages,
}: UseNewTicketDataParams): NewTicketData {
  const knowledgeOn = useModuleOn('knowledge');
  const trips = useGarageTrips(tripGarageIds, truckGarages);

  // One read when the highlight is the picked truck
  const preview = useLoad(
    previewVehicleId && previewVehicleId !== selectedVehicleId ? previewVehicleId : null,
    fetchSummary,
    'The truck’s details didn’t load.',
  );
  const selected = useLoad(selectedVehicleId, fetchSummary, 'The truck’s details didn’t load.');
  const shown = previewVehicleId && previewVehicleId !== selectedVehicleId ? preview : selected;
  const schedule = useVehicleSchedule(selectedVehicleId ?? '');
  const lastDriverLoad = useLoad(
    selectedVehicleId ? `${selectedVehicleId}|${referralId ?? ''}` : null,
    fetchLastDriver,
    'The last driver didn’t load.',
  );

  const assigneeKey =
    canAssign && garageId ? `${garageId}|${selectedVehicleId ?? ''}|${[...categoryIds].sort().join(',')}` : null;
  const assigneesLoad = useLoad(assigneeKey, fetchAssignees, 'The mechanics didn’t load.', { keepPrevious: sameGarage });
  const assignees = useMemo(() => assigneesLoad.data ?? [], [assigneesLoad.data]);

  // A search also finds mechanics from other garages. Those found stay known, so a ticked one
  // keeps its row after the search text changes; a new garage starts over.
  const searchText = useDebounced(mechanicSearch.trim().slice(0, 100), 300);
  const searchKey =
    canAssign && garageId && searchText
      ? JSON.stringify([garageId, selectedVehicleId ?? '', [...categoryIds].sort().join(','), searchText])
      : null;
  const searchLoad = useLoad(searchKey, fetchAssigneeSearch, 'The mechanics didn’t load.');
  const ownIds = useMemo(() => new Set(assignees.map((m) => m.id)), [assignees]);
  const searchHits = useMemo(
    () => (searchKey ? (searchLoad.data ?? []).filter((m) => !ownIds.has(m.id)) : []),
    [ownIds, searchKey, searchLoad.data],
  );
  const [known, setKnown] = useState<{ garageId: string; byId: ReadonlyMap<string, NewTicketAssignee> }>({
    garageId,
    byId: new Map(),
  });
  if (known.garageId !== garageId) {
    setKnown({ garageId, byId: new Map() });
  } else if (searchHits.some((m) => known.byId.get(m.id) !== m)) {
    setKnown({ garageId, byId: new Map([...known.byId, ...searchHits.map((m) => [m.id, m] as const)]) });
  }
  const extraAssignees = useMemo(
    () => [...known.byId.values()].filter((m) => !ownIds.has(m.id)),
    [known.byId, ownIds],
  );
  const searchHitIds = useMemo(() => new Set(searchHits.map((m) => m.id)), [searchHits]);

  const [names, setNames] = useState<ReadonlyMap<string, string>>(new Map());
  const everyone = [...assignees, ...extraAssignees];
  if (everyone.some((m) => !names.has(m.id))) {
    setNames(new Map([...names, ...everyone.map((m) => [m.id, m.name] as const)]));
  }

  const categories = useLoad('all', fetchCategories, 'The systems didn’t load.');
  const entries = useLoad(knowledgeOn ? 'on' : 'off', fetchEntries, 'The guides didn’t load.');
  const corporations = useLoad('all', fetchCorporations, 'The corporations didn’t load.');

  const { drivers, failed: driversFailed, retry: retryDrivers, setQuery } = useDriverSearch();
  useEffect(() => setQuery(driverQuery), [driverQuery, setQuery]);

  // The search waits for a pause in typing, and an answer counts only for the issue it was asked for
  const text = openIssueQuery.trim().slice(0, 100);
  const asked = JSON.stringify([openIssueId, text.length >= GUIDE_MIN_CHARS ? text : '', openIssueCategoryId]);
  const [issueId, q, system] = JSON.parse(useDebounced(asked, GUIDE_DELAY_MS)) as [string, string, string];
  const guideKey = knowledgeOn && issueId === openIssueId && (q || system) ? JSON.stringify({ q, system }) : null;
  const guides = useLoad(guideKey, fetchGuides, 'The guides didn’t load.');

  return {
    ...trips,
    previewSummary: previewVehicleId === selectedVehicleId ? selected.data : preview.data,
    selectedSummary: selected.data,
    summaryRead: { failed: shown.state === 'error', retry: shown.retry },
    selectedSchedule: schedule.trips,
    lastDriver: selectedVehicleId
      ? {
          vehicleId: selectedVehicleId,
          answer: lastDriverLoad.data,
          state: lastDriverLoad.state,
        }
      : null,
    assignees,
    assigneesReady: assigneeKey !== null && assigneesLoad.state === 'ready',
    assigneesRead: {
      loading: assigneeKey !== null && assigneesLoad.state === 'loading' && assignees.length === 0,
      failed: assigneesLoad.state === 'error',
      retry: assigneesLoad.retry,
    },
    extraAssignees,
    searchHitIds,
    mechanicNames: names,
    categories: categories.data ?? [],
    categoriesRead: { failed: categories.state === 'error', retry: categories.retry },
    entries: entries.data ?? [],
    entriesRead: { failed: entries.state === 'error', retry: entries.retry },
    corporations: corporations.data ?? [],
    corporationsRead: { failed: corporations.state === 'error', retry: corporations.retry },
    drivers,
    driversRead: { failed: driversFailed, retry: retryDrivers },
    guideMatches: guides.data ?? [],
    guideRead: { failed: guides.state === 'error', retry: guides.retry },
  };
}
