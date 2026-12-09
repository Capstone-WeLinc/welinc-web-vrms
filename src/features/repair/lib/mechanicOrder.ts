import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';

export type GarageRef = string | { id?: string; name: string } | null | undefined;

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

export function garageNameOf(ref: GarageRef): string | undefined {
  if (!ref) return undefined;
  return typeof ref === 'string' ? ref || undefined : ref.name || undefined;
}

function sameGarage(home: GarageRef, ticket: GarageRef): boolean {
  if (!home || !ticket) return false;
  if (typeof home !== 'string' && typeof ticket !== 'string' && home.id && ticket.id) {
    return home.id === ticket.id;
  }
  const homeName = garageNameOf(home);
  const ticketName = garageNameOf(ticket);
  return !!homeName && !!ticketName && homeName === ticketName;
}

/**
 * Spec 0046, AC-15: "Juan dela Cruz, from Pulilan" when a mechanic's home garage differs from
 * the ticket's garage. No label when either garage is missing or they are the same.
 */
export function mechanicLabel(
  mechanic: {
    name: string;
    homeGarage?: { id?: string; name: string } | null;
    garage?: { id?: string; name: string } | null;
  },
  ticketGarage: GarageRef,
): string {
  const home = mechanic.homeGarage !== undefined ? mechanic.homeGarage : mechanic.garage;
  const homeName = garageNameOf(home);
  if (!homeName || !garageNameOf(ticketGarage) || sameGarage(home, ticketGarage)) {
    return mechanic.name;
  }
  return `${mechanic.name}, from ${homeName}`;
}

export const OTHER_GARAGES = 'Other garages';

/**
 * Spec 0046, AC-15: mechanics whose home garage equals the ticket's (or form's chosen) garage
 * first, then the others, each group alphabetical. Mechanics from another garage carry the
 * ", from {garage}" label; nobody is left out.
 */
export function byGarage<T extends Pick<MechanicOption, 'name' | 'openCount' | 'email' | 'garage'>>(
  list: readonly T[],
  ticketGarage: GarageRef,
  shared: ReadonlySet<string>,
): { mechanic: T; label: string; group: string | undefined; description: string | undefined }[] {
  const ticketGarageName = garageNameOf(ticketGarage);
  const hasMatch = !!ticketGarageName && list.some((m) => sameGarage(m.garage, ticketGarage));
  const hasOther = !!ticketGarageName && list.some((m) => !sameGarage(m.garage, ticketGarage));
  const grouped = hasMatch && hasOther;
  const rank = (m: T) => (ticketGarageName && sameGarage(m.garage, ticketGarage) ? 0 : 1);
  return [...list]
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .map((mechanic) => {
      const part = rank(mechanic);
      return {
        mechanic,
        label: mechanicLabel(mechanic, ticketGarage),
        group: !grouped ? undefined : part === 0 ? `${ticketGarageName} garage` : OTHER_GARAGES,
        description: mechanicDescription(mechanic, shared) || undefined,
      };
    });
}

/** Least loaded first: fewest open tickets, then by name (spec 0016, AC-14). */
export function sortMechanics(list: MechanicOption[]): MechanicOption[] {
  return [...list].sort((a, b) => (a.openCount ?? Number.MAX_SAFE_INTEGER) - (b.openCount ?? Number.MAX_SAFE_INTEGER) || a.name.localeCompare(b.name));
}
