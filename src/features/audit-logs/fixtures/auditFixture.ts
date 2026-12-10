import type {
  AuditChoices,
  AuditRowDetail,
  AuditSource,
  AuditSummary,
  AuditTone,
  AuditValue,
} from '../../../lib/api/auditApi';
import type { DeliveryItemDetail, DeliveryKind, DeliveryStatus, DeliveryTarget } from '../../../lib/api/deliveriesApi';
import { addDays } from '../lib/auditQuery';

// Spec 0045, milestone 1: sample data in the shapes of the new routes, so the page can be built
// before them. Days are counted back from today, so Today and Yesterday always hold rows.
// Milestone 3 deletes this folder.

export interface FixtureRow {
  detail: AuditRowDetail;
  /** The `field` filter keys the row matches. */
  fieldKeys: string[];
}

type TruckKey = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';

const TRUCKS: Record<TruckKey, { plate: string; model: string; ticket: string; garage: string }> = {
  a: { plate: 'NCV 3390', model: 'Isuzu Elf NKR', ticket: 'REP-20261204-5EBC', garage: 'Marikina' },
  b: { plate: 'NDG 5821', model: 'Isuzu Forward FVR', ticket: 'REP-20261201-8KQ2', garage: 'Sta. Rosa' },
  c: { plate: 'NHW 4417', model: 'Hino 300', ticket: 'REP-20261207-T3MV', garage: 'Marikina' },
  d: { plate: 'DJT 8840', model: 'Fuso Canter FE71', ticket: 'REP-20261128-P6RW', garage: 'Marikina' },
  e: { plate: 'NRX 5126', model: 'Mitsubishi L300', ticket: 'REP-20261203-H9DN', garage: 'Sta. Rosa' },
  f: { plate: 'NGA 2074', model: 'Hino 500 FM', ticket: 'REP-20261119-W2FC', garage: 'Pulilan' },
  g: { plate: 'NEB 6613', model: 'Isuzu Elf NPR', ticket: 'REP-20261205-J4XK', garage: 'Marikina' },
  h: { plate: 'NFC 9058', model: 'Fuso Fighter FK', ticket: 'REP-20261202-M7TB', garage: 'Pulilan' },
};

const PEOPLE = {
  victor: { name: 'Victor Ramos', role: 'ADMIN', email: 'vrms.admin@welinc.com' },
  teresita: { name: 'Teresita Aquino', role: 'ADMIN', email: 'vrms.admin2@welinc.com' },
  ramon: { name: 'Ramon Villanueva', role: 'CHIEF_MECHANIC', email: 'vrms.chief@welinc.com' },
  nestor: { name: 'Nestor Pineda', role: 'CHIEF_MECHANIC', email: 'vrms.chief3@welinc.com' },
  juan: { name: 'Juan dela Cruz', role: 'MECHANIC', email: 'mech.juan@welinc.com' },
  pedro: { name: 'Pedro Santos', role: 'MECHANIC', email: 'mech.pedro@welinc.com' },
  rommel: { name: 'Rommel Cruz', role: 'MECHANIC', email: 'mech.rommel@welinc.com' },
  isabel: { name: 'Isabel Reyes', role: 'MECHANIC', email: 'mech.isabel@welinc.com' },
};

type Who = keyof typeof PEOPLE | 'SYSTEM' | 'VMMS' | 'BMS';

const isPerson = (who: Who): who is keyof typeof PEOPLE => who in PEOPLE;

function actorOf(who: Who): AuditRowDetail['actor'] {
  if (isPerson(who)) return { source: 'PERSON', id: who, ...PEOPLE[who] };
  const source: AuditSource = who;
  return { source, id: null, name: who === 'SYSTEM' ? 'System' : who, email: null, role: null };
}

const text = (value: string): AuditValue => ({ kind: 'text', value });
const status = (value: string): AuditValue => ({ kind: 'status', value });
const money = (value: string): AuditValue => ({ kind: 'money', value });
const code = (value: string): AuditValue => ({ kind: 'code', value });

type Field = AuditRowDetail['fields'][number];
const field = (label: string, before: AuditValue | null, after: AuditValue | null): Field => ({ label, before, after });
const statusField = (before: string, after: string) => field('Status', status(before), status(after));

const FIELD_KEYS: Record<string, string> = {
  Status: 'status',
  Parts: 'cost',
  Labor: 'cost',
  'Outside shop': 'cost',
  Total: 'cost',
  'Due date': 'due',
  Priority: 'priority',
  Mechanic: 'mechanic',
  Garage: 'garage',
  'Home garage': 'garage',
  Garages: 'garage',
  Issue: 'issue',
  Guide: 'guide',
};

interface Seed {
  ago: number;
  time: string;
  who: Who;
  type: string;
  truck: TruckKey | null;
  title: string;
  lead?: string;
  tone?: AuditTone;
  before?: AuditValue | null;
  after?: AuditValue | null;
  more?: number;
  fields?: Field[];
  note?: string;
  /** A run's rows as [time, text]; the count and title come from them. */
  items?: [string, string][];
  about?: string;
  moved?: { garage: string; ago: number; time: string };
}

const files = (...names: [string, string][]) => names;

const SEEDS: Seed[] = [
  {
    ago: 0, time: '14:21', who: 'juan', type: 'STATUS_CHANGE', truck: 'a', title: 'Status changed', lead: 'Status',
    before: status('IN_PROGRESS'), after: status('FOR_VERIFICATION'), note: 'Road tested, no pull to the left.',
    fields: [statusField('IN_PROGRESS', 'FOR_VERIFICATION')],
  },
  {
    ago: 0, time: '14:20', who: 'ramon', type: 'EXPEDITE_ACCEPTED', truck: 'g', title: 'Expedite accepted',
    after: code('JO-2026-0912'), note: 'BMS gets the Dec 9 return date.',
    fields: [field('Job order', null, code('JO-2026-0912'))],
  },
  {
    ago: 0, time: '14:18', who: 'juan', type: 'ATTACHMENT_ADDED', truck: 'a', title: '3 photos added', tone: 'quiet',
    items: files(['14:17', 'front-left-pads.jpg'], ['14:17', 'front-right-pads.jpg'], ['14:18', 'rotor-runout.jpg']),
  },
  {
    ago: 0, time: '14:09', who: 'juan', type: 'STEP_CHECKED', truck: 'a', title: '9 steps ticked', tone: 'quiet',
    items: [
      ['11:32', 'Chock the wheels and lift the axle'], ['11:41', 'Remove the wheels'], ['11:55', 'Measure pad thickness'],
      ['12:02', 'Check rotors for scoring'], ['13:20', 'Replace front pads'], ['13:34', 'Grease the slide pins'],
      ['13:48', 'Refit the wheels and torque the nuts'], ['14:01', 'Bleed the brakes'], ['14:09', 'Road test'],
    ],
  },
  {
    ago: 0, time: '14:02', who: 'pedro', type: 'STATUS_CHANGE', truck: 'b', title: 'Status changed', lead: 'Status',
    before: status('IN_PROGRESS'), after: status('ON_HOLD'), note: 'Waiting for a new radiator cap from the parts counter.',
    fields: [statusField('IN_PROGRESS', 'ON_HOLD')],
  },
  {
    ago: 0, time: '13:47', who: 'victor', type: 'DELIVERY_RETRIED', truck: 'b', title: 'Message retried',
    after: text('Repair event to VMMS'), fields: [field('Message', null, text('Repair event to VMMS'))],
  },
  {
    ago: 0, time: '13:40', who: 'victor', type: 'STATUS_OVERRIDE', truck: 'b', title: 'Status overridden', tone: 'flag',
    before: status('CLOSED'), after: status('IN_PROGRESS'), fields: [statusField('CLOSED', 'IN_PROGRESS')],
    note: 'Driver reported the temperature climbing again on the way to Calamba. Reopened instead of a new ticket.',
  },
  {
    ago: 0, time: '11:26', who: 'teresita', type: 'COST_UPDATE', truck: 'e', title: 'Costs updated', lead: 'Parts cost',
    before: money('3450.00'), after: money('4850.00'), note: 'Supplier invoice was for the pair, not one unit.',
    fields: [field('Parts', money('3450.00'), money('4850.00')), field('Total', money('5250.00'), money('6650.00'))],
  },
  {
    ago: 0, time: '11:24', who: 'teresita', type: 'UNLOCK', truck: 'e', title: 'Ticket unlocked', tone: 'flag',
    note: 'Fix the parts cost to match the supplier invoice.', fields: [field('Ticket', text('Locked'), text('Unlocked'))],
  },
  {
    ago: 0, time: '11:05', who: 'rommel', type: 'OUTSOURCE_CLOSE_SUBMITTED', truck: 'd', title: 'Shop job closed',
    note: 'Truck is back from the shop, shifts clean in all gears.', fields: [statusField('OUTSOURCED', 'PENDING_APPROVAL')],
  },
  {
    ago: 0, time: '10:48', who: 'isabel', type: 'STATUS_CHANGE', truck: 'g', title: 'Status changed', lead: 'Status',
    before: status('ASSIGNED'), after: status('IN_PROGRESS'), fields: [statusField('ASSIGNED', 'IN_PROGRESS')],
  },
  {
    ago: 0, time: '10:30', who: 'BMS', type: 'EXPEDITE_REQUESTED', truck: 'g', title: 'Expedite requested',
    after: code('JO-2026-0912'), note: 'Truck is booked for a Batangas delivery on Dec 10.',
    fields: [field('Job order', null, code('JO-2026-0912'))],
  },
  {
    ago: 0, time: '10:05', who: 'victor', type: 'GARAGE_CHANGE', truck: 'c', title: 'Ticket garage changed', lead: 'Moved',
    before: text('Pulilan'), after: text('Marikina'), note: 'Pulilan has no free lift until Friday. Marikina takes it today.',
    fields: [
      field('Garage', text('Pulilan'), text('Marikina')),
      field('Mechanic', text('Pedro Santos'), null),
      statusField('ASSIGNED', 'OPEN'),
    ],
    moved: { garage: 'Pulilan', ago: 0, time: '10:05' },
  },
  {
    ago: 0, time: '09:52', who: 'ramon', type: 'ISSUE_REMOVED', truck: 'a', title: 'Issue removed', tone: 'strong',
    after: text('Parking brake cable loose'), note: 'Same problem as issue 1, reported twice.',
    fields: [field('Issue', text('Parking brake cable loose'), null)],
  },
  {
    ago: 0, time: '09:15', who: 'victor', type: 'REPORT_EXPORTED', truck: null, title: 'Report exported',
    after: text('Repair costs'),
    fields: [
      field('Report', null, text('Repair costs')), field('File type', null, text('Excel')),
      field('Filters', null, text('2026-11-01 to 2026-11-30, all garages')), field('Rows', null, text('112')),
    ],
  },
  {
    ago: 0, time: '08:55', who: 'victor', type: 'PERSON_GARAGES_CHANGED', truck: null, title: 'Garages changed',
    lead: 'Nestor Pineda’s garages', after: text('Added Marikina'), about: 'Nestor Pineda',
    note: 'Covers Marikina while Ramon is on leave, Dec 9 to 12.',
    fields: [field('Garages', text('Pulilan'), text('Pulilan, Marikina'))],
  },
  {
    ago: 0, time: '08:40', who: 'nestor', type: 'MECHANIC_ASSIGNED', truck: 'c', title: 'Mechanic assigned',
    after: text('Pedro Santos'), fields: [field('Mechanic', null, text('Pedro Santos')), statusField('OPEN', 'ASSIGNED')],
    moved: { garage: 'Pulilan', ago: 0, time: '10:05' },
  },
  {
    ago: 1, time: '16:55', who: 'nestor', type: 'REFERRAL_OPENED_TICKET', truck: 'c', title: 'Opened from a VMMS referral',
    after: code('WO-20261207-0412'), fields: [field('Referral', null, code('WO-20261207-0412'))],
    moved: { garage: 'Pulilan', ago: 0, time: '10:05' },
  },
  {
    ago: 1, time: '16:20', who: 'victor', type: 'RETIREMENT_REQUESTED', truck: 'f', title: 'Retirement requested',
    note: 'Cracked chassis rail at the fifth cross member. The weld repair costs more than the truck is worth.',
    fields: [field('Retirement', null, text('Waiting for VMMS'))],
    moved: { garage: 'Marikina', ago: 4, time: '10:40' },
  },
  {
    ago: 1, time: '16:20', who: 'victor', type: 'STATUS_CHANGE', truck: 'f', title: 'Status changed', lead: 'Status',
    before: status('FOR_VERIFICATION'), after: status('CLOSED'), note: 'Closed as beyond repair.',
    fields: [statusField('FOR_VERIFICATION', 'CLOSED')], moved: { garage: 'Marikina', ago: 4, time: '10:40' },
  },
  {
    ago: 1, time: '15:32', who: 'ramon', type: 'STATUS_CHANGE', truck: 'b', title: 'Status changed', lead: 'Status',
    before: status('FOR_VERIFICATION'), after: status('CLOSED'), fields: [statusField('FOR_VERIFICATION', 'CLOSED')],
  },
  {
    ago: 1, time: '14:10', who: 'teresita', type: 'DELIVERY_DISMISSED', truck: 'h', title: 'Message dismissed',
    after: text('Repair event to VMMS'), note: 'Ticket was cancelled, VMMS already has the truck as available.',
    fields: [field('Message', null, text('Repair event to VMMS'))],
  },
  {
    ago: 1, time: '11:18', who: 'pedro', type: 'STEP_CHECKED', truck: 'b', title: '6 steps ticked', tone: 'quiet',
    items: [
      ['09:20', 'Drain the coolant'], ['09:44', 'Remove the thermostat housing'], ['10:05', 'Fit the new thermostat'],
      ['10:31', 'Refill and bleed the system'], ['10:52', 'Pressure test'], ['11:18', 'Idle until the fan cuts in'],
    ],
  },
  {
    ago: 1, time: '10:02', who: 'ramon', type: 'TRANSFER_APPROVED', truck: 'g', title: 'Handoff approved',
    before: text('Rommel Cruz'), after: text('Isabel Reyes'), note: 'Rommel is on the Canter until Wednesday.',
    fields: [field('Mechanic', text('Rommel Cruz'), text('Isabel Reyes'))],
  },
  {
    ago: 1, time: '09:25', who: 'ramon', type: 'ATTACHMENT_REMOVED', truck: 'd', title: 'File removed', tone: 'strong',
    after: text('quotation-old.pdf'), fields: [field('File', text('quotation-old.pdf'), null)],
  },
  {
    ago: 1, time: '08:50', who: 'victor', type: 'MECHANIC_GARAGE_CHANGED', truck: null, title: 'Home garage changed',
    lead: 'Carl Santos’s home garage', before: text('Marikina'), after: text('Pulilan'), about: 'Carl Santos',
    fields: [field('Home garage', text('Marikina'), text('Pulilan'))],
  },
  {
    ago: 3, time: '15:40', who: 'ramon', type: 'TICKET_EDITED', truck: 'd', title: 'Ticket edited', lead: 'Due date',
    before: text('2026-12-07'), after: text('2026-12-09'), note: 'Shop is waiting for a synchronizer ring.',
    fields: [field('Due date', text('2026-12-07'), text('2026-12-09'))],
  },
  {
    ago: 3, time: '13:12', who: 'nestor', type: 'STATUS_CHANGE', truck: 'h', title: 'Status changed', lead: 'Status',
    before: status('OPEN'), after: status('CANCELLED'), note: 'Opened for the wrong truck.',
    fields: [statusField('OPEN', 'CANCELLED')],
  },
  { ago: 3, time: '11:08', who: 'ramon', type: 'CREATED', truck: 'g', title: 'Ticket created' },
  {
    ago: 3, time: '10:15', who: 'ramon', type: 'KNOWLEDGE_LINK', truck: 'a', title: 'Guide changed',
    before: text('Brake noise check'), after: text('Front brake pad replacement'),
    fields: [field('Guide', text('Brake noise check'), text('Front brake pad replacement'))],
  },
  {
    ago: 3, time: '09:30', who: 'ramon', type: 'ISSUE_ADDED', truck: 'a', title: 'Issue added',
    after: text('Front pads below 3 mm'), fields: [field('Issue', null, text('Front pads below 3 mm'))],
  },
  {
    ago: 4, time: '16:45', who: 'teresita', type: 'SAVED_REPORT_SHARED', truck: null, title: 'Saved report shared',
    after: text('Marikina monthly close'), fields: [field('Saved report', null, text('Marikina monthly close'))],
  },
  {
    ago: 4, time: '14:05', who: 'ramon', type: 'MECHANIC_ASSIGNED', truck: 'a', title: 'Mechanic assigned',
    after: text('Juan dela Cruz'), fields: [field('Mechanic', null, text('Juan dela Cruz')), statusField('OPEN', 'ASSIGNED')],
  },
  { ago: 4, time: '13:50', who: 'ramon', type: 'CREATED', truck: 'a', title: 'Ticket created' },
  {
    ago: 4, time: '10:40', who: 'nestor', type: 'GARAGE_CHANGE', truck: 'f', title: 'Ticket garage changed', lead: 'Moved',
    before: text('Marikina'), after: text('Pulilan'), fields: [field('Garage', text('Marikina'), text('Pulilan'))],
    moved: { garage: 'Marikina', ago: 4, time: '10:40' },
  },
  {
    ago: 5, time: '10:20', who: 'ramon', type: 'OUTSOURCE_SENT', truck: 'd', title: 'Sent to outside shop',
    after: text('Marikina Transmission Works'), note: 'Gearbox needs a press we do not have.',
    fields: [field('Shop', null, text('Marikina Transmission Works')), statusField('IN_PROGRESS', 'OUTSOURCED')],
  },
  { ago: 6, time: '09:10', who: 'nestor', type: 'CREATED', truck: 'h', title: 'Ticket created' },
  {
    ago: 7, time: '16:10', who: 'SYSTEM', type: 'MECHANIC_UNASSIGNED', truck: 'h', title: 'Mechanic removed',
    after: text('Arnel Perez'), note: 'Account turned off.', fields: [field('Mechanic', text('Arnel Perez'), null)],
  },
  {
    ago: 11, time: '14:12', who: 'VMMS', type: 'RETIREMENT_DECLINED', truck: 'f', title: 'Retirement declined',
    note: 'Ask for a second quotation first.', fields: [field('Retirement', text('Waiting'), text('Declined'))],
    moved: { garage: 'Marikina', ago: 4, time: '10:40' },
  },
  { ago: 19, time: '08:32', who: 'nestor', type: 'CREATED', truck: 'f', title: 'Ticket created' },
];

const at = (day: string, time: string, index = 0) => `${day}T${time}:${String(index % 60).padStart(2, '0')}+08:00`;

/** Newest first, as the list route answers. */
export function fixtureRows(today: string): FixtureRow[] {
  const rows = SEEDS.map((seed, index): FixtureRow => {
    const truck = seed.truck ? TRUCKS[seed.truck] : null;
    const day = addDays(today, -seed.ago);
    const items = (seed.items ?? []).map(([time, label], i) => ({ id: `i${index}-${i}`, at: at(day, time, i), text: label }));
    const summary: AuditSummary = {
      lead: seed.lead ?? seed.title,
      tone: seed.tone ?? 'strong',
      before: seed.before ?? null,
      after: seed.after ?? null,
      more: seed.more ?? 0,
    };
    const fields = seed.fields ?? [];
    return {
      fieldKeys: fields.map((f) => FIELD_KEYS[f.label]).filter(Boolean),
      detail: {
        id: `r${index}`,
        type: seed.type,
        at: at(day, seed.time, 28),
        title: seed.title,
        actor: actorOf(seed.who),
        summary,
        count: items.length || 1,
        ticket: truck && seed.truck ? { id: `ticket-${seed.truck}`, repairNumber: truck.ticket } : null,
        truck: truck && seed.truck ? { id: `truck-${seed.truck}`, plate: truck.plate, model: truck.model } : null,
        garage: truck ? { id: `garage-${truck.garage}`, name: truck.garage } : null,
        note: seed.note ?? null,
        fields,
        items,
        nearby: [],
        about: seed.about ?? null,
        movedFrom: seed.moved
          ? { garage: seed.moved.garage, at: at(addDays(today, -seed.moved.ago), seed.moved.time) }
          : null,
      },
    };
  });
  rows.sort((a, b) => b.detail.at.localeCompare(a.detail.at));
  // On this ticket: up to 2 newer, then older, up to 5 in all with this one
  for (const row of rows) {
    const ticket = row.detail.ticket?.id;
    if (!ticket) continue;
    const same = rows.filter((other) => other.detail.ticket?.id === ticket);
    if (same.length < 2) continue;
    const start = Math.max(0, Math.min(same.indexOf(row) - 2, same.length - 5));
    row.detail.nearby = same.slice(start, start + 5).map(({ detail }) => ({ id: detail.id, at: detail.at, summary: detail.summary }));
  }
  return rows;
}

const WORTH_CHECKING = [
  'STATUS_OVERRIDE', 'UNLOCK', 'ISSUE_REMOVED', 'ATTACHMENT_REMOVED', 'STEP_REMOVED', 'TIME_REMOVED',
  'DELIVERY_DISMISSED', 'RETIREMENT_REQUESTED',
];

const category = (key: string, label: string, types: [string, string][]): AuditChoices['changes'][number] => ({
  category: key,
  label,
  types: types.map(([type, name]) => ({ type, label: name })),
});

export const FIXTURE_CHOICES: AuditChoices = {
  people: Object.entries(PEOPLE)
    .map(([id, person]) => ({ id, name: person.name, role: person.role }))
    .sort((a, b) => a.name.localeCompare(b.name)),
  roles: ['ADMIN', 'CHIEF_MECHANIC', 'MECHANIC'],
  trucks: Object.entries(TRUCKS)
    .map(([key, truck]) => ({ id: `truck-${key}`, plate: truck.plate, model: truck.model }))
    .sort((a, b) => a.plate.localeCompare(b.plate)),
  changes: [
    category('STATUS', 'Status', [
      ['CREATED', 'Ticket created'], ['STATUS_CHANGE', 'Status changed'], ['STATUS_OVERRIDE', 'Status overridden'],
      ['UNLOCK', 'Ticket unlocked'], ['LOCKED', 'Ticket locked again'], ['REFERRAL_OPENED_TICKET', 'Opened from a VMMS referral'],
      ['EXPEDITE_REQUESTED', 'Expedite requested'], ['EXPEDITE_ACCEPTED', 'Expedite accepted'],
      ['RETIREMENT_REQUESTED', 'Retirement requested'], ['RETIREMENT_DECLINED', 'Retirement declined'],
      ['OUTSOURCE_SENT', 'Sent to outside shop'], ['OUTSOURCE_CLOSE_SUBMITTED', 'Shop job closed'],
      ['DELIVERY_RETRIED', 'Message retried'], ['DELIVERY_DISMISSED', 'Message dismissed'],
    ]),
    category('ASSIGNMENT', 'Assignment', [
      ['MECHANIC_ASSIGNED', 'Mechanic assigned'], ['MECHANIC_UNASSIGNED', 'Mechanic removed'],
      ['MECHANIC_GARAGE_CHANGED', 'Home garage changed'], ['PERSON_GARAGES_CHANGED', 'Garages changed'],
      ['TRANSFER_APPROVED', 'Handoff approved'],
    ]),
    category('EDITS', 'Edits', [
      ['TICKET_EDITED', 'Ticket edited'], ['ISSUE_ADDED', 'Issue added'], ['ISSUE_REMOVED', 'Issue removed'],
      ['GARAGE_CHANGE', 'Ticket garage changed'],
    ]),
    category('COSTS', 'Costs', [['COST_UPDATE', 'Costs updated']]),
    category('FILES', 'Files', [['ATTACHMENT_ADDED', 'File added'], ['ATTACHMENT_REMOVED', 'File removed']]),
    category('CHECKLIST', 'Checklist', [
      ['STEP_CHECKED', 'Step ticked'], ['STEP_UNCHECKED', 'Step unticked'], ['STEP_ADDED', 'Step added'],
      ['STEP_REMOVED', 'Step removed'], ['TIME_REMOVED', 'Time removed'],
    ]),
    category('KNOWLEDGE', 'Guides', [['KNOWLEDGE_LINK', 'Guide changed']]),
    category('REPORTS', 'Reports', [['REPORT_EXPORTED', 'Report exported'], ['SAVED_REPORT_SHARED', 'Saved report shared']]),
  ],
  worthChecking: WORTH_CHECKING,
  fields: [
    { key: 'status', label: 'Status' }, { key: 'cost', label: 'Cost (any)' }, { key: 'due', label: 'Due date' },
    { key: 'priority', label: 'Priority' }, { key: 'mechanic', label: 'Mechanic' }, { key: 'garage', label: 'Garage' },
    { key: 'issue', label: 'Issue' }, { key: 'guide', label: 'Guide' },
  ],
};

// Deliveries

interface DeliverySeed {
  ago: number;
  time: string;
  kind: DeliveryKind;
  target: DeliveryTarget;
  truck: TruckKey | null;
  status: DeliveryStatus;
  attempts: number;
  code?: number | null;
  error?: string;
  last?: string;
  next?: string;
  hand?: number;
  held?: boolean;
  reason?: string;
  plate?: string;
  payload?: unknown;
}

const DELIVERIES: DeliverySeed[] = [
  {
    ago: 0, time: '13:40', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'b', status: 'FAILED', attempts: 1, code: 409,
    error: 'INVALID_REPAIR_EVENT', last: '13:47', hand: 1,
    payload: { eventType: 'STATUS_UPDATED', repairStatus: 'IN_PROGRESS' },
  },
  {
    ago: 1, time: '17:30', kind: 'REGISTER_REQUEST', target: 'VMMS', truck: null, plate: 'NKL 7306', status: 'FAILED',
    attempts: 1, code: 404, error: 'NOT_FOUND', payload: { plateNumber: 'NKL 7306', make: 'Isuzu', model: 'Elf NKR' },
  },
  {
    ago: 0, time: '14:20', kind: 'EXPEDITE_ANSWER', target: 'BMS', truck: 'g', status: 'PENDING', attempts: 4, code: 503,
    error: 'SERVICE_UNAVAILABLE', last: '14:24', next: '14:28',
    payload: { jobOrderNumber: 'JO-2026-0912', decision: 'ACCEPTED' },
  },
  {
    ago: 0, time: '14:02', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'b', status: 'PENDING', attempts: 0, held: true,
    payload: { eventType: 'STATUS_UPDATED', repairStatus: 'ON_HOLD' },
  },
  { ago: 0, time: '14:22', kind: 'NOTIFICATION_EMAIL', target: 'EMAIL', truck: 'a', status: 'FAILED', attempts: 3, code: 550 },
  {
    ago: 0, time: '14:21', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'a', status: 'SENT', attempts: 1, code: 200,
    payload: { eventType: 'STATUS_UPDATED', repairStatus: 'FOR_VERIFICATION' },
  },
  {
    ago: 0, time: '14:21', kind: 'REPAIR_UPDATE', target: 'BMS', truck: 'a', status: 'SENT', attempts: 1, code: 200,
    payload: { repairStatusLabel: 'For verification', reason: 'Brakes' },
  },
  { ago: 0, time: '11:05', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'd', status: 'SENT', attempts: 1, code: 200 },
  { ago: 0, time: '10:48', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'g', status: 'SENT', attempts: 2, code: 200 },
  { ago: 1, time: '16:20', kind: 'RETIREMENT_REQUEST', target: 'VMMS', truck: 'f', status: 'SENT', attempts: 1, code: 200 },
  {
    ago: 3, time: '13:12', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'h', status: 'DISMISSED', attempts: 1, code: 409,
    error: 'INVALID_REPAIR_EVENT', reason: 'Ticket was cancelled, VMMS already has the truck as available.',
  },
  { ago: 3, time: '11:08', kind: 'REPAIR_EVENT', target: 'VMMS', truck: 'g', status: 'SENT', attempts: 1, code: 200 },
];

const SECTION: Record<DeliveryStatus, number> = { FAILED: 0, PENDING: 1, SENT: 2, DISMISSED: 2 };

/** In the new list order: failed, pending, then sent and dismissed, each newest first. */
export function fixtureDeliveries(today: string): (DeliveryItemDetail & { garageName: string | null })[] {
  return DELIVERIES.map((seed, index) => {
    const truck = seed.truck ? TRUCKS[seed.truck] : null;
    const day = addDays(today, -seed.ago);
    const createdAt = at(day, seed.time);
    const lastAt = seed.attempts ? at(day, seed.last ?? seed.time) : null;
    return {
      id: `d${index}`,
      createdAt,
      target: seed.target,
      kind: seed.kind,
      status: seed.status,
      attempts: seed.attempts,
      lastStatusCode: seed.code ?? null,
      lastError: seed.error ?? null,
      ticket: truck && seed.truck ? { id: `ticket-${seed.truck}`, repairNumber: truck.ticket } : null,
      referral: null,
      warning: seed.status === 'PENDING' && seed.attempts >= 3,
      truck:
        truck && seed.truck
          ? { id: `truck-${seed.truck}`, plate: truck.plate, model: truck.model }
          : seed.plate
            ? { id: null, plate: seed.plate, model: '' }
            : null,
      waitingBehind: !!seed.held,
      payload: seed.payload ?? {},
      firstAttemptAt: seed.attempts ? createdAt : null,
      lastAttemptAt: lastAt,
      nextAttemptAt: at(day, seed.next ?? seed.time),
      sentAt: seed.status === 'SENT' ? createdAt : null,
      manualRetryCount: seed.hand ?? 0,
      dismissReason: seed.reason ?? null,
      garageName: truck?.garage ?? null,
    };
  }).sort((a, b) => SECTION[a.status] - SECTION[b.status] || b.createdAt.localeCompare(a.createdAt));
}
