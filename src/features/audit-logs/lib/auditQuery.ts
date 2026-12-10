import { takeLegacyGarage, type PickerGarage } from '../../garages/pickerLogic';
import type { AuditChoices } from '../../../lib/api/auditApi';
import type { DeliveryFilters } from '../../../lib/api/deliveriesApi';
import { deliveryFiltersFrom } from './deliveries';

// Spec 0045: the audit page's address, dates, chips and Change menu. Pure, so it tests without a
// browser. The garage is never here: the top bar picker is the garage (AC-11, AC-26).

export type AuditPeriod = 'today' | 'yesterday' | '7d' | '30d' | 'custom';

export const AUDIT_PERIODS: { value: AuditPeriod; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom dates' },
];

export const WORTH_CHECKING_KEY = 'WORTH_CHECKING';

export interface AuditFilterState {
  period: AuditPeriod;
  /** Custom dates only, as the API takes them: `to` is the day after the last one shown. */
  from: string;
  to: string;
  q: string;
  people: string[];
  /** Category codes (the whole category), `WORTH_CHECKING` or action codes. */
  change: string[];
  role: string;
  vehicleId: string;
  ticket: string;
  field: string;
  reason: '' | 'yes' | 'no';
}

export const DEFAULT_FILTERS: AuditFilterState = {
  period: '7d',
  from: '',
  to: '',
  q: '',
  people: [],
  change: [],
  role: '',
  vehicleId: '',
  ticket: '',
  field: '',
  reason: '',
};

export type AuditTab = 'timeline' | 'deliveries';

export interface AuditAddress {
  view: AuditTab;
  filters: AuditFilterState;
  delivery: DeliveryFilters;
  /** The open change or delivery. */
  row: string | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const list = (raw: string | null) => (raw ? raw.split(',').filter(Boolean) : []);

export function parseAddress(params: URLSearchParams): AuditAddress {
  const raw = params.get('period');
  let period = AUDIT_PERIODS.find((p) => p.value === raw)?.value ?? '7d';
  let from = '';
  let to = '';
  if (period === 'custom') {
    const a = params.get('from') ?? '';
    const b = params.get('to') ?? '';
    // A half or backwards range from a hand typed link falls back to the default
    if (DAY.test(a) && DAY.test(b) && a < b) {
      from = a;
      to = b;
    } else period = '7d';
  }
  const reason = params.get('reason');
  return {
    view: params.get('view') === 'deliveries' ? 'deliveries' : 'timeline',
    filters: {
      period,
      from,
      to,
      q: params.get('q') ?? '',
      people: list(params.get('people')),
      change: list(params.get('change')),
      role: params.get('role') ?? '',
      vehicleId: params.get('vehicleId') ?? '',
      ticket: params.get('ticket') ?? '',
      field: params.get('field') ?? '',
      reason: reason === 'yes' || reason === 'no' ? reason : '',
    },
    delivery: deliveryFiltersFrom(params),
    row: params.get('row'),
  };
}

/** The address with every default left out. */
export function toParams({ view, filters, delivery, row }: AuditAddress): URLSearchParams {
  const params = new URLSearchParams();
  const set = (key: string, value: string | undefined) => {
    if (value) params.set(key, value);
  };
  if (view === 'deliveries') params.set('view', 'deliveries');
  if (filters.period !== '7d') params.set('period', filters.period);
  if (filters.period === 'custom') {
    set('from', filters.from);
    set('to', filters.to);
  }
  set('q', filters.q);
  set('people', filters.people.join(','));
  set('change', filters.change.join(','));
  set('role', filters.role);
  set('vehicleId', filters.vehicleId);
  set('ticket', filters.ticket);
  set('field', filters.field);
  set('reason', filters.reason);
  set('status', delivery.status);
  set('target', delivery.target);
  set('kind', delivery.kind);
  set('row', row ?? undefined);
  return params;
}

/** An old `?garageId=` link: the picker takes the garage when it is one of the viewer's. */
export function takeLegacyAuditGarage(
  search: string,
  garages: PickerGarage[],
): { garageId: string | null; search: string } | null {
  const params = new URLSearchParams(search);
  const value = params.get('garageId');
  if (value === null) return null;
  params.delete('garageId');
  params.set('garage', value);
  return takeLegacyGarage(`?${params.toString()}`, garages);
}

// Dates. All days are Philippine time, written YYYY-MM-DD.

const MANILA = 'Asia/Manila';
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: MANILA, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: MANILA,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const weekdayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short' });

export const manilaDay = (at: string | Date) => dayFormat.format(new Date(at));
export const manilaTime = (at: string) => timeFormat.format(new Date(at)).slice(0, 5);
export const manilaDateTime = (at: string) => `${manilaDay(at)} ${manilaTime(at)}`;
export const manilaDateTimeSeconds = (at: string) => `${manilaDay(at)} ${timeFormat.format(new Date(at))}`;

export function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

/** "Today, 2026-12-08", "Yesterday, 2026-12-07", "Thu, 2026-12-03". */
export function dayHeading(day: string, today: string): string {
  if (day === today) return `Today, ${day}`;
  if (day === addDays(today, -1)) return `Yesterday, ${day}`;
  return `${weekdayFormat.format(new Date(`${day}T00:00:00Z`))}, ${day}`;
}

/** The `from` and `to` (exclusive) days the API takes. */
export function resolveDates(filters: AuditFilterState, today: string): { from: string; to: string } {
  const tomorrow = addDays(today, 1);
  switch (filters.period) {
    case 'today':
      return { from: today, to: tomorrow };
    case 'yesterday':
      return { from: addDays(today, -1), to: today };
    case '7d':
      return { from: addDays(today, -6), to: tomorrow };
    case '30d':
      return { from: addDays(today, -29), to: tomorrow };
    case 'custom':
      return { from: filters.from, to: filters.to };
  }
}

/** The recent periods offer the last 30 days when there is nothing, or no more, to show. */
export const isRecentPeriod = (period: AuditPeriod) => period === 'today' || period === 'yesterday' || period === '7d';

export const countText = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'change' : 'changes'}`;

// Filters in use and their chips

export type ChipKey = 'people' | 'change' | 'role' | 'vehicleId' | 'ticket' | 'field' | 'reason';
export interface FilterChip {
  key: ChipKey;
  label: string;
  value: string;
}

const NOT_A_PERSON: Record<string, string> = { SYSTEM: 'System', VMMS: 'VMMS', BMS: 'BMS' };

export const personName = (id: string, choices: AuditChoices | null) =>
  NOT_A_PERSON[id] ?? (choices ? (choices.people.find((p) => p.id === id)?.name ?? 'Deleted user') : '…');

/** "A", "A and B", "A, B and 2 more". */
function shortList(names: string[]): string {
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export function changeName(key: string, choices: AuditChoices | null): string {
  if (key === WORTH_CHECKING_KEY) return 'Worth checking';
  for (const category of choices?.changes ?? []) {
    if (category.category === key) return category.label;
    const type = category.types.find((t) => t.type === key);
    if (type) return type.label;
  }
  return key;
}

export function filterChips(
  filters: AuditFilterState,
  choices: AuditChoices | null,
  roleName: (code: string) => string,
): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (key: ChipKey, label: string, value: string) => chips.push({ key, label, value });
  if (filters.people.length) add('people', 'Person', shortList(filters.people.map((id) => personName(id, choices))));
  if (filters.change.length) add('change', 'Change', shortList(filters.change.map((key) => changeName(key, choices))));
  if (filters.role) add('role', 'Role', roleName(filters.role));
  if (filters.vehicleId) {
    add('vehicleId', 'Truck', choices?.trucks.find((t) => t.id === filters.vehicleId)?.plate ?? 'Unknown truck');
  }
  if (filters.ticket) add('ticket', 'Ticket', filters.ticket);
  if (filters.field) add('field', 'Field', choices?.fields.find((f) => f.key === filters.field)?.label ?? filters.field);
  if (filters.reason) add('reason', 'Reason', filters.reason === 'yes' ? 'Given' : 'Not given');
  return chips;
}

export function removeChip(filters: AuditFilterState, key: ChipKey): AuditFilterState {
  return { ...filters, [key]: DEFAULT_FILTERS[key] };
}

/** How many of the filters inside More filters are in use. */
export const moreCount = (f: AuditFilterState) =>
  [f.role, f.vehicleId, f.ticket, f.field, f.reason].filter(Boolean).length;

/** Anything that narrows the default view, search and dates included. */
export const isFiltered = (f: AuditFilterState) =>
  f.period !== '7d' || !!f.q || f.people.length > 0 || f.change.length > 0 || moreCount(f) > 0;

export const toggleValue = (values: string[], value: string) =>
  values.includes(value) ? values.filter((v) => v !== value) : [...values, value];

// The Change menu: a whole category is held as its code, a partly picked one as its actions

type Category = AuditChoices['changes'][number];

export function categoryState(selected: string[], category: Category): 'all' | 'some' | 'none' {
  if (selected.includes(category.category)) return 'all';
  const picked = category.types.filter((t) => selected.includes(t.type)).length;
  if (picked === 0) return 'none';
  return picked === category.types.length ? 'all' : 'some';
}

const without = (selected: string[], category: Category) =>
  selected.filter((key) => key !== category.category && !category.types.some((t) => t.type === key));

export function toggleCategory(selected: string[], category: Category): string[] {
  const rest = without(selected, category);
  return categoryState(selected, category) === 'all' ? rest : [...rest, category.category];
}

export function toggleType(selected: string[], category: Category, type: string): string[] {
  const types = category.types.map((t) => t.type);
  const current = selected.includes(category.category) ? types : types.filter((t) => selected.includes(t));
  const next = toggleValue(current, type);
  const rest = without(selected, category);
  return next.length === types.length ? [...rest, category.category] : [...rest, ...next];
}

// The API's query (the same names as the address)

export function apiParams(filters: AuditFilterState, today: string, garageId: string | undefined) {
  const text = (value: string) => (value.trim().length >= 2 ? value.trim() : undefined);
  return {
    ...resolveDates(filters, today),
    q: text(filters.q),
    people: filters.people.join(',') || undefined,
    change: filters.change.join(',') || undefined,
    role: filters.role || undefined,
    vehicleId: filters.vehicleId || undefined,
    ticket: text(filters.ticket),
    field: filters.field || undefined,
    reason: filters.reason || undefined,
    garageId,
  };
}

/**
 * Choosing an On this ticket row that isn't in the list: the truck's rows over the last 30 days,
 * or from that row's day when it is older.
 */
export function jumpFilters(rowDay: string, today: string, vehicleId: string): AuditFilterState {
  const recent = rowDay >= addDays(today, -29);
  return {
    ...DEFAULT_FILTERS,
    vehicleId,
    ...(recent ? { period: '30d' as const } : { period: 'custom' as const, from: rowDay, to: addDays(today, 1) }),
  };
}
