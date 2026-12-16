import type {
  AiOutcomes,
  AnalyticsChoices,
  AnalyticsGarageRow,
  AnalyticsGuideRow,
  AnalyticsIssueTypeRow,
  AnalyticsModelRow,
  AnalyticsNumberDetail,
  AnalyticsNumbersResponse,
  AnalyticsNumberSummary,
  AnalyticsPartRow,
  AnalyticsQueryParams,
  AnalyticsSeriesParts,
  AnalyticsSeriesPoint,
  AnalyticsTruckRow,
  KeepOnHandRow,
  NumberKey,
} from '@/lib/api/analyticsApi';
import { NUMBER_KEYS } from '@/lib/api/analyticsApi';
import { buildBuckets, chooseBucket, isTotalNumber } from './numbers';
import {
  addIsoDays,
  dayToIso,
  diffIsoDays,
  isInvalidCustomPeriod,
  manilaDay,
  normDay,
  resolveAnalyticsPeriod,
} from './query';

export const FIXTURE_MIN_REPAIRS = 5;
export const FIXTURE_REPEAT_DAYS = 30;

export interface FixtureAccessOptions {
  canViewCosts?: boolean;
  canViewOutsourceCosts?: boolean;
  aiOn?: boolean;
}

const GARAGES = [
  { id: 'garage-sta-rosa', name: 'Sta. Rosa' },
  { id: 'garage-marikina', name: 'Marikina' },
  { id: 'garage-pulilan', name: 'Pulilan' },
  { id: 'garage-calamba', name: 'Calamba' },
] as const;

const ISSUE_TYPES = [
  { id: 'cat-transmission', name: 'Transmission' },
  { id: 'cat-engine', name: 'Engine' },
  { id: 'cat-brakes', name: 'Brakes' },
  { id: 'cat-suspension', name: 'Suspension' },
  { id: 'cat-cooling', name: 'Cooling' },
  { id: 'cat-electrical', name: 'Electrical' },
  { id: 'cat-body', name: 'Body and cab' },
] as const;

const TRUCKS = [
  { id: 'veh-01', plate: 'DAK 2917', model: 'Isuzu Elf NLR', homeGarage: 0 },
  { id: 'veh-02', plate: 'NBQ 1175', model: 'Hino 300 Dutro', homeGarage: 0 },
  { id: 'veh-03', plate: 'NQZ 8045', model: 'Isuzu Forward FRR', homeGarage: 0 },
  { id: 'veh-04', plate: 'NDG 5821', model: 'Isuzu Elf NKR', homeGarage: 1 },
  { id: 'veh-05', plate: 'DJN 4961', model: 'Isuzu Elf NLR', homeGarage: 0 },
  { id: 'veh-06', plate: 'NKP 4027', model: 'Hino 500 FG', homeGarage: 2 },
  { id: 'veh-07', plate: 'DJU 7463', model: 'Isuzu Elf NLR', homeGarage: 1 },
  { id: 'veh-08', plate: 'NJA 9468', model: 'Isuzu Giga FVR', homeGarage: 2 },
  { id: 'veh-09', plate: 'CAK 9043', model: 'Isuzu Forward FRR', homeGarage: 1 },
  { id: 'veh-10', plate: 'NFH 8814', model: 'Mitsubishi Fuso Canter', homeGarage: 1 },
  { id: 'veh-11', plate: 'NHW 4417', model: 'Isuzu Elf NKR', homeGarage: 2 },
  { id: 'veh-12', plate: 'NMS 3384', model: 'Hino 300 Dutro', homeGarage: 1 },
  { id: 'veh-13', plate: 'DFL 7790', model: 'Isuzu Elf NLR', homeGarage: 0 },
  { id: 'veh-14', plate: 'NCU 9126', model: 'Isuzu Elf NLR', homeGarage: 2 },
  { id: 'veh-15', plate: 'DEP 3128', model: 'Mitsubishi L300 FB', homeGarage: 0 },
  { id: 'veh-16', plate: 'NBV 8494', model: 'Isuzu Forward FRR', homeGarage: 3 },
] as const;

const GUIDES = [
  { id: 'kb-clutch-slave', name: 'Clutch slave cylinder bleed and seal swap', catIdx: 0 },
  { id: 'kb-air-brake-booster', name: 'Air brake booster leak check', catIdx: 2 },
  { id: 'kb-injector-harness', name: 'Common-rail injector harness re-pin', catIdx: 1 },
  { id: 'kb-thermostat-flush', name: 'Thermostat housing and coolant flush', catIdx: 4 },
  { id: 'kb-leaf-spring-bush', name: 'Rear leaf spring bushing replacement', catIdx: 3 },
  { id: 'kb-alternator-24v', name: '24V alternator regulator bench test', catIdx: 5 },
] as const;

// Spec 0051: the parts each issue type's repairs take; the last one is typed, not on the Parts list
const PARTS: readonly (readonly { name: string; listed: boolean }[])[] = [
  [{ name: 'Clutch disc', listed: true }, { name: 'Clutch pressure plate', listed: true }],
  [{ name: 'Injector seal washer', listed: true }, { name: 'Fuel filter', listed: true }],
  [{ name: 'Front brake pad set', listed: true }, { name: 'Brake pads front (set)', listed: false }],
  [{ name: 'Leaf spring bushing', listed: true }],
  [{ name: 'Radiator hose', listed: true }],
  [{ name: 'Alternator drive belt', listed: true }],
  [{ name: 'Door latch', listed: false }],
];

interface FactPart {
  name: string;
  listed: boolean;
  units: number;
}

interface FactIssue {
  categoryId: string | null;
  isRepeat: boolean;
  fixedFirstTime: boolean;
}

interface FactTicket {
  id: string;
  closedDate: string;
  garageId: string;
  vehicleId: string;
  days: number;
  dueResult: 'ON_TIME' | 'LATE' | 'NO_DUE';
  partsCost: number;
  labourCost: number;
  outsideCost: number;
  totalCost: number;
  closedOutsideShop: boolean;
  /** Empty when the parts were saved as one lump sum. */
  parts: FactPart[];
  issues: FactIssue[];
}

interface FactSuggestion {
  shownDate: string;
  garageId: string;
  categoryId: string | null;
  entryId: string;
  accepted: boolean;
  cameBackAfterUse: boolean;
}

interface FactDataset {
  anchorIso: string;
  tickets: FactTicket[];
  suggestions: FactSuggestion[];
}

let cachedDataset: FactDataset | null = null;

function buildDataset(now: Date): FactDataset {
  const today = manilaDay(now);
  const anchorIso = dayToIso(today);
  if (cachedDataset?.anchorIso === anchorIso) return cachedDataset;

  const tickets: FactTicket[] = [];
  const suggestions: FactSuggestion[] = [];
  let seq = 1;

  // Month offsets -24..0 relative to today's calendar month.
  // Offset -4 (August when viewing in December) intentionally has 3 repairs (< minRepairs = 5)
  // so every rate/average trend line has a below-minimum gap point, while totals still show 3.
  for (let mOff = -24; mOff <= 0; mOff++) {
    const monthStart = normDay(today.y, today.m + mOff, 1);
    const daysInMonth = normDay(today.y, today.m + mOff + 1, 0).d;
    const maxDay = mOff === 0 ? today.d : daysInMonth;
    if (maxDay <= 0) continue;

    const isSparseMonth = mOff === -4;
    const isCurrentHalf = mOff >= -6;
    const count =
      mOff === 0
        ? Math.min(12, Math.max(4, Math.floor(maxDay * 1.4)))
        : isSparseMonth
          ? 3
          : isCurrentHalf
            ? 38 + ((mOff + 6) * 2)
            : 34 + ((mOff + 24) % 5);

    for (let i = 0; i < count; i++) {
      const dayNum = Math.min(maxDay, 1 + Math.floor(((i + 0.5) * maxDay) / count));
      const closedDate = dayToIso(normDay(monthStart.y, monthStart.m, dayNum));

      // Calamba (index 3) gets exactly 3 closed repairs across the last 6 months (mOff -6..-1)
      // and 2 in the 6 months before that, keeping it below minRepairs (5).
      let garageIdx: number;
      if (!isSparseMonth && i === count - 1 && (mOff === -6 || mOff === -3 || mOff === -1 || mOff === -10 || mOff === -8)) {
        garageIdx = 3;
      } else if (i % 10 < 4) {
        garageIdx = 0; // Sta. Rosa
      } else if (i % 10 < 8) {
        garageIdx = 1; // Marikina
      } else {
        garageIdx = 2; // Pulilan
      }
      const garageId = GARAGES[garageIdx].id;

      // Body and cab (index 6) gets 3 tickets in the last 6 months so it sits below minRepairs (5).
      let primaryCatIdx: number;
      if (!isSparseMonth && i === count - 2 && (mOff === -5 || mOff === -2 || mOff === -1 || mOff === -9 || mOff === -7)) {
        primaryCatIdx = 6;
      } else {
        const weights = [0, 1, 2, 1, 3, 2, 4, 5, 2, 1, 3, 5];
        primaryCatIdx = weights[(i + Math.abs(mOff)) % weights.length];
      }
      const primaryCatId = ISSUE_TYPES[primaryCatIdx].id;

      const truckPool =
        garageIdx === 3
          ? [15]
          : garageIdx === 0
            ? [0, 1, 2, 4, 12, 14]
            : garageIdx === 1
              ? [3, 6, 8, 9, 11]
              : [5, 7, 10, 13];
      const truckIdx = truckPool[(i + seq) % truckPool.length];
      const vehicleId = TRUCKS[truckIdx].id;

      // Sta. Rosa and Transmission take longer, have more late tickets and more comebacks.
      const baseDays =
        (garageIdx === 0 ? 2.5 : garageIdx === 1 ? 1.8 : garageIdx === 2 ? 1.3 : 2.1) +
        (primaryCatIdx === 0 ? 1.4 : primaryCatIdx === 1 ? 0.6 : primaryCatIdx === 2 ? 0.1 : -0.2) +
        (isCurrentHalf ? -0.3 : 0.2) +
        ((i % 5) - 2) * 0.2;
      const days = Math.max(0.4, Math.round(baseDays * 10) / 10);

      const hasDue = i % 11 !== 0;
      const lateChance =
        (garageIdx === 0 ? 28 : garageIdx === 1 ? 19 : 13) +
        (primaryCatIdx === 0 ? 12 : primaryCatIdx === 1 ? 5 : 0) +
        (isCurrentHalf ? -4 : 4);
      const isLate = ((i * 17 + seq * 7) % 100) < lateChance;
      const dueResult: FactTicket['dueResult'] = !hasDue ? 'NO_DUE' : isLate ? 'LATE' : 'ON_TIME';

      const closedOutsideShop = primaryCatIdx === 0 ? i % 4 === 0 : i % 9 === 0;
      const partsCost =
        (primaryCatIdx === 0 ? 16400 : primaryCatIdx === 1 ? 11800 : primaryCatIdx === 2 ? 6200 : 4800) +
        (i % 6) * 850;
      const labourCost = Math.round(days * 1950) + (garageIdx === 0 ? 900 : 450);
      const outsideCost = closedOutsideShop ? 18500 + (i % 4) * 3200 : 0;
      const totalCost = partsCost + labourCost + outsideCost;

      const comebackThreshold =
        (garageIdx === 0 ? 11 : garageIdx === 1 ? 7 : 4) +
        (primaryCatIdx === 0 ? 6 : primaryCatIdx === 1 ? 2 : 0) +
        (isCurrentHalf ? -1 : 2);
      const primaryRepeat = ((i * 23 + Math.abs(mOff) * 11) % 100) < comebackThreshold;
      const primaryMissed =
        primaryRepeat ||
        ((i * 19 + seq * 5) % 100) < (garageIdx === 0 ? 16 : garageIdx === 1 ? 11 : 7) + (primaryCatIdx === 0 ? 8 : 0);

      const issues: FactIssue[] = [
        {
          categoryId: primaryCatId,
          isRepeat: primaryRepeat,
          fixedFirstTime: !primaryMissed,
        },
      ];

      // Multi-type tickets (~16%) so By issue type sums above total, matching spec 0043.
      if (!isSparseMonth && primaryCatIdx !== 6 && i % 6 === 2) {
        const secondCatIdx = (primaryCatIdx + 2) % 6;
        const secondMissed = (i + seq) % 7 === 0;
        issues.push({
          categoryId: ISSUE_TYPES[secondCatIdx].id,
          isRepeat: false,
          fixedFirstTime: !secondMissed,
        });
      }

      tickets.push({
        id: `rep-${seq}`,
        closedDate,
        garageId,
        vehicleId,
        days,
        dueResult,
        partsCost,
        labourCost,
        outsideCost,
        totalCost,
        closedOutsideShop,
        parts:
          i % 9 === 4
            ? []
            : PARTS[primaryCatIdx]
                .filter((_, p) => p === 0 || i % 4 === 1)
                .map((part) => ({ ...part, units: 1 + ((i + seq) % 3 === 0 ? 1 : 0) })),
        issues,
      });

      // AI suggestions: sparse month gets 3 suggestions (< 5); Calamba and Body & cab get 3 in 6m.
      const emitSuggestion =
        isSparseMonth ||
        garageIdx === 3 ||
        primaryCatIdx === 6 ||
        i % 2 === 0;
      if (emitSuggestion) {
        const guide =
          GUIDES.find((g) => g.catIdx === primaryCatIdx) ?? GUIDES[seq % GUIDES.length];
        const acceptTarget =
          (garageIdx === 0 ? 58 : garageIdx === 1 ? 71 : 79) -
          (primaryCatIdx === 0 ? 10 : 0) +
          (isCurrentHalf ? 5 : -3);
        const accepted = ((i * 29 + seq * 3) % 100) < acceptTarget;
        suggestions.push({
          shownDate: closedDate,
          garageId,
          categoryId: primaryCatId,
          entryId: guide.id,
          accepted,
          cameBackAfterUse: accepted && ((i + seq) % 14 === 0),
        });
      }

      seq += 1;
    }
  }

  cachedDataset = { anchorIso, tickets, suggestions };
  return cachedDataset;
}

function filterTickets(
  tickets: readonly FactTicket[],
  from: string,
  to: string,
  garageId?: string,
  categoryId?: string | null,
): FactTicket[] {
  return tickets.filter((t) => {
    if (t.closedDate < from || t.closedDate >= to) return false;
    if (garageId && t.garageId !== garageId) return false;
    if (categoryId !== undefined) {
      if (!t.issues.some((iss) => iss.categoryId === categoryId)) return false;
    }
    return true;
  });
}

function filterSuggestions(
  suggestions: readonly FactSuggestion[],
  from: string,
  to: string,
  garageId?: string,
  categoryId?: string | null,
): FactSuggestion[] {
  return suggestions.filter((s) => {
    if (s.shownDate < from || s.shownDate >= to) return false;
    if (garageId && s.garageId !== garageId) return false;
    if (categoryId !== undefined && s.categoryId !== categoryId) return false;
    return true;
  });
}

const unitsOf = (tickets: readonly FactTicket[]) =>
  tickets.reduce((sum, t) => sum + t.parts.reduce((n, p) => n + p.units, 0), 0);

const modelOf = (vehicleId: string) => TRUCKS.find((t) => t.id === vehicleId)?.model ?? '';

/** Spec 0051, AC-24: units per truck model, top 7. */
function buildPartModels(tickets: readonly FactTicket[]): AnalyticsModelRow[] {
  const byModel = new Map<string, FactTicket[]>();
  for (const ticket of tickets) {
    if (ticket.parts.length === 0) continue;
    const label = modelOf(ticket.vehicleId);
    byModel.set(label, [...(byModel.get(label) ?? []), ticket]);
  }
  return [...byModel]
    .map(([label, rows]) => ({
      key: label.toLowerCase(),
      label,
      trucks: new Set(rows.map((t) => t.vehicleId)).size,
      value: unitsOf(rows),
      sample: rows.length,
      count: 0,
    }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
    .slice(0, 7);
}

/** Spec 0051, AC-25: needed again when the truck got the part on a repair within the window after. */
function buildTopParts(tickets: readonly FactTicket[], all: readonly FactTicket[]): AnalyticsPartRow[] {
  return partGroups(tickets)
    .map(({ name, listed, units, repairs }) => {
      const neededAgain = repairs.filter((t) =>
        all.some(
          (later) =>
            later.vehicleId === t.vehicleId &&
            later.closedDate > t.closedDate &&
            diffIsoDays(t.closedDate, later.closedDate) <= FIXTURE_REPEAT_DAYS &&
            later.parts.some((p) => p.name === name),
        ),
      ).length;
      return {
        key: partKey(name, listed),
        name,
        listed,
        units,
        repairs: repairs.length,
        neededAgain,
        neededAgainShare: repairs.length >= FIXTURE_MIN_REPAIRS ? (neededAgain / repairs.length) * 100 : null,
      };
    })
    .sort((a, b) => b.units - a.units || b.repairs - a.repairs || a.name.localeCompare(b.name))
    .slice(0, 10);
}

/** Spec 0051, AC-27: over the last 90 days; the first part on the list also waited on a hold. */
function buildKeepOnHand(tickets: readonly FactTicket[]): KeepOnHandRow[] {
  return partGroups(tickets)
    .filter((g) => g.repairs.length >= 2)
    .map(({ name, listed, units, repairs }) => ({
      key: partKey(name, listed),
      name,
      listed,
      units,
      repairs: repairs.length,
      perMonth: Math.ceil((units * 30) / 90),
      models: [...new Set(repairs.map((t) => modelOf(t.vehicleId)))],
      holds: name === 'Clutch disc' ? 2 : 0,
      heldDays: name === 'Clutch disc' ? 8 : 0,
    }))
    .sort((a, b) => b.perMonth - a.perMonth || b.heldDays - a.heldDays || a.name.localeCompare(b.name))
    .slice(0, 10);
}

const partKey = (name: string, listed: boolean) => `${listed ? 'p' : 't'}:${name.toLowerCase()}`;

function partGroups(tickets: readonly FactTicket[]) {
  const groups = new Map<string, { name: string; listed: boolean; units: number; repairs: FactTicket[] }>();
  for (const ticket of tickets) {
    for (const part of ticket.parts) {
      const group = groups.get(part.name) ?? { name: part.name, listed: part.listed, units: 0, repairs: [] };
      group.units += part.units;
      group.repairs.push(ticket);
      groups.set(part.name, group);
    }
  }
  return [...groups.values()];
}

function computeMetricValue(
  key: NumberKey,
  tickets: readonly FactTicket[],
  suggestions: readonly FactSuggestion[],
  minRepairs: number,
  categoryFilter?: string | null,
): { value: number | null; sample: number } {
  switch (key) {
    case 'closed':
      return { value: tickets.length, sample: tickets.length };
    case 'spend': {
      const sum = tickets.reduce((acc, t) => acc + t.totalCost, 0);
      return { value: sum, sample: tickets.length };
    }
    case 'days': {
      const sample = tickets.length;
      if (sample < minRepairs) return { value: null, sample };
      const sum = tickets.reduce((acc, t) => acc + t.days, 0);
      return { value: sum / sample, sample };
    }
    case 'ontime': {
      const withDue = tickets.filter((t) => t.dueResult !== 'NO_DUE');
      const sample = withDue.length;
      if (sample < minRepairs) return { value: null, sample };
      const onTime = withDue.filter((t) => t.dueResult === 'ON_TIME').length;
      return { value: (onTime / sample) * 100, sample };
    }
    case 'repeat': {
      const sample = tickets.length;
      if (sample < minRepairs) return { value: null, sample };
      const repeats = tickets.filter((t) =>
        t.issues.some(
          (iss) => iss.isRepeat && (categoryFilter === undefined || iss.categoryId === categoryFilter),
        ),
      ).length;
      return { value: (repeats / sample) * 100, sample };
    }
    case 'first': {
      const matchingIssues = tickets.flatMap((t) =>
        t.issues.filter((iss) => categoryFilter === undefined || iss.categoryId === categoryFilter),
      );
      const sample = matchingIssues.length;
      if (sample < minRepairs) return { value: null, sample };
      const fixed = matchingIssues.filter((iss) => iss.fixedFirstTime).length;
      return { value: (fixed / sample) * 100, sample };
    }
    case 'replaced': {
      const withParts = tickets.filter((t) => t.parts.length > 0);
      return { value: unitsOf(withParts), sample: withParts.length };
    }
    case 'ai': {
      const sample = suggestions.length;
      if (sample < minRepairs) return { value: null, sample };
      const used = suggestions.filter((s) => s.accepted).length;
      return { value: (used / sample) * 100, sample };
    }
  }
}

function computeParts(
  key: NumberKey,
  tickets: readonly FactTicket[],
  canViewOutsourceCosts: boolean,
): AnalyticsSeriesParts | null {
  if (key === 'closed') {
    const outside = tickets.filter((t) => t.closedOutsideShop).length;
    return { inHouse: tickets.length - outside, outside };
  }
  if (key === 'spend') {
    if (!canViewOutsourceCosts) return null;
    let parts = 0;
    let labour = 0;
    let outside = 0;
    for (const t of tickets) {
      parts += t.partsCost;
      labour += t.labourCost;
      outside += t.outsideCost;
    }
    return { parts, labour, outside };
  }
  return null;
}

function worstFirstOrder(key: NumberKey): 'desc' | 'asc' {
  return key === 'closed' || key === 'days' || key === 'spend' || key === 'repeat' || key === 'replaced' ? 'desc' : 'asc';
}

function sortBreakdownRows<T extends { name: string; value: number | null; sample: number }>(
  key: NumberKey,
  rows: T[],
): T[] {
  const dir = worstFirstOrder(key) === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    if (a.value === null && b.value === null) return b.sample - a.sample || a.name.localeCompare(b.name);
    if (a.value === null) return 1;
    if (b.value === null) return -1;
    if (a.value !== b.value) return dir * (a.value - b.value);
    return b.sample - a.sample || a.name.localeCompare(b.name);
  });
}

function buildSeries(
  key: NumberKey,
  dataset: FactDataset,
  period: AnalyticsNumberDetail['period'],
  params: AnalyticsQueryParams,
  minRepairs: number,
  canViewOutsourceCosts: boolean,
): { bucket: AnalyticsNumberDetail['bucket']; series: AnalyticsSeriesPoint[] } {
  const bucket = chooseBucket(key, period.from, period.to);
  const currentBuckets = buildBuckets(period.from, period.to, bucket);
  const previousBuckets = buildBuckets(period.previousFrom, period.previousTo, bucket);
  const catFilter = params.categoryId ?? undefined;

  const series: AnalyticsSeriesPoint[] = currentBuckets.map((step, index) => {
    const curTickets = filterTickets(dataset.tickets, step.from, step.to, params.garageId, catFilter);
    const curSuggestions = filterSuggestions(dataset.suggestions, step.from, step.to, params.garageId, catFilter);
    const cur = computeMetricValue(key, curTickets, curSuggestions, minRepairs, catFilter);

    const prevStep = previousBuckets[index];
    let prev: { value: number | null; sample: number } = { value: null, sample: 0 };
    if (prevStep) {
      const prevTickets = filterTickets(dataset.tickets, prevStep.from, prevStep.to, params.garageId, catFilter);
      const prevSuggestions = filterSuggestions(
        dataset.suggestions,
        prevStep.from,
        prevStep.to,
        params.garageId,
        catFilter,
      );
      prev = computeMetricValue(key, prevTickets, prevSuggestions, minRepairs, catFilter);
    }

    return {
      from: step.from,
      to: step.to,
      value: cur.value,
      sample: cur.sample,
      previous: prevStep ? prev.value : null,
      previousSample: prevStep ? prev.sample : 0,
      parts: computeParts(key, curTickets, canViewOutsourceCosts),
    };
  });

  return { bucket, series };
}

function buildTruckRows(
  key: NumberKey,
  tickets: readonly FactTicket[],
  categoryFilter?: string,
): AnalyticsTruckRow[] {
  if (key === 'ai' || key === 'replaced') return [];
  const byVehicle = new Map<string, FactTicket[]>();
  for (const t of tickets) {
    const list = byVehicle.get(t.vehicleId);
    if (list) list.push(t);
    else byVehicle.set(t.vehicleId, [t]);
  }

  const rows: AnalyticsTruckRow[] = [];
  for (const [vehicleId, list] of byVehicle) {
    const truck = TRUCKS.find((item) => item.id === vehicleId);
    if (!truck) continue;
    const latest = [...list].sort((a, b) => b.closedDate.localeCompare(a.closedDate))[0];
    const garageName = GARAGES.find((g) => g.id === latest.garageId)?.name ?? GARAGES[truck.homeGarage].name;

    let value = 0;
    switch (key) {
      case 'closed':
        value = list.length;
        break;
      case 'days':
        value = Math.round(list.reduce((acc, t) => acc + t.days, 0) * 10) / 10;
        break;
      case 'ontime':
        value = list.filter((t) => t.dueResult === 'LATE').length;
        break;
      case 'spend':
        value = list.reduce((acc, t) => acc + t.totalCost, 0);
        break;
      case 'repeat':
        value = list.filter((t) =>
          t.issues.some(
            (iss) => iss.isRepeat && (categoryFilter === undefined || iss.categoryId === categoryFilter),
          ),
        ).length;
        break;
      case 'first':
        value = list.reduce(
          (acc, t) =>
            acc +
            t.issues.filter(
              (iss) => !iss.fixedFirstTime && (categoryFilter === undefined || iss.categoryId === categoryFilter),
            ).length,
          0,
        );
        break;
    }

    if (value > 0) {
      rows.push({
        vehicleId,
        plate: truck.plate,
        model: truck.model,
        garage: garageName,
        repairs: list.length,
        value,
      });
    }
  }

  return rows
    .sort((a, b) => b.value - a.value || b.repairs - a.repairs || a.plate.localeCompare(b.plate))
    .slice(0, 7);
}

function buildGuideRows(suggestions: readonly FactSuggestion[]): AnalyticsGuideRow[] {
  const counts = new Map<string, { shown: number; used: number }>();
  for (const s of suggestions) {
    const entry = counts.get(s.entryId) ?? { shown: 0, used: 0 };
    entry.shown += 1;
    if (s.accepted) entry.used += 1;
    counts.set(s.entryId, entry);
  }
  return GUIDES.map((g) => {
    const c = counts.get(g.id) ?? { shown: 0, used: 0 };
    return { entryId: g.id, name: g.name, shown: c.shown, used: c.used };
  })
    .filter((g) => g.shown > 0)
    .sort((a, b) => b.shown - a.shown || b.used - a.used || a.name.localeCompare(b.name))
    .slice(0, 7);
}

export function getFixtureChoices(): AnalyticsChoices {
  return {
    garages: GARAGES.map((g) => ({ id: g.id, name: g.name })),
    issueTypes: ISSUE_TYPES.map((c) => ({ id: c.id, name: c.name })),
    models: [],
  };
}

export function getFixtureNumbers(
  params: AnalyticsQueryParams = {},
  options: FixtureAccessOptions = {},
  now: Date = new Date(),
): AnalyticsNumbersResponse {
  if (isInvalidCustomPeriod(params, now)) {
    throw new Error('The date range is not valid.');
  }
  const canViewCosts = options.canViewCosts ?? true;
  const canViewOutsourceCosts = options.canViewOutsourceCosts ?? true;
  const aiOn = options.aiOn ?? true;

  const dataset = buildDataset(now);
  const period = resolveAnalyticsPeriod(params, now);
  const catFilter = params.categoryId ?? undefined;

  const curTickets = filterTickets(dataset.tickets, period.from, period.to, params.garageId, catFilter);
  const prevTickets = filterTickets(
    dataset.tickets,
    period.previousFrom,
    period.previousTo,
    params.garageId,
    catFilter,
  );
  const curSuggestions = filterSuggestions(dataset.suggestions, period.from, period.to, params.garageId, catFilter);
  const prevSuggestions = filterSuggestions(
    dataset.suggestions,
    period.previousFrom,
    period.previousTo,
    params.garageId,
    catFilter,
  );

  const keys = NUMBER_KEYS.filter((k) => {
    if (k === 'spend' && !canViewCosts) return false;
    if (k === 'ai' && !aiOn) return false;
    return true;
  });

  const numbers: AnalyticsNumberSummary[] = keys.map((key) => {
    const cur = computeMetricValue(key, curTickets, curSuggestions, FIXTURE_MIN_REPAIRS, catFilter);
    const prev = computeMetricValue(key, prevTickets, prevSuggestions, FIXTURE_MIN_REPAIRS, catFilter);
    const { series } = buildSeries(key, dataset, period, params, FIXTURE_MIN_REPAIRS, canViewOutsourceCosts);
    return {
      key,
      value: cur.value,
      sample: cur.sample,
      previous: prev.sample === 0 ? null : prev.value,
      previousSample: prev.sample,
      trend: series.map((point) => point.value),
    };
  });

  return {
    period,
    minRepairs: FIXTURE_MIN_REPAIRS,
    numbers,
  };
}

export function getFixtureNumberDetail(
  key: NumberKey,
  params: AnalyticsQueryParams = {},
  options: FixtureAccessOptions = {},
  now: Date = new Date(),
): AnalyticsNumberDetail {
  if (isInvalidCustomPeriod(params, now)) {
    throw new Error('The date range is not valid.');
  }
  const canViewCosts = options.canViewCosts ?? true;
  const canViewOutsourceCosts = options.canViewOutsourceCosts ?? true;
  const aiOn = options.aiOn ?? true;

  if (key === 'spend' && !canViewCosts) {
    throw new Error('You do not have permission to view repair costs.');
  }
  if (key === 'ai' && !aiOn) {
    throw new Error('The AI module is off.');
  }

  const dataset = buildDataset(now);
  const period = resolveAnalyticsPeriod(params, now);
  const catFilter = params.categoryId ?? undefined;

  const curTickets = filterTickets(dataset.tickets, period.from, period.to, params.garageId, catFilter);
  const prevTickets = filterTickets(
    dataset.tickets,
    period.previousFrom,
    period.previousTo,
    params.garageId,
    catFilter,
  );
  const curSuggestions = filterSuggestions(dataset.suggestions, period.from, period.to, params.garageId, catFilter);
  const prevSuggestions = filterSuggestions(
    dataset.suggestions,
    period.previousFrom,
    period.previousTo,
    params.garageId,
    catFilter,
  );

  const cur = computeMetricValue(key, curTickets, curSuggestions, FIXTURE_MIN_REPAIRS, catFilter);
  const prev = computeMetricValue(key, prevTickets, prevSuggestions, FIXTURE_MIN_REPAIRS, catFilter);
  const { bucket, series } = buildSeries(key, dataset, period, params, FIXTURE_MIN_REPAIRS, canViewOutsourceCosts);

  const garageRows: AnalyticsGarageRow[] = GARAGES.map((g) => {
    const gCurTickets = filterTickets(dataset.tickets, period.from, period.to, g.id, catFilter);
    const gPrevTickets = filterTickets(dataset.tickets, period.previousFrom, period.previousTo, g.id, catFilter);
    const gCurSugg = filterSuggestions(dataset.suggestions, period.from, period.to, g.id, catFilter);
    const gPrevSugg = filterSuggestions(dataset.suggestions, period.previousFrom, period.previousTo, g.id, catFilter);

    const gCur = computeMetricValue(key, gCurTickets, gCurSugg, FIXTURE_MIN_REPAIRS, catFilter);
    const gPrev = computeMetricValue(key, gPrevTickets, gPrevSugg, FIXTURE_MIN_REPAIRS, catFilter);
    return {
      id: g.id,
      name: g.name,
      value: gCur.value,
      sample: gCur.sample,
      previous: gPrev.sample === 0 ? null : gPrev.value,
      previousSample: gPrev.sample,
    };
  }).filter((row) => row.sample > 0 || isTotalNumber(key));

  const issueTypeRows: AnalyticsIssueTypeRow[] = ISSUE_TYPES.map((c) => {
    const cCurTickets = filterTickets(dataset.tickets, period.from, period.to, params.garageId, c.id);
    const cCurSugg = filterSuggestions(dataset.suggestions, period.from, period.to, params.garageId, c.id);
    const cCur = computeMetricValue(key, cCurTickets, cCurSugg, FIXTURE_MIN_REPAIRS, c.id);
    return {
      id: c.id,
      name: c.name,
      value: cCur.value,
      sample: cCur.sample,
    };
  }).filter((row) => row.sample > 0);

  const garages = params.garageId ? [] : sortBreakdownRows(key, garageRows);
  const issueTypes = params.categoryId ? [] : sortBreakdownRows(key, issueTypeRows).slice(0, 7);
  const trucks = buildTruckRows(key, curTickets, catFilter);

  const detail: AnalyticsNumberDetail = {
    period,
    minRepairs: FIXTURE_MIN_REPAIRS,
    bucket,
    value: cur.value,
    sample: cur.sample,
    previous: prev.sample === 0 ? null : prev.value,
    previousSample: prev.sample,
    series,
    garages,
    issueTypes,
    trucks,
  };

  if (key === 'ai') {
    detail.guides = buildGuideRows(curSuggestions);
  }
  if (key === 'first') {
    detail.repeatDays = FIXTURE_REPEAT_DAYS;
  }
  if (key === 'replaced') {
    const todayIso = dayToIso(manilaDay(now));
    const last90 = filterTickets(dataset.tickets, addIsoDays(todayIso, -89), addIsoDays(todayIso, 1), params.garageId, catFilter);
    detail.issueTypes = [];
    detail.models = buildPartModels(curTickets);
    detail.repeatDays = FIXTURE_REPEAT_DAYS;
    detail.topParts = buildTopParts(curTickets, dataset.tickets);
    detail.keepOnHand = buildKeepOnHand(last90);
    detail.lumpSumRepairs = curTickets.filter((t) => t.parts.length === 0).length;
    detail.keepOnHandLumpSumRepairs = last90.filter((t) => t.parts.length === 0).length;
  }

  return detail;
}

export function getFixtureAiOutcomes(
  period: { from: string; to: string },
  now: Date = new Date(),
): AiOutcomes {
  const dataset = buildDataset(now);
  const shownList = filterSuggestions(dataset.suggestions, period.from, period.to);
  const shown = shownList.length;
  const usedList = shownList.filter((s) => s.accepted);
  const used = usedList.length;
  const usedRate = shown < FIXTURE_MIN_REPAIRS ? null : Math.round((used / shown) * 100);
  const cameBack = usedList.filter((s) => s.cameBackAfterUse).length;
  const repeatAfterUseRate = used < FIXTURE_MIN_REPAIRS ? null : Math.round((cameBack / used) * 100);

  const suggestCalls = Math.max(shown, Math.round(shown * 1.35));
  const hintsCalls = Math.round(shown * 2.4);
  const tidyCalls = Math.round(shown * 0.65);
  const searchCalls = Math.round(shown * 0.9);
  const draftCalls = Math.max(0, Math.round(shown * 0.08));
  const embedCalls = Math.round(shown * 0.5);
  const totalCalls = suggestCalls + hintsCalls + tidyCalls + searchCalls + draftCalls + embedCalls;
  const failures = shown === 0 ? 0 : Math.max(1, Math.round(totalCalls * 0.012));

  const callRetentionFrom = dayToIso(normDay(manilaDay(now).y, manilaDay(now).m - 3, 1));
  const coversPeriod = period.from >= callRetentionFrom;

  return {
    from: period.from,
    to: period.to,
    headline: {
      usedRate,
      shown,
      used,
    },
    details: {
      repeatAfterUseRate,
      calls: {
        total: totalCalls,
        failures,
        averageMs: 1420,
        byFeature: {
          HINTS: hintsCalls,
          SUGGEST: suggestCalls,
          SEARCH: searchCalls,
          TIDY: tidyCalls,
          EMBED: embedCalls,
          DRAFT: draftCalls,
        },
        from: callRetentionFrom,
        coversPeriod,
      },
      flagsByReason:
        shown === 0
          ? {}
          : {
              TOO_VAGUE: Math.max(1, Math.round(shown * 0.03)),
              WRONG_PARTS: Math.max(1, Math.round(shown * 0.018)),
              WRONG_PROBLEM: Math.max(1, Math.round(shown * 0.012)),
            },
      topFixes: buildGuideRows(shownList),
    },
  };
}
