import { useEffect, useMemo, useState } from 'react';
import type { UpcomingTrips } from '../../../lib/api/expediteApi';
import type { EntryOption, IssueCategory } from '../../../lib/api/knowledgeApi';
import type { ReferralDetail } from '../../../lib/api/referralsApi';
import type { DriverOption, GarageOption, LookupOption } from '../../../lib/api/vrmsConfigApi';
import { attachLastOnTruck, buildNewTicketFixtures, searchFixtureGuides } from './fixtures';
import type {
  GuideMatchItem,
  NewTicketAssignee,
  NewTicketOptions,
  NewTicketTruck,
  NewTicketTruckTrip,
  NewTicketVehicleSummary,
} from './types';

// One data hook behind the new ticket form (spec 0048, build plan task 2).
// Runs on typed fixtures matching the spec's API table; task 9 swaps the reads here for real API calls.

export interface UseNewTicketDataParams {
  now: Date;
  garageId: string;
  /** Selected truck id, or highlighted truck id on step 1 for live panel preview. */
  previewVehicleId: string | null;
  /** Selected truck id for step 2/3 context and assignees lastOnTruck. */
  selectedVehicleId: string | null;
  /** Unique category ids across the ticket's issues (drives /repairs/new/assignees). */
  categoryIds: string[];
  openIssueQuery: string;
  openIssueCategoryId: string;
  driverQuery: string;
  referralId: string | null;
}

export interface NewTicketData {
  options: NewTicketOptions;
  garages: GarageOption[];
  trucks: NewTicketTruck[];
  /** Trips arrive independently of trucks (AC-2); never blocks the truck list. */
  tripsByVehicleId: Record<string, NewTicketTruckTrip>;
  tripsLoading: boolean;
  previewSummary: NewTicketVehicleSummary | null;
  selectedSummary: NewTicketVehicleSummary | null;
  selectedSchedule: UpcomingTrips | null;
  assignees: NewTicketAssignee[];
  /** Every mechanic's name, listed or not, for the dropped tick note. */
  mechanicNames: ReadonlyMap<string, string>;
  categories: IssueCategory[];
  entries: EntryOption[];
  corporations: LookupOption[];
  drivers: DriverOption[];
  guideMatches: GuideMatchItem[];
  referral: ReferralDetail | null;
}

export function useNewTicketData({
  now,
  garageId,
  previewVehicleId,
  selectedVehicleId,
  categoryIds,
  openIssueQuery,
  openIssueCategoryId,
  driverQuery,
  referralId,
}: UseNewTicketDataParams): NewTicketData {
  const bundle = useMemo(() => buildNewTicketFixtures(now), [now]);

  // Simulate async BMS trip arrival after the truck list renders (AC-2: list never waits on BMS).
  const [tripsReady, setTripsReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setTripsReady(true), 40);
    return () => window.clearTimeout(timer);
  }, []);

  const tripsByVehicleId = useMemo<Record<string, NewTicketTruckTrip>>(() => {
    if (!tripsReady) return {};
    if (!garageId) return bundle.tripsByVehicleId;
    // Include trips for every truck so cross-garage search still displays trips cleanly
    return bundle.tripsByVehicleId;
  }, [bundle.tripsByVehicleId, garageId, tripsReady]);

  const previewSummary = previewVehicleId ? (bundle.summariesByVehicleId[previewVehicleId] ?? null) : null;
  const selectedSummary = selectedVehicleId ? (bundle.summariesByVehicleId[selectedVehicleId] ?? null) : null;
  const selectedSchedule = selectedVehicleId ? (bundle.schedulesByVehicleId[selectedVehicleId] ?? null) : null;

  const assignees = useMemo(() => {
    if (!bundle.options.canAssign || !garageId) return [];
    const list = bundle.assigneesByGarageId[garageId] ?? [];
    return attachLastOnTruck(list, selectedSummary);
  }, [bundle.assigneesByGarageId, bundle.options.canAssign, garageId, selectedSummary]);

  const mechanicNames = useMemo(
    () => new Map(Object.values(bundle.assigneesByGarageId).flat().map((m) => [m.id, m.name])),
    [bundle.assigneesByGarageId],
  );

  const drivers = useMemo(() => {
    const q = driverQuery.trim().toLowerCase();
    if (!q) return bundle.drivers;
    return bundle.drivers.filter(
      (d) => d.name.toLowerCase().includes(q) || (d.licenseNumber?.toLowerCase().includes(q) ?? false),
    );
  }, [bundle.drivers, driverQuery]);

  const guideMatches = useMemo(
    () => searchFixtureGuides(bundle.entries, openIssueQuery, openIssueCategoryId),
    [bundle.entries, openIssueCategoryId, openIssueQuery],
  );

  // categoryIds is consumed by the real /repairs/new/assignees query in task 9; keep referenced cleanly.
  void categoryIds;

  const referral = referralId ? (bundle.referrals[referralId] ?? null) : null;

  return {
    options: bundle.options,
    garages: bundle.garages,
    trucks: bundle.trucks,
    tripsByVehicleId,
    tripsLoading: !tripsReady,
    previewSummary,
    selectedSummary,
    selectedSchedule,
    assignees,
    mechanicNames,
    categories: bundle.categories,
    entries: bundle.entries,
    corporations: bundle.corporations,
    drivers,
    guideMatches,
    referral,
  };
}
