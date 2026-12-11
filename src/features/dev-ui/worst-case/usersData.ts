import type {
  GarageOption,
  MechanicOpenTicket,
  MechanicOpenTickets,
  MechanicOption,
  MechanicWorkload,
} from '../../../lib/api/vrmsConfigApi';
import type { TeamMember, RepairStatus, UserRole } from '../../../types';
import type { DataMode } from './dataMode';

// Development only (break-ui): the Users page (spec 0050) with the mechanic workload: the people
// list, each roster person's workload, their open tickets and the pickers' mechanic list. Limits
// that bound the values: a user's name 100 and email 255, a plate 20, a mechanic name 100. The
// mechanics on one ticket have no cap (spec 0019, AC-9), and neither does a person's open ticket
// count, so 40 stands for a very busy mechanic. One source of tickets feeds the workload, the
// dialog and the picker, so the three always agree. Fixtures are built on call, so production
// drops this file.
//
// Spec 0050 cases: a busy lead (Ramon) with 10 crew in Marikina, a mechanic with 9 tickets and 3
// overdue (Carlo), an inactive mechanic still holding tickets, a mechanic with no home garage,
// limited people with and without garages, and an Admin off the roster.

const NAME_100 = 'Maria Cristina Esperanza de la Cruz-Villanueva y Fernandez-Montgomery de los Santos, Jr.'.padEnd(100, '.').slice(0, 100);
const NO_SPACES = 'Konstantin-Oberhauser-Wettstein-Hohenzollern-Sigmaringen-Wolfeschlegelsteinhausenbergerdorff';
const EMAIL_AS_NAME = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com';
const LONG_EMAIL = 'first.last+billing-notifications.and.dispatch@sub.department.region.northwind-industries-holdings.example.co.uk';
const PLATE_20 = 'NCR-2026-0001 / T-77';

/** The same ids and names as the form fixture's /vrms/config/garages. */
const GARAGES: GarageOption[] = [
  { id: 'fixture-g-0', name: 'Sta. Rosa Industrial Estate Service Annex Bay'.slice(0, 50) },
  { id: 'fixture-g-1', name: 'Marikina' },
  { id: 'fixture-g-2', name: 'Pulilan' },
];
const STA = 0;
const MAR = 1;
const PUL = 2;

const OPEN: RepairStatus[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'FOR_VERIFICATION', 'OUTSOURCED', 'PENDING_APPROVAL'];

const COWORKERS = [
  'Aleksandra Wiśniewska-Kowalczyk',
  'Christopher Alexander Montgomery III',
  'Ólafur Darri Ólafsson',
  'Seán O’Brien-Ó Súilleabháin',
  'María José de la Cruz y Fernández',
  'Juan dela Cruz',
  'Juan dela Cruz',
  'Jo',
  'Ramon Bulaon',
  'Reynaldo Pascual',
  'Isabel Reyes',
  'Pedro Santos',
];

const ISSUES = [
  'Brake pads worn past limit on the front axle',
  'Engine overheats on long hauls; coolant leak suspected near the water pump housing and the lower radiator hose clamp',
  'Replace clutch disc',
  'Aircon not cooling',
  'Left tail light out',
  'Transmission slips into neutral between 2nd and 3rd gear under load',
  'PMS 40,000 km',
];
const MODELS = ['Isuzu Elf NKR', 'Hino 300 Series Dutro Wide Cab Long Body Dropside 4x2', 'Mitsubishi Fuso Canter', null];

type Profile = {
  name: string;
  email: string;
  roles?: UserRole[];
  /** Tickets by status, in the order given. */
  tickets?: Partial<Record<RepairStatus, number>>;
  /** The first N tickets (Pending approval never) are past due. */
  overdue?: number;
  isActive?: boolean;
  deleted?: boolean;
  /** Every role comes from a temporary grant. */
  temporary?: boolean;
  /** How many other mechanics share each ticket: 0 is alone, 11 is the whole crowd. */
  sharedWith?: number;
  plate?: string;
  /** Home garage (Works at) by index; null is none. Roster people only. */
  home?: number | null;
  /** Limited to these garages (Can see); [] is limited with none. */
  sees?: number[];
  /** A lead (holds ticket.verify): the dialog shows their crew. */
  lead?: boolean;
  /** Occupied, but the running job is at a garage the viewer can't read (current is null). */
  hiddenCurrent?: boolean;
  /** Minutes since their last own move to For verification; undefined is none. */
  lastDoneMin?: number;
  /** Minutes since their last VRMS request; undefined is never. */
  activeMin?: number;
  /** When the account went inactive or was deleted; undefined is unknown. */
  statusAt?: string;
  /** Tickets at a garage the viewer can't read. */
  elsewhere?: number;
};

const isRoster = (p: Profile) => (p.roles ?? ['MECHANIC']).some((r) => r === 'MECHANIC' || r === 'CHIEF_MECHANIC');
const isLive = (p: Profile) => (p.isActive ?? true) && !p.deleted;

/** Ramon's crew: ten Marikina mechanics, busy and free. */
const CREW: Profile[] = [
  { name: 'Allan Salazar', email: 'allan.salazar@welinc.com', home: MAR, tickets: { ASSIGNED: 1 }, lastDoneMin: 26 * 60 },
  { name: 'Ana Soriano', email: 'ana.soriano@welinc.com', home: MAR, lastDoneMin: 3 * 24 * 60 },
  { name: 'Bryan Mendoza', email: 'bryan.mendoza@welinc.com', home: MAR, tickets: { IN_PROGRESS: 1, ASSIGNED: 1 } },
  { name: 'Dennis Ocampo', email: 'dennis.ocampo@welinc.com', home: MAR, tickets: { ON_HOLD: 1 }, overdue: 1, lastDoneMin: 40 },
  { name: 'Edgar Morales', email: 'edgar.morales@welinc.com', home: MAR, tickets: { IN_PROGRESS: 1 } },
  { name: 'Gilbert Navarro', email: 'gilbert.navarro@welinc.com', home: MAR },
  { name: 'Jomar Villanueva', email: 'jomar.villanueva@welinc.com', home: MAR, tickets: { IN_PROGRESS: 1, ASSIGNED: 3 }, overdue: 2 },
  { name: 'Kevin Bautista', email: 'kevin.bautista@welinc.com', home: MAR, tickets: { ASSIGNED: 2 }, lastDoneMin: 9 * 24 * 60 },
  { name: 'Leo Castillo', email: 'leo.castillo@welinc.com', home: MAR, tickets: { IN_PROGRESS: 2 } },
  { name: 'Noel Garcia', email: 'noel.garcia@welinc.com', home: MAR, tickets: { FOR_VERIFICATION: 1 } },
];

const WORST: Profile[] = [
  // The busy lead: sees Marikina, 10 crew, two tickets of their own
  { name: 'Ramon Bulaon', email: 'ramon.bulaon@welinc.com', roles: ['CHIEF_MECHANIC'], lead: true, home: MAR, sees: [MAR], tickets: { FOR_VERIFICATION: 1, ASSIGNED: 1 }, temporary: true },
  // Nine tickets, three overdue, one running
  { name: 'Carlo Santos', email: 'carl.santos@welinc.com', home: MAR, tickets: { OPEN: 1, ASSIGNED: 3, IN_PROGRESS: 1, ON_HOLD: 2, PENDING_APPROVAL: 2 }, overdue: 3, sharedWith: 1, elsewhere: 1 },
  ...CREW,
  // A very busy mechanic: every open status, a ticket with eleven others on it, a 20 character plate
  { name: NAME_100, email: LONG_EMAIL, home: STA, tickets: { OPEN: 2, ASSIGNED: 12, IN_PROGRESS: 8, ON_HOLD: 5, FOR_VERIFICATION: 6, OUTSOURCED: 3, PENDING_APPROVAL: 4 }, overdue: 6, sharedWith: 11, plate: PLATE_20 },
  // A lead who sees nothing: "Give them a garage to see their crew."
  { name: NO_SPACES, email: 'a@b.co', roles: ['CHIEF_MECHANIC'], lead: true, sees: [], home: null, tickets: { IN_PROGRESS: 1 } },
  // No home garage: counts toward the amber chip
  { name: 'Aleksandra Wiśniewska-Kowalczyk', email: 'aleksandra.wisniewska-kowalczyk@example.org', home: null },
  { name: 'Jo', email: 'jo@example.com', home: PUL, tickets: { ASSIGNED: 2 }, sharedWith: 1 },
  { name: 'Đặng Thị Ngọc Hân', email: 'han.dang@example.com', home: PUL, tickets: { IN_PROGRESS: 1, ASSIGNED: 2 }, sharedWith: 2 },
  // Occupied on a ticket the viewer can't read: the summary says "Occupied" alone
  { name: '王秀英', email: 'wang.xiuying@example.com', home: STA, tickets: { IN_PROGRESS: 5 }, hiddenCurrent: true },
  { name: 'نور الهدى عبد الرحمن', email: 'nour.alhuda@example.com', home: STA, tickets: { FOR_VERIFICATION: 1, ON_HOLD: 1 }, sharedWith: 1 },
  { name: 'Fox', email: 'fox@example.com', home: PUL, tickets: { ASSIGNED: 40 }, sharedWith: 3, overdue: 4 },
  // Spaces around and inside the name, as typed
  { name: '  Sam   Lee ', email: 'sam.lee@example.com', home: STA, tickets: { ON_HOLD: 1 } },
  // The email used as the name; a deactivated account that still holds tickets
  { name: EMAIL_AS_NAME, email: EMAIL_AS_NAME, isActive: false, home: MAR, tickets: { ASSIGNED: 3 }, overdue: 1, sharedWith: 1, statusAt: '2026-11-12T02:00:00.000Z' },
  // Deactivated, date unknown, nothing left on them
  { name: 'Reynaldo Pascual', email: 'reynaldo.pascual@welinc.com', isActive: false, home: PUL },
  { name: 'Christopher Alexander Montgomery III', email: 'chris.montgomery@example.com', deleted: true, home: STA, tickets: { OUTSOURCED: 1, PENDING_APPROVAL: 1 }, statusAt: '2026-12-01T03:00:00.000Z' },
  { name: 'Ólafur Darri Ólafsson', email: 'olafur@example.com', temporary: true, home: STA },
  // Off the roster: an Admin, a limited supervisor, a limited clerk with no garage, and one person who is both
  { name: 'Seán O’Brien-Ó Súilleabháin', email: 'sean@example.com', roles: ['ADMIN'], activeMin: 12 },
  { name: 'Efren Saldana', email: 'efren.saldana@welinc.com', roles: ['GARAGE_SUPERVISOR' as UserRole], sees: [MAR, STA], activeMin: 26 * 60 + 30 },
  { name: 'Analiza Dimaculangan', email: 'analiza.dimaculangan@welinc.com', roles: ['PARTS_CLERK' as UserRole], sees: [] },
  { name: 'Isabel Reyes', email: 'isabel.reyes@welinc.com', roles: ['ADMIN'], isActive: false, statusAt: '2025-10-03T01:00:00.000Z', activeMin: 70 * 24 * 60 },
  { name: 'María José de la Cruz y Fernández', email: 'maria.jose@example.com', roles: ['ADMIN', 'MECHANIC'], home: PUL, tickets: { IN_PROGRESS: 1, ASSIGNED: 1 } },
  { name: 'dana', email: 'dana@example.com', home: STA, tickets: { ASSIGNED: 1 } },
];

const FIRST = ['Antonio', 'Armando', 'Benjamin', 'Carlos', 'Dionisio', 'Eduardo', 'Fernando', 'Gregorio', 'Isabel', 'Jaime', 'Leopoldo', 'Manuel', 'Pedro', 'Ramon', 'Renato', 'Wilfredo'];
const LAST = ['Aquino', 'Bautista', 'Castillo', 'dela Cruz', 'Espiritu', 'Garcia', 'Guzman', 'Lopez', 'Mendoza', 'Ocampo', 'Perez', 'Reyes', 'Santos', 'Torres', 'Villanueva'];

function profilesFor(mode: DataMode): Profile[] {
  if (mode === 'empty') return [];
  if (mode === 'one') return [{ name: 'Juan dela Cruz', email: 'juan@example.com', home: 0, tickets: { IN_PROGRESS: 1 } }];
  if (mode === 'worst') return WORST;
  // huge: 1,284 people; the ticket load cycles from none to a handful, a lead every 50
  return Array.from({ length: 1284 }, (_, i) => ({
    name: `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]}`,
    email: `${FIRST[i % FIRST.length].toLowerCase()}.${LAST[Math.floor(i / FIRST.length) % LAST.length].replace(/\s+/g, '').toLowerCase()}${i}@example.com`,
    roles: i % 50 === 0 ? ['CHIEF_MECHANIC' as UserRole] : i % 13 === 0 ? ['ADMIN' as UserRole] : undefined,
    lead: i % 50 === 0,
    sees: i % 50 === 0 ? [i % 3] : undefined,
    home: i % 11 === 0 ? null : i % 3,
    tickets: i % 5 === 0 ? {} : { [OPEN[i % OPEN.length]]: (i % 4) + 1 },
    overdue: i % 7 === 0 ? 1 : 0,
    isActive: i % 97 !== 0,
    deleted: i % 211 === 0,
  }));
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');
const userId = (i: number) => `fixture-u-${pad(i, 4)}`;
const mechanicId = (i: number) => `fixture-m-${pad(i, 4)}`;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const DAY = 24 * 60;

function user(profile: Profile, i: number): TeamMember {
  const roles = profile.roles ?? ['MECHANIC'];
  return {
    id: userId(i),
    name: profile.name,
    email: profile.email,
    picture: null,
    isActive: profile.isActive ?? true,
    deleted: profile.deleted ?? false,
    roles: roles.map((role) => ({ role, system: 'VRMS' as const })),
    temporaryRoles: profile.temporary ? roles : [],
    limited: profile.sees !== undefined,
    garages: profile.sees?.map((g) => GARAGES[g]) ?? [],
    lastActiveAt: profile.activeMin === undefined ? null : ago(profile.activeMin),
    statusChangedAt: profile.statusAt ?? null,
  };
}

function ticketsOf(profile: Profile, i: number): MechanicOpenTicket[] {
  const self = { id: mechanicId(i), name: profile.name };
  const out: MechanicOpenTicket[] = [];
  let n = 0;
  let late = profile.overdue ?? 0;
  for (const status of OPEN) {
    for (let k = 0; k < (profile.tickets?.[status] ?? 0); k++) {
      n++;
      const others = Array.from({ length: profile.sharedWith ?? 0 }, (_, j) => ({
        id: `fixture-m-co-${j}`,
        name: COWORKERS[(j + n) % COWORKERS.length],
      }));
      const overdue = late > 0 && status !== 'PENDING_APPROVAL';
      if (overdue) late--;
      // Late tickets were due 1 to 3 days ago; the rest fall due over the next days, every fifth has none
      const dueAt = overdue ? ago(DAY * (1 + (n % 3))) : n % 5 === 0 ? null : ago(-DAY * (n % 9) - 60);
      const issues = n % 6 === 0 ? 0 : 1 + (n % 4);
      out.push({
        id: `fixture-t-${pad(i, 4)}-${pad(n, 3)}`,
        repairNumber: `REP-20261203-${pad(i * 7 + n, 4)}`,
        repairStatus: status,
        updatedAt: ago(n * 60),
        // Every third ticket carries the longest plate the column holds
        plateNumber: profile.plate && n % 3 === 1 ? profile.plate : `NBC ${pad(1000 + n * 13, 4)}`,
        mechanics: [self, ...others],
        work: issues ? ISSUES[(i + n) % ISSUES.length] : null,
        issueCount: issues,
        vehicleModel: MODELS[n % MODELS.length],
        dueAt,
        overdue,
        garageId: GARAGES[(profile.home ?? n) % GARAGES.length].id,
      });
    }
  }
  // The server's order: overdue first, then due date with none last
  const due = (t: MechanicOpenTicket) => (t.dueAt ? Date.parse(t.dueAt) : Infinity);
  return out.sort((a, b) => Number(b.overdue) - Number(a.overdue) || due(a) - due(b));
}

function openTicketsOf(profile: Profile, i: number): MechanicOpenTickets {
  const tickets = ticketsOf(profile, i);
  const running = tickets.find((t) => t.repairStatus === 'IN_PROGRESS');
  return {
    mechanicId: mechanicId(i),
    elsewhere: profile.elsewhere,
    tickets,
    current:
      running && !profile.hiddenCurrent
        ? { ticketId: running.id, repairNumber: running.repairNumber, plateNumber: running.plateNumber, since: ago(95 + i) }
        : null,
    lastJobDoneAt: profile.lastDoneMin === undefined ? null : ago(profile.lastDoneMin),
  };
}

function workloadOf(profile: Profile, i: number): MechanicWorkload {
  const byStatus = Object.fromEntries(OPEN.map((s) => [s, profile.tickets?.[s] ?? 0])) as Record<string, number>;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return {
    authUserId: userId(i),
    total,
    byStatus,
    elsewhere: profile.elsewhere,
    occupied: byStatus.IN_PROGRESS > 0,
    assignable: isLive(profile),
    garage: profile.home === null || profile.home === undefined ? null : GARAGES[profile.home],
    overdue: ticketsOf(profile, i).filter((t) => t.overdue).length,
    isLead: profile.lead ?? false,
  };
}

function rosterOf(profiles: Profile[]) {
  return profiles.map((p, i) => ({ p, i })).filter(({ p }) => isRoster(p));
}

function pickerOf(profiles: Profile[], mode: DataMode): MechanicOption[] {
  const rows: MechanicOption[] = rosterOf(profiles)
    .filter(({ p }) => isLive(p))
    .map(({ p, i }) => {
      const w = workloadOf(p, i);
      return { id: mechanicId(i), name: p.name, garage: w.garage, isAvailable: w.total === 0, openCount: w.total, busy: w.occupied, email: p.email, authUserId: userId(i) };
    });
  // One mode is a team of one: nobody else to reassign to
  if (mode === 'one') return rows;
  // Co-workers can be reassigned to as well, two of them with exactly the same name
  const co = COWORKERS.map<MechanicOption>((name, j) => ({
    id: `fixture-m-co-${j}`,
    name,
    garage: GARAGES[j % GARAGES.length],
    isAvailable: j % 4 === 0,
    openCount: j % 4,
    busy: j % 5 === 0,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${j}@example.com`,
  }));
  return [...rows, ...co];
}

/** The Users page, its workload and the pickers' list; undefined for any other request. */
export function madeUpUsers(mode: DataMode, url: string): unknown {
  if (mode === 'demo') return undefined;
  const profiles = profilesFor(mode);

  if (url === '/vrms/people') return profiles.map(user);
  if (url === '/vrms/mechanics/workload') return rosterOf(profiles).map(({ p, i }) => workloadOf(p, i));
  if (url === '/vrms/mechanics/available') return pickerOf(profiles, mode);

  const open = /^\/vrms\/mechanics\/(fixture-u-(\d+))\/open-tickets$/.exec(url);
  if (open) {
    const i = Number(open[2]);
    const profile = profiles[i];
    if (!profile || !isRoster(profile)) return { mechanicId: null, tickets: [] } satisfies MechanicOpenTickets;
    return openTicketsOf(profile, i) satisfies MechanicOpenTickets;
  }
  return undefined;
}

/** Saves would send fixture ids to the live API, so the Users page stays read only. */
export function isUsersWrite(method: string | undefined, url: string | undefined) {
  if (!method || method.toLowerCase() === 'get' || !url) return false;
  // Garage saves and Reassign carry fixture ids, so they are refused here instead of reaching the API
  return /^\/vrms\/mechanics\/[^/]+\/release-tickets/.test(url) || /\/fixture-[a-z]+-/.test(url);
}
