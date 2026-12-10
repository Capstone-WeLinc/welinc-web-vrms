import { addDays, manilaDay, resolveDates, WORTH_CHECKING_KEY, type AuditFilterState } from '../lib/auditQuery';
import { FIXTURE_CHOICES, type FixtureRow } from './auditFixture';

// What the list route will do, done in the browser on the sample rows.

function wantedActions(change: string[]): Set<string> {
  return new Set(
    change.flatMap((key) => {
      if (key === WORTH_CHECKING_KEY) return FIXTURE_CHOICES.worthChecking;
      const category = FIXTURE_CHOICES.changes.find((c) => c.category === key);
      return category ? category.types.map((t) => t.type) : [key];
    }),
  );
}

export function filterFixture(
  rows: FixtureRow[],
  filters: AuditFilterState,
  today: string,
  garageName: string | undefined,
): FixtureRow[] {
  const { from, to } = resolveDates(filters, today);
  const q = filters.q.trim().toLowerCase();
  const ticket = filters.ticket.trim().toLowerCase();
  const actions = wantedActions(filters.change);

  return rows.filter(({ detail, fieldKeys }) => {
    const day = manilaDay(detail.at);
    if (day < from || day > addDays(to, -1)) return false;
    if (garageName) {
      // Rows about no ticket stay only when they added or removed the picked garage
      const changedGarages =
        detail.type === 'PERSON_GARAGES_CHANGED' && detail.fields.some((f) => {
          const holds = (value: string | undefined) => !!value && value.split(', ').includes(garageName);
          return holds(f.before?.value) !== holds(f.after?.value);
        });
      if (!(detail.garage?.name === garageName || changedGarages)) return false;
    }
    if (q.length >= 2) {
      const plate = detail.truck?.plate ?? '';
      const haystack = [plate, plate.replace(' ', ''), detail.truck?.model, detail.ticket?.repairNumber, detail.note];
      if (!haystack.some((text) => text?.toLowerCase().includes(q))) return false;
    }
    if (filters.people.length && !filters.people.includes(detail.actor.id ?? detail.actor.source)) return false;
    if (filters.change.length && !actions.has(detail.type)) return false;
    if (filters.role && detail.actor.role !== filters.role) return false;
    if (filters.vehicleId && detail.truck?.id !== filters.vehicleId) return false;
    if (ticket.length >= 2 && !detail.ticket?.repairNumber.toLowerCase().includes(ticket)) return false;
    if (filters.field && !fieldKeys.includes(filters.field)) return false;
    if (filters.reason && !!detail.note !== (filters.reason === 'yes')) return false;
    return true;
  });
}
