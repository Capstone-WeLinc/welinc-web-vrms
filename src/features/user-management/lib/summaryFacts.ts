import type { MechanicOpenTickets, MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { getAccountStatus } from './accountStatus';
import { garageNames, type GarageView } from './personGarages';
import { formatStatusDate, formatWhen } from './relativeTime';

// Spec 0050, AC-13: the dialog's one summary line, built from what is true of the person (never a
// role code), as an ordered list of facts. The component only renders it.

/** A run of text; `strong` is semibold, `danger` red. */
export type FactPart = { text: string; strong?: boolean; danger?: boolean };
export type Fact = { key: string; parts: FactPart[] };

type Input = {
  user: TeamMember;
  /** Their workload row; undefined when off the roster. */
  row: MechanicWorkload | undefined;
  /** False until the workload lands: roster facts and "Last active" wait for it. */
  workloadReady: boolean;
  /** The open tickets payload; null while it loads or after it failed (AC-24). */
  tickets: Pick<MechanicOpenTickets, 'current' | 'lastJobDoneAt'> | null;
  garages: GarageView;
  now?: Date;
};

const plain = (text: string): FactPart => ({ text });
const strong = (text: string): FactPart => ({ text, strong: true });

export function summaryFacts({ user, row, workloadReady, tickets, garages, now = new Date() }: Input): Fact[] {
  const facts: Fact[] = [];
  const status = getAccountStatus(user);
  const roster = workloadReady && row !== undefined;
  const date = user.statusChangedAt ? formatStatusDate(user.statusChangedAt) : '';

  if (status === 'INACTIVE') {
    facts.push({ key: 'status', parts: date ? [plain('Deactivated '), strong(date)] : [plain('Deactivated')] });
    if (garages.kind === 'list') facts.push({ key: 'was-at', parts: [plain('was at '), strong(garageNames(garages))] });
    else if (garages.kind === 'all') facts.push({ key: 'was-at', parts: [plain('was at '), strong('every garage')] });
  } else if (status === 'DELETED') {
    facts.push({ key: 'status', parts: date ? [plain('Deleted '), strong(date)] : [plain('Deleted')] });
    facts.push({ key: 'restore', parts: [plain('can be restored in the portal')] });
  } else if (user.limited === true) {
    facts.push({ key: 'sees', parts: [plain('Sees '), strong(garageNames(garages))] });
  } else if (workloadReady && !roster) {
    facts.push({ key: 'sees', parts: [plain('Sees '), strong('every garage')] });
  }

  if (user.temporaryRoles.length > 0) facts.push({ key: 'temporary', parts: [plain('Temporary role')] });

  if (roster && row) {
    if (status === 'ACTIVE' && row.assignable) {
      if (row.occupied) {
        const current = tickets?.current;
        facts.push({
          key: 'work',
          parts: current
            ? [strong('Occupied'), plain(' on '), strong(current.plateNumber), plain(` since ${formatWhen(current.since, now).replace(/^Today /, '')}`)]
            : [strong('Occupied')],
        });
      } else {
        facts.push({ key: 'work', parts: [strong('Free')] });
        if (tickets && tickets.lastJobDoneAt !== undefined) {
          facts.push({
            key: 'last-job',
            parts: [plain(tickets.lastJobDoneAt ? `last job done ${formatWhen(tickets.lastJobDoneAt, now)}` : 'no finished jobs yet')],
          });
        }
      }
    }
    if (row.total > 0) facts.push({ key: 'open', parts: [strong(String(row.total)), plain(' open')] });
    if ((row.overdue ?? 0) > 0) facts.push({ key: 'overdue', parts: [{ text: `${row.overdue} overdue`, strong: true, danger: true }] });
  } else if (workloadReady && user.lastActiveAt !== undefined) {
    facts.push({
      key: 'active',
      parts: user.lastActiveAt ? [plain('Last active '), strong(formatWhen(user.lastActiveAt, now))] : [plain('Not active in VRMS yet')],
    });
  }

  return facts;
}

/** The facts as one sentence, for tests and the screen reader text. */
export function factsText(facts: readonly Fact[]) {
  return facts.map((f) => f.parts.map((p) => p.text).join('')).join(' · ');
}
