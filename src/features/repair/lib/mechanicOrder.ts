import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';

/** A name as people would compare it: spacing and case ignored. */
export function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The names more than one mechanic has. Only their rows must show the email to tell them apart. */
export function sharedNames(list: readonly Pick<MechanicOption, 'name'>[]): Set<string> {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { name } of list) {
    const key = nameKey(name);
    if (seen.has(key)) shared.add(key);
    seen.add(key);
  }
  return shared;
}

/**
 * The picker's second text: the open count, and the email too for a row whose name another
 * mechanic shares (`shared`, from sharedNames). Every other row stays short; its email is the
 * row's hover title instead. A caller who may not see loads gets no count.
 */
export function mechanicDescription(m: Pick<MechanicOption, 'name' | 'openCount' | 'email'>, shared: ReadonlySet<string>): string {
  const showEmail = !!m.email && shared.has(nameKey(m.name));
  // A null count is a person whose load is not counted
  if (m.openCount == null) return showEmail ? m.email! : '';
  return showEmail ? `${m.openCount} open, ${m.email}` : `${m.openCount} open`;
}

export const OTHER_GARAGES = 'Other garages';
export const NO_GARAGE = 'No garage set';

/**
 * Spec 0040, AC-6: the ticket garage's mechanics first, then the other garages (each row naming
 * its own), then those with none; the given order is kept inside each part and nobody is left out.
 * With no ticket garage, or no garage set on anyone (an older backend too), the list is as given.
 */
export function byGarage<T extends Pick<MechanicOption, 'name' | 'openCount' | 'email' | 'garage'>>(
  list: readonly T[],
  ticketGarage: string | undefined,
  shared: ReadonlySet<string>,
): { mechanic: T; group: string | undefined; description: string | undefined }[] {
  const grouped = !!ticketGarage && list.some((m) => m.garage);
  const rank = (m: T) => (!grouped ? 0 : !m.garage ? 2 : m.garage.name === ticketGarage ? 0 : 1);
  return [...list]
    .sort((a, b) => rank(a) - rank(b))
    .map((mechanic) => {
      const part = rank(mechanic);
      const base = mechanicDescription(mechanic, shared) || undefined;
      return {
        mechanic,
        group: !grouped ? undefined : part === 0 ? `${ticketGarage} garage` : part === 1 ? OTHER_GARAGES : NO_GARAGE,
        description: part === 1 ? [mechanic.garage?.name, base].filter(Boolean).join(', ') : base,
      };
    });
}

/** Least loaded first: fewest open tickets, then by name (spec 0016, AC-14). */
export function sortMechanics(list: MechanicOption[]): MechanicOption[] {
  return [...list].sort((a, b) => (a.openCount ?? Number.MAX_SAFE_INTEGER) - (b.openCount ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name));
}
