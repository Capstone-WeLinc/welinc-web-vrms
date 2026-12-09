// Facade (spec 0047, step 1): boards built on the response shape before the endpoint. Times are relative
// to `now` so ages and the clock read as designed. Step 4 replaces this with the real call.
import type {
  DashboardChart,
  DashboardMyWork,
  DashboardNeedKind,
  DashboardNeedRow,
  DashboardPerson,
  DashboardResponse,
} from '../../../types/dashboard';
import { dayKey } from '../../../lib/utils/format';

export const FIXTURE_NAMES = ['admin', 'admin-garage', 'chief', 'mechanic', 'noclock', 'nothing', 'quiet', 'error', 'none', 'loading'] as const;
export type FixtureName = (typeof FIXTURE_NAMES)[number];

const HOUR = 3_600_000;

function chart(now: number, cameIn: number[], finished: number[]): DashboardChart {
  return {
    days: cameIn.map((value, i) => ({
      day: dayKey(new Date(now - (cameIn.length - 1 - i) * 24 * HOUR)),
      cameIn: value,
      finished: finished[i],
    })),
  };
}

const garageChart = (now: number) =>
  chart(now, [3, 4, 2, 2, 0, 4, 2, 3, 3, 3, 2, 2, 5, 2], [3, 2, 3, 3, 1, 3, 4, 2, 3, 3, 2, 1, 3, 0]);

function rows(now: number, list: [string, string, DashboardNeedKind, string, number][]): DashboardNeedRow[] {
  return list.map(([plate, garageName, kind, text, hoursAgo], i) => ({
    ticketId: kind === 'vmms' && i % 2 === 0 ? null : `fixture-${plate}`,
    referralId: kind === 'vmms' ? `fixture-ref-${plate}` : null,
    plate,
    garageName,
    kind,
    text,
    since: new Date(now - hoursAgo * HOUR).toISOString(),
  }));
}

const ADMIN_NEEDS: [string, string, DashboardNeedKind, string, number][] = [
  ['NDG 5821', 'Sta. Rosa', 'signoff', 'Pedro finished, waiting for sign off', 45],
  ['CUF 2051', 'Pulilan', 'vmms', 'VMMS found a fuel problem', 30],
  ['NPT 4471', 'Pulilan', 'bms', 'BMS needs it by Wed', 27],
  ['NTW 6685', 'Sta. Rosa', 'quote', 'Shop quote ₱12,750.00 to approve', 26],
  ['NGA 2074', 'Pulilan', 'costs', 'Costs to add before sign off', 18],
  ['NSC 2219', 'Pulilan', 'quote', 'Shop quote ₱18,400.00 to approve', 5],
  ['NHW 4417', 'Sta. Rosa', 'noMechanic', 'No mechanic, came in 2 h ago', 2],
  ['NKD 7702', 'Marikina', 'noMechanic', 'No mechanic, came in 1 h ago', 1],
];

const CHIEF_NEEDS: [string, string, DashboardNeedKind, string, number][] = [
  ['DJT 8840', 'Sta. Rosa', 'late', 'Late, no word from the shop', 74],
  ['NDG 5821', 'Sta. Rosa', 'signoff', 'Pedro finished, ready to sign off', 28],
  ['NCV 3390', 'Sta. Rosa', 'signoff', 'Juan finished, ready to sign off', 20],
  ['NQA 5507', 'Sta. Rosa', 'bms', 'BMS needs it by Thu', 3],
  ['NHW 4417', 'Sta. Rosa', 'noMechanic', 'Moved here from Pulilan, no mechanic', 2],
  ['NEB 6613', 'Sta. Rosa', 'handoff', 'Arvin wants to hand it off', 2],
  ['NPD 4092', 'Sta. Rosa', 'vmms', 'VMMS found a brake problem', 1],
  ['NRX 5126', 'Sta. Rosa', 'signoff', 'Isabel finished, ready to sign off', 1],
];

function person(name: string, state: DashboardPerson['state'], extra: Partial<DashboardPerson> = {}): DashboardPerson {
  const id = name.toLowerCase().replace(/\W+/g, '-');
  return {
    userId: `user-${id}`,
    mechanicId: `mechanic-${id}`,
    name,
    initials: name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    fromGarage: null,
    you: false,
    state,
    onPlate: null,
    more: 0,
    trucks: state === 'free' ? 0 : 1,
    ...extra,
  };
}

const TEAM: DashboardPerson[] = [
  person('Juan dela Cruz', 'on', { onPlate: 'NBT 6340' }),
  person('Liza Manalo', 'on', { onPlate: 'NAV 1185' }),
  person('Pedro Santos', 'on', { onPlate: 'NJS 3326' }),
  person('Rommel Cruz', 'on', { onPlate: 'NCK 2958', fromGarage: 'Pulilan' }),
  person('Ramon Villanueva', 'on', { onPlate: 'NLM 9164', more: 1, you: true, trucks: 2 }),
  person('Arvin Mercado', 'trucks'),
  person('Isabel Reyes', 'trucks'),
  person('Dennis Ocampo', 'free'),
  person('Noel Bautista', 'free'),
];

const truck = (plate: string, model: string) => ({ ticketId: `fixture-${plate}`, plate, model });

function myWork(now: number): DashboardMyWork {
  const at = (hours: number) => new Date(now + hours * HOUR).toISOString();
  const monday = Date.parse(`${dayKey(new Date(now))}T09:00:00+08:00`) - ((new Date(now).getDay() + 6) % 7) * 24 * HOUR;
  const weekDays = [462, 102, 0, 0, 0, 0];
  return {
    onNow: {
      ...truck('NBT 6340', 'Isuzu Elf NKR'),
      issue: 'Oil leak under the engine',
      dueAt: at(1),
      stepsDone: 3,
      stepsTotal: 7,
      startedAt: at(-1.7),
      sentBack: false,
    },
    otherTrucks: {
      open: [
        { ...truck('NKP 6610', 'Isuzu Elf NKR'), group: 'sentBack', reason: 'Still soft after bleeding. Check the master cylinder.', steps: 3, dueAt: at(24) },
        { ...truck('NRB 2741', 'Mitsubishi L300'), group: 'notStarted', reason: null, steps: 4, dueAt: at(54) },
      ],
      withChief: [{ ...truck('NCV 3390', 'Isuzu Elf NKR'), since: at(-20) }],
      signedOff: [
        { ...truck('NJE 4410', 'Hino 300'), issue: 'Battery not holding charge', closedAt: at(-1) },
        { ...truck('NMA 3317', 'Mitsubishi L300'), issue: 'Fan belt squeal', closedAt: new Date(monday).toISOString() },
        { ...truck('NTC 9082', 'Isuzu Elf NKR'), issue: 'Tail light out', closedAt: new Date(monday).toISOString() },
      ],
      signedOffMore: 0,
      monthCount: 11,
    },
    week: {
      totalMinutes: weekDays.reduce((a, b) => a + b, 0),
      days: weekDays.map((minutes, i) => ({ day: dayKey(new Date(monday + i * 24 * HOUR)), minutes })),
    },
    guides: [
      { id: 'g1', title: 'Find an engine oil leak', plate: 'NBT 6340', used: 41 },
      { id: 'g2', title: 'Bleed the brakes on an Elf NKR', plate: 'NKP 6610', used: 27 },
      { id: 'g3', title: 'Check a brake master cylinder', plate: 'NKP 6610', used: 19 },
      { id: 'g4', title: 'Replace wiper blades and arms', plate: 'NRB 2741', used: 15 },
    ],
    appUrl: 'https://github.com/Capstone-WeLinc/welinc-mobile-vrms_vmms/releases/latest',
  };
}

function admin(now: number): DashboardResponse {
  return {
    generatedAt: new Date(now).toISOString(),
    garage: null,
    sections: {
      pulse: {
        mode: 'garages',
        total: 19,
        garages: [
          {
            id: 'sta-rosa', name: 'Sta. Rosa', free: 2, size: 8,
            parts: { late: 3, waiting: 2, working: 7, signoff: 2 },
            breakdown: { noMechanic: 1, notStarted: 1, inRepair: 4, onHold: 1, outside: 2 },
            oldestSignoffAt: new Date(now - 45 * HOUR).toISOString(),
          },
          {
            id: 'marikina', name: 'Marikina', free: 4, size: 4,
            parts: { late: 0, waiting: 1, working: 0, signoff: 0 },
            breakdown: { noMechanic: 1, notStarted: 0, inRepair: 0, onHold: 0, outside: 0 },
            oldestSignoffAt: null,
          },
          {
            id: 'pulilan', name: 'Pulilan', free: 1, size: 4,
            parts: { late: 0, waiting: 1, working: 2, signoff: 1 },
            breakdown: { noMechanic: 0, notStarted: 1, inRepair: 2, onHold: 0, outside: 0 },
            oldestSignoffAt: new Date(now - 18 * HOUR).toISOString(),
          },
        ],
      },
      chart: chart(now, [6, 5, 4, 4, 0, 7, 4, 5, 4, 4, 3, 4, 6, 5], [5, 5, 4, 4, 2, 6, 6, 4, 4, 5, 3, 2, 5, 0]),
      needYou: { total: ADMIN_NEEDS.length, rows: rows(now, ADMIN_NEEDS) },
    },
  };
}

function garageBoard(now: number, needs: typeof CHIEF_NEEDS): DashboardResponse {
  return {
    generatedAt: new Date(now).toISOString(),
    garage: { id: 'sta-rosa', name: 'Sta. Rosa' },
    sections: {
      pulse: {
        mode: 'garage',
        total: 14,
        late: 3,
        parts: { noMechanic: 1, notStarted: 1, inRepair: 6, onHold: 1, signoff: 3, outside: 2 },
        yours: ['noMechanic', 'signoff'],
      },
      chart: garageChart(now),
      needYou: { total: needs.length, rows: rows(now, needs) },
      team: { people: TEAM },
    },
  };
}

function mechanic(now: number, change: (work: DashboardMyWork) => DashboardMyWork = (work) => work): DashboardResponse {
  return { generatedAt: new Date(now).toISOString(), garage: null, sections: { myWork: change(myWork(now)) } };
}

/** `loading` has no response; the page shows skeletons. */
export function dashboardFixture(name: FixtureName, now: number): DashboardResponse | null {
  switch (name) {
    case 'admin':
      return admin(now);
    case 'admin-garage':
      // An Admin who picked a garage: sign offs show only after the wait, and nothing is "late at the shop"
      return garageBoard(now, ADMIN_NEEDS.filter((row) => row[1] === 'Sta. Rosa'));
    case 'chief':
      return garageBoard(now, CHIEF_NEEDS);
    case 'mechanic':
      return mechanic(now);
    case 'noclock':
      return mechanic(now, (work) => ({ ...work, onNow: work.onNow && { ...work.onNow, startedAt: null } }));
    case 'nothing':
      return mechanic(now, (work) => ({
        ...work,
        onNow: null,
        otherTrucks: { ...work.otherTrucks, open: [], withChief: [] },
        guides: [],
      }));
    case 'quiet': {
      const response = admin(now);
      return { ...response, sections: { ...response.sections, needYou: { total: 0, rows: [] } } };
    }
    case 'error':
      return {
        ...garageBoard(now, CHIEF_NEEDS),
        sections: { pulse: { error: true }, chart: { error: true }, needYou: { error: true }, team: { error: true } },
      };
    case 'none':
      return { generatedAt: new Date(now).toISOString(), garage: null, sections: {} };
    case 'loading':
      return null;
  }
}
