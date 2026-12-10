import type { UpcomingTrip, UpcomingTrips } from '../../../lib/api/expediteApi';
import type { EntryOption, IssueCategory } from '../../../lib/api/knowledgeApi';
import type { ReferralDetail } from '../../../lib/api/referralsApi';
import type { DriverOption, GarageOption, LookupOption } from '../../../lib/api/vrmsConfigApi';
import { formatIsoDate } from '../../../lib/utils/format';
import { rootCausesFor } from '../../../lib/repairOptions';
import type {
  GuideMatchItem,
  NewTicketAssignee,
  NewTicketOptions,
  NewTicketTruck,
  NewTicketTruckTrip,
  NewTicketVehicleSummary,
} from './types';

// Test data for the new ticket form, shaped like VRMS spec 0048's API table and anchored relative to `now` so dates
// ("Today", "Tomorrow", "16 days ago") always read naturally whenever the page is opened.

const DAY_MS = 86_400_000;

function manilaDayOffset(now: Date, days: number): string {
  return formatIsoDate(new Date(now.getTime() + days * DAY_MS));
}

function manilaIso(now: Date, days: number, timeHm: string): string {
  return new Date(`${manilaDayOffset(now, days)}T${timeHm}:00+08:00`).toISOString();
}

export interface NewTicketFixtureBundle {
  options: NewTicketOptions;
  garages: GarageOption[];
  trucks: NewTicketTruck[];
  tripsByVehicleId: Record<string, NewTicketTruckTrip>;
  schedulesByVehicleId: Record<string, UpcomingTrips>;
  summariesByVehicleId: Record<string, NewTicketVehicleSummary>;
  assigneesByGarageId: Record<string, NewTicketAssignee[]>;
  categories: IssueCategory[];
  entries: EntryOption[];
  guideRootCauses: Record<string, string>;
  drivers: DriverOption[];
  corporations: LookupOption[];
  referrals: Record<string, ReferralDetail>;
}

const GARAGES: GarageOption[] = [
  { id: 'g-marikina', name: 'Marikina' },
  { id: 'g-starosa', name: 'Sta. Rosa' },
  { id: 'g-valenzuela', name: 'Valenzuela' },
];

const CORPORATIONS: LookupOption[] = [
  { id: 'corp-san-miguel', name: 'San Miguel Distribution' },
  { id: 'corp-metro-cargo', name: 'Metro Cargo Logistics' },
  { id: 'corp-luzon-fresh', name: 'Luzon Fresh Cold Chain' },
  { id: 'corp-pacific-hauling', name: 'Pacific Hauling Corp.' },
];

const DRIVERS: DriverOption[] = [
  { id: 'drv-ar', name: 'Arnel Bautista', licenseNumber: 'N02-18-341209' },
  { id: 'drv-no', name: 'Noel Villareal', licenseNumber: 'N04-16-882410' },
  { id: 'drv-da', name: 'Danilo Soriano', licenseNumber: 'N01-19-550123' },
  { id: 'drv-ro', name: 'Ramon Pascual', licenseNumber: 'N03-17-229841' },
  { id: 'drv-ed', name: 'Edgar Aquino', licenseNumber: 'N02-20-614302' },
  { id: 'drv-re', name: 'Reynaldo Navarro', licenseNumber: 'N05-15-994120' },
];

const CATEGORIES: IssueCategory[] = [
  { id: 'cat-brakes', name: 'Brakes', description: 'Pads, rotors, drums and hydraulic lines', fixHours: 6, isActive: true, sortOrder: 1, entryCount: 3, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-electrical', name: 'Electrical', description: 'Battery, alternator, starter and lighting', fixHours: 8, isActive: true, sortOrder: 2, entryCount: 3, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-engine', name: 'Engine', description: 'Fuel, oil, belts and combustion', fixHours: 48, isActive: true, sortOrder: 3, entryCount: 2, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-cooling', name: 'Cooling', description: 'Radiator, water pump, hoses and thermostat', fixHours: 8, isActive: true, sortOrder: 4, entryCount: 1, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-transmission', name: 'Transmission and clutch', description: 'Clutch disc, pressure plate and gearbox', fixHours: 24, isActive: true, sortOrder: 5, entryCount: 1, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-suspension', name: 'Suspension and steering', description: 'Shocks, leaf springs and wheel alignment', fixHours: 12, isActive: true, sortOrder: 6, entryCount: 1, updatedAt: '2026-11-01T00:00:00.000Z' },
  { id: 'cat-general', name: 'General', description: 'Routine service and body items', fixHours: 4, isActive: true, sortOrder: 7, entryCount: 1, updatedAt: '2026-11-01T00:00:00.000Z' },
];

const ENTRIES: EntryOption[] = [
  {
    id: 'kb-brake-pads',
    name: 'Brake pad replacement',
    categoryId: 'cat-brakes',
    categoryName: 'Brakes',
    symptoms: 'brakes squeal pedal feels soft worn pads grinding stopping distance loaded',
    suggestedPriority: 'HIGH',
    descriptionTemplate: 'Brake pads worn and squealing under load',
    estimatedHours: 5,
    seenCount: 14,
    typicalHours: 4.5,
  },
  {
    id: 'kb-brake-rotors',
    name: 'Brake rotor resurfacing',
    categoryId: 'cat-brakes',
    categoryName: 'Brakes',
    symptoms: 'brake pedal vibration steering shakes braking squeal scored rotors drums',
    suggestedPriority: 'MEDIUM',
    descriptionTemplate: 'Brake vibration when slowing down',
    estimatedHours: 3,
    seenCount: 8,
    typicalHours: null,
  },
  {
    id: 'kb-brake-fluid',
    name: 'Brake fluid flush',
    categoryId: 'cat-brakes',
    categoryName: 'Brakes',
    symptoms: 'spongy soft brake pedal air in brake lines low fluid leak',
    suggestedPriority: 'HIGH',
    descriptionTemplate: 'Spongy brake pedal, needs brake fluid bleed',
    estimatedHours: 2.5,
    seenCount: 6,
    typicalHours: 2,
  },
  {
    id: 'kb-headlight-wiring',
    name: 'Headlight wiring repair',
    categoryId: 'cat-electrical',
    categoryName: 'Electrical',
    symptoms: 'headlight flickers rough roads dim beam loose connector harness lights fault',
    suggestedPriority: 'MEDIUM',
    descriptionTemplate: 'Headlight flickers on rough roads',
    estimatedHours: 2.5,
    seenCount: 9,
    typicalHours: 2.5,
  },
  {
    id: 'kb-alternator',
    name: 'Alternator replacement',
    categoryId: 'cat-electrical',
    categoryName: 'Electrical',
    symptoms: 'battery warning light not charging weak battery stalls electrical voltage drop',
    suggestedPriority: 'HIGH',
    descriptionTemplate: 'Alternator not charging battery',
    estimatedHours: 4,
    seenCount: 11,
    typicalHours: 3.5,
  },
  {
    id: 'kb-starter-relay',
    name: 'Starter relay and solenoid check',
    categoryId: 'cat-electrical',
    categoryName: 'Electrical',
    symptoms: 'hard starting clicking noise no crank starter motor fuse relay',
    suggestedPriority: 'HIGH',
    descriptionTemplate: 'Engine clicks and refuses to crank',
    estimatedHours: 2,
    seenCount: 5,
    typicalHours: null,
  },
  {
    id: 'kb-clutch',
    name: 'Clutch disc and pressure plate replacement',
    categoryId: 'cat-transmission',
    categoryName: 'Transmission and clutch',
    symptoms: 'clutch slipping hard shifting burning smell high rpm climbing gears',
    suggestedPriority: 'HIGH',
    descriptionTemplate: 'Clutch slipping on uphill loads',
    estimatedHours: 10,
    seenCount: 9,
    typicalHours: 8,
  },
  {
    id: 'kb-overheat',
    name: 'Radiator flush and thermostat replacement',
    categoryId: 'cat-cooling',
    categoryName: 'Cooling',
    symptoms: 'overheating on climbs temperature gauge high coolant leak radiator cap steam',
    suggestedPriority: 'CRITICAL',
    descriptionTemplate: 'Engine overheats on long climbs',
    estimatedHours: 6,
    seenCount: 7,
    typicalHours: 5.5,
  },
  {
    id: 'kb-shocks',
    name: 'Front shock absorber replacement',
    categoryId: 'cat-suspension',
    categoryName: 'Suspension and steering',
    symptoms: 'bouncing clunking front end rough ride worn shock absorbers bushings',
    suggestedPriority: 'MEDIUM',
    descriptionTemplate: 'Clunking noise from front suspension',
    estimatedHours: 4,
    seenCount: 5,
    typicalHours: 3.5,
  },
  {
    id: 'kb-oil-service',
    name: 'Oil and filter service',
    categoryId: 'cat-general',
    categoryName: 'General',
    symptoms: 'routine oil change filter maintenance dark oil service interval',
    suggestedPriority: 'LOW',
    descriptionTemplate: 'Scheduled engine oil and filter service',
    estimatedHours: 2,
    seenCount: 18,
    typicalHours: 1.5,
  },
];

const GUIDE_ROOT_CAUSES: Record<string, string> = {
  'kb-brake-pads': 'Worn pads or shoes',
  'kb-brake-rotors': 'Warped or scored rotors or drums',
  'kb-brake-fluid': 'Air in the brake lines',
  'kb-headlight-wiring': 'Lights fault',
  'kb-alternator': 'Alternator not charging',
  'kb-starter-relay': 'Blown fuse or relay',
  'kb-clutch': 'Worn clutch',
  'kb-overheat': 'Overheating',
  'kb-shocks': 'Worn shock absorbers',
  'kb-oil-service': 'Wear and tear',
};

export function rootCauseForGuide(guideId: string, categoryName: string): string {
  const mapped = GUIDE_ROOT_CAUSES[guideId];
  if (mapped) return mapped;
  return rootCausesFor(categoryName)[0] ?? 'Wear and tear';
}

export function buildNewTicketFixtures(now: Date): NewTicketFixtureBundle {
  const marikina = GARAGES[0];
  const staRosa = GARAGES[1];
  const valenzuela = GARAGES[2];

  const options: NewTicketOptions = {
    priorityHours: { CRITICAL: 8, HIGH: 24, MEDIUM: 72, LOW: 168 },
    maxIssueHours: 2160,
    shiftEnd: 18 * 60, // 18:00 Asia/Manila
    canSetDueDate: true,
    canAssign: true,
  };

  const trucks: NewTicketTruck[] = [
    {
      id: 'veh-ncv-3390',
      plateNumber: 'NCV 3390',
      make: 'Isuzu',
      model: 'Elf NKR',
      homeGarage: marikina,
      lastOdometer: 148220,
      openTicket: null,
    },
    {
      id: 'veh-nkw-2614',
      plateNumber: 'NKW 2614',
      make: 'Hino',
      model: '300 Dutro',
      homeGarage: marikina,
      lastOdometer: 212905,
      openTicket: null,
    },
    {
      id: 'veh-ntr-7742',
      plateNumber: 'NTR 7742',
      make: 'Mitsubishi Fuso',
      model: 'Canter FE71',
      homeGarage: marikina,
      lastOdometer: 96410,
      openTicket: null,
    },
    {
      id: 'veh-nlb-3058',
      plateNumber: 'NLB 3058',
      make: 'Isuzu',
      model: 'Forward FRR wing van',
      homeGarage: marikina,
      lastOdometer: 301776,
      openTicket: null,
    },
    {
      id: 'veh-dmp-4471',
      plateNumber: 'DMP 4471',
      make: 'Mitsubishi',
      model: 'L300 FB',
      homeGarage: marikina,
      lastOdometer: 64312,
      openTicket: null,
    },
    {
      id: 'veh-ndg-5821',
      plateNumber: 'NDG 5821',
      make: 'Isuzu',
      model: 'Elf NKR',
      homeGarage: marikina,
      lastOdometer: 164910,
      openTicket: {
        id: 'tkt-ndg-5821',
        repairNumber: 'REP-20261127-5EBC',
        repairStatus: 'IN_PROGRESS',
      },
    },
    {
      id: 'veh-neb-7306',
      plateNumber: 'NEB 7306',
      make: 'Mitsubishi',
      model: 'L300 FB',
      homeGarage: marikina,
      lastOdometer: 78450,
      openTicket: {
        id: 'tkt-neb-7306',
        repairNumber: 'REP-20261201-NE7B',
        repairStatus: 'OPEN',
      },
    },
    // Sta. Rosa trucks
    {
      id: 'veh-nsr-6150',
      plateNumber: 'NSR 6150',
      make: 'Mitsubishi Fuso',
      model: 'Canter FE71',
      homeGarage: staRosa,
      lastOdometer: 174530,
      openTicket: null,
    },
    {
      id: 'veh-nsr-4420',
      plateNumber: 'NSR 4420',
      make: 'Hino',
      model: '300 Dutro',
      homeGarage: staRosa,
      lastOdometer: 118900,
      openTicket: null,
    },
    // Valenzuela trucks
    {
      id: 'veh-nvz-8104',
      plateNumber: 'NVZ 8104',
      make: 'Mitsubishi',
      model: 'L300 FB',
      homeGarage: valenzuela,
      lastOdometer: 82140,
      openTicket: null,
    },
    {
      id: 'veh-nbq-1175',
      plateNumber: 'NBQ 1175',
      make: 'Isuzu',
      model: 'Forward FRR',
      homeGarage: valenzuela,
      lastOdometer: 254100,
      openTicket: {
        id: 'tkt-nbq-1175',
        repairNumber: 'REP-20261203-9K2M',
        repairStatus: 'ON_HOLD',
      },
    },
  ];

  const makeTrip = (booking: string, jo: string, dayOffset: number, time: string | null): UpcomingTrip => ({
    bookingNumber: booking,
    jobOrderNumber: jo,
    serviceDate: manilaDayOffset(now, dayOffset),
    dispatchTime: time,
    status: 'CONFIRMED',
  });

  const ncvTrips = [
    makeTrip('BK-2026-4410', 'JO-8812', 1, '14:00'),
    makeTrip('BK-2026-4419', 'JO-8835', 2, '08:30'),
    makeTrip('BK-2026-4428', 'JO-8861', 4, '06:00'),
  ];
  const nkwTrips = [makeTrip('BK-2026-4402', 'JO-8790', 0, '16:00')];
  const nlbTrips = [makeTrip('BK-2026-4422', 'JO-8840', 2, '05:30')];
  const nsrTrips = [
    makeTrip('BK-2026-4411', 'JO-8815', 1, '07:00'),
    makeTrip('BK-2026-4430', 'JO-8869', 3, '13:00'),
  ];

  const tripsByVehicleId: Record<string, NewTicketTruckTrip> = {
    'veh-ncv-3390': { vehicleId: 'veh-ncv-3390', available: true, next: ncvTrips[0], countThisWeek: 3 },
    'veh-nkw-2614': { vehicleId: 'veh-nkw-2614', available: true, next: nkwTrips[0], countThisWeek: 1 },
    'veh-ntr-7742': { vehicleId: 'veh-ntr-7742', available: true, next: null, countThisWeek: 0 },
    'veh-nlb-3058': { vehicleId: 'veh-nlb-3058', available: true, next: nlbTrips[0], countThisWeek: 1 },
    'veh-dmp-4471': { vehicleId: 'veh-dmp-4471', available: true, next: null, countThisWeek: 0 },
    'veh-ndg-5821': { vehicleId: 'veh-ndg-5821', available: true, next: null, countThisWeek: 0 },
    'veh-neb-7306': { vehicleId: 'veh-neb-7306', available: true, next: null, countThisWeek: 0 },
    'veh-nsr-6150': { vehicleId: 'veh-nsr-6150', available: true, next: nsrTrips[0], countThisWeek: 2 },
    // Demonstrates AC-2: BMS unavailable for one truck without blocking the truck list
    'veh-nsr-4420': { vehicleId: 'veh-nsr-4420', available: false, next: null, countThisWeek: 0 },
    'veh-nvz-8104': { vehicleId: 'veh-nvz-8104', available: true, next: null, countThisWeek: 0 },
    'veh-nbq-1175': { vehicleId: 'veh-nbq-1175', available: true, next: null, countThisWeek: 0 },
  };

  const schedulesByVehicleId: Record<string, UpcomingTrips> = {
    'veh-ncv-3390': { available: true, items: ncvTrips },
    'veh-nkw-2614': { available: true, items: nkwTrips },
    'veh-ntr-7742': { available: true, items: [] },
    'veh-nlb-3058': { available: true, items: nlbTrips },
    'veh-dmp-4471': { available: true, items: [] },
    'veh-ndg-5821': { available: true, items: [] },
    'veh-neb-7306': { available: true, items: [] },
    'veh-nsr-6150': { available: true, items: nsrTrips },
    'veh-nsr-4420': { available: false },
    'veh-nvz-8104': { available: true, items: [] },
    'veh-nbq-1175': { available: true, items: [] },
  };

  const elfCommon = [
    { knowledgeEntryId: 'kb-brake-pads', name: 'Brake pads worn', categoryId: 'cat-brakes', count: 14 },
    { knowledgeEntryId: 'kb-clutch', name: 'Clutch slipping', categoryId: 'cat-transmission', count: 9 },
    { knowledgeEntryId: 'kb-headlight-wiring', name: 'Headlight flicker', categoryId: 'cat-electrical', count: 6 },
    { knowledgeEntryId: 'kb-overheat', name: 'Overheating on climbs', categoryId: 'cat-cooling', count: 5 },
  ];

  const canterCommon = [
    { knowledgeEntryId: 'kb-alternator', name: 'Alternator not charging', categoryId: 'cat-electrical', count: 8 },
    { knowledgeEntryId: 'kb-brake-pads', name: 'Brake pads worn', categoryId: 'cat-brakes', count: 6 },
    { knowledgeEntryId: 'kb-shocks', name: 'Front shock absorbers', categoryId: 'cat-suspension', count: 3 },
  ];

  const summariesByVehicleId: Record<string, NewTicketVehicleSummary> = {
    'veh-ncv-3390': {
      id: 'veh-ncv-3390',
      plateNumber: 'NCV 3390',
      model: 'Isuzu Elf NKR',
      status: 'AVAILABLE',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 148220,
      vmmsOdometer: 148220,
      lastRepairAt: manilaIso(now, -16, '15:20'),
      lastDriver: { id: 'drv-ar', name: 'Arnel Bautista', licenseNumber: 'N02-18-341209' },
      openTicket: null,
      recentRepairs: [
        {
          closedAt: manilaIso(now, -16, '15:20'),
          repairNumber: 'REP-20261124-B3KD',
          work: 'Brake pad replacement',
          categoryIds: ['cat-brakes'],
          mechanics: ['Isabel Reyes'],
        },
        {
          closedAt: manilaIso(now, -63, '11:45'),
          repairNumber: 'REP-20261008-PM4A',
          work: 'Oil and filter service',
          categoryIds: ['cat-general'],
          mechanics: ['Paolo Mendoza'],
        },
        {
          closedAt: manilaIso(now, -111, '14:10'),
          repairNumber: 'REP-20260821-CS91',
          work: 'Starter motor repair',
          categoryIds: ['cat-electrical'],
          mechanics: ['Carl Santos'],
        },
        {
          closedAt: manilaIso(now, -210, '16:00'),
          repairNumber: 'REP-20260514-NC14',
          work: 'Brake fluid flush',
          categoryIds: ['cat-brakes'],
          mechanics: ['Juan dela Cruz'],
        },
      ],
      commonIssues: elfCommon,
      recurringIssues: [
        {
          categoryId: 'cat-brakes',
          categoryName: 'Brakes',
          count: 2,
          lastRepairNumber: 'REP-20261124-B3KD',
          lastClosedAt: manilaIso(now, -16, '15:20'),
          lastTicketId: 'tkt-prev-b3kd',
          lastMechanics: [{ id: 'mech-ir', name: 'Isabel Reyes' }],
        },
      ],
      repeatWindowDays: 30,
    },
    'veh-nkw-2614': {
      id: 'veh-nkw-2614',
      plateNumber: 'NKW 2614',
      model: 'Hino 300 Dutro',
      status: 'AVAILABLE',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 212905,
      vmmsOdometer: 212905,
      lastRepairAt: manilaIso(now, -7, '14:00'),
      lastDriver: { id: 'drv-da', name: 'Danilo Soriano', licenseNumber: 'N01-19-550123' },
      openTicket: null,
      recentRepairs: [
        {
          closedAt: manilaIso(now, -7, '14:00'),
          repairNumber: 'REP-20261203-HW12',
          work: 'Headlight wiring repair',
          categoryIds: ['cat-electrical'],
          mechanics: ['Paolo Mendoza'],
        },
      ],
      commonIssues: [
        { knowledgeEntryId: 'kb-brake-rotors', name: 'Brake rotor resurfacing', categoryId: 'cat-brakes', count: 5 },
        { knowledgeEntryId: 'kb-headlight-wiring', name: 'Headlight wiring repair', categoryId: 'cat-electrical', count: 4 },
      ],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-ntr-7742': {
      id: 'veh-ntr-7742',
      plateNumber: 'NTR 7742',
      model: 'Mitsubishi Fuso Canter FE71',
      status: 'AVAILABLE',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 96410,
      vmmsOdometer: 96410,
      lastRepairAt: manilaIso(now, -21, '13:30'),
      lastDriver: { id: 'drv-ro', name: 'Ramon Pascual', licenseNumber: 'N03-17-229841' },
      openTicket: null,
      recentRepairs: [
        {
          closedAt: manilaIso(now, -21, '13:30'),
          repairNumber: 'REP-20261119-NT77',
          work: 'Brake pad replacement',
          categoryIds: ['cat-brakes'],
          mechanics: ['Paolo Mendoza'],
        },
      ],
      commonIssues: canterCommon,
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-nlb-3058': {
      id: 'veh-nlb-3058',
      plateNumber: 'NLB 3058',
      model: 'Isuzu Forward FRR wing van',
      status: 'AVAILABLE',
      type: { id: 'vt-medium', name: 'Medium truck' },
      lastOdometer: 301776,
      vmmsOdometer: 301776,
      lastRepairAt: manilaIso(now, -14, '16:10'),
      lastDriver: { id: 'drv-ed', name: 'Edgar Aquino', licenseNumber: 'N02-20-614302' },
      openTicket: null,
      recentRepairs: [
        {
          closedAt: manilaIso(now, -14, '16:10'),
          repairNumber: 'REP-20261126-NL30',
          work: 'Alternator belt replacement',
          categoryIds: ['cat-electrical'],
          mechanics: ['Paolo Mendoza'],
        },
      ],
      commonIssues: [
        { knowledgeEntryId: 'kb-clutch', name: 'Clutch slipping', categoryId: 'cat-transmission', count: 4 },
        { knowledgeEntryId: 'kb-overheat', name: 'Overheating on climbs', categoryId: 'cat-cooling', count: 3 },
      ],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-dmp-4471': {
      id: 'veh-dmp-4471',
      plateNumber: 'DMP 4471',
      model: 'Mitsubishi L300 FB',
      status: 'AVAILABLE',
      type: { id: 'vt-van', name: 'Closed van' },
      lastOdometer: 64312,
      vmmsOdometer: 64312,
      lastRepairAt: null,
      lastDriver: { id: 'drv-re', name: 'Reynaldo Navarro', licenseNumber: 'N05-15-994120' },
      openTicket: null,
      recentRepairs: [],
      commonIssues: [],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-ndg-5821': {
      id: 'veh-ndg-5821',
      plateNumber: 'NDG 5821',
      model: 'Isuzu Elf NKR',
      status: 'UNDER_REPAIR',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 164910,
      vmmsOdometer: 164910,
      lastRepairAt: manilaIso(now, -40, '10:00'),
      lastDriver: { id: 'drv-ar', name: 'Arnel Bautista', licenseNumber: 'N02-18-341209' },
      openTicket: {
        id: 'tkt-ndg-5821',
        repairNumber: 'REP-20261127-5EBC',
        repairStatus: 'IN_PROGRESS',
        priority: 'HIGH',
        dueAt: manilaIso(now, 1, '17:00'),
        issues: ['Cooling', 'Cooling'],
        mechanics: ['Juan dela Cruz'],
      },
      recentRepairs: [],
      commonIssues: elfCommon,
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-neb-7306': {
      id: 'veh-neb-7306',
      plateNumber: 'NEB 7306',
      model: 'Mitsubishi L300 FB',
      status: 'UNDER_REPAIR',
      type: { id: 'vt-van', name: 'Closed van' },
      lastOdometer: 78450,
      vmmsOdometer: 78450,
      lastRepairAt: null,
      lastDriver: { id: 'drv-re', name: 'Reynaldo Navarro', licenseNumber: 'N05-15-994120' },
      openTicket: {
        id: 'tkt-neb-7306',
        repairNumber: 'REP-20261201-NE7B',
        repairStatus: 'OPEN',
        priority: 'MEDIUM',
        dueAt: manilaIso(now, 2, '10:00'),
        issues: ['Electrical'],
        mechanics: [],
      },
      recentRepairs: [],
      commonIssues: [],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-nsr-6150': {
      id: 'veh-nsr-6150',
      plateNumber: 'NSR 6150',
      model: 'Mitsubishi Fuso Canter FE71',
      status: 'AVAILABLE',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 174530,
      vmmsOdometer: 174530,
      lastRepairAt: manilaIso(now, -38, '12:00'),
      lastDriver: { id: 'drv-no', name: 'Noel Villareal', licenseNumber: 'N04-16-882410' },
      openTicket: null,
      recentRepairs: [
        {
          closedAt: manilaIso(now, -38, '12:00'),
          repairNumber: 'REP-20261102-SR61',
          work: 'Alternator replacement',
          categoryIds: ['cat-electrical'],
          mechanics: ['Liza Fernandez'],
        },
      ],
      commonIssues: canterCommon,
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-nsr-4420': {
      id: 'veh-nsr-4420',
      plateNumber: 'NSR 4420',
      model: 'Hino 300 Dutro',
      status: 'AVAILABLE',
      type: { id: 'vt-light', name: 'Light truck' },
      lastOdometer: 118900,
      vmmsOdometer: 118900,
      lastRepairAt: null,
      lastDriver: { id: 'drv-no', name: 'Noel Villareal', licenseNumber: 'N04-16-882410' },
      openTicket: null,
      recentRepairs: [],
      commonIssues: [],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-nvz-8104': {
      id: 'veh-nvz-8104',
      plateNumber: 'NVZ 8104',
      model: 'Mitsubishi L300 FB',
      status: 'AVAILABLE',
      type: { id: 'vt-van', name: 'Closed van' },
      lastOdometer: 82140,
      vmmsOdometer: 82140,
      lastRepairAt: null,
      lastDriver: { id: 'drv-ed', name: 'Edgar Aquino', licenseNumber: 'N02-20-614302' },
      openTicket: null,
      recentRepairs: [],
      commonIssues: [],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
    'veh-nbq-1175': {
      id: 'veh-nbq-1175',
      plateNumber: 'NBQ 1175',
      model: 'Isuzu Forward FRR',
      status: 'UNDER_REPAIR',
      type: { id: 'vt-medium', name: 'Medium truck' },
      lastOdometer: 254100,
      vmmsOdometer: 254100,
      lastRepairAt: null,
      lastDriver: { id: 'drv-da', name: 'Danilo Soriano', licenseNumber: 'N01-19-550123' },
      openTicket: {
        id: 'tkt-nbq-1175',
        repairNumber: 'REP-20261203-9K2M',
        repairStatus: 'ON_HOLD',
        priority: 'MEDIUM',
        dueAt: manilaIso(now, 1, '09:00'),
        issues: ['Transmission and clutch'],
        mechanics: ['Allan Cruz'],
      },
      recentRepairs: [],
      commonIssues: [],
      recurringIssues: [],
      repeatWindowDays: 30,
    },
  };

  const marikinaAssignees: NewTicketAssignee[] = [
    {
      id: 'mech-ir',
      name: 'Isabel Reyes',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [
        { repairNumber: 'REP-20261208-IR01', plate: 'NMB 4120', work: 'Brake caliper rebuild', dueAt: manilaIso(now, 1, '10:00') },
        { repairNumber: 'REP-20261209-IR02', plate: 'NRW 5507', work: 'Rear brake line inspection', dueAt: manilaIso(now, 2, '14:00') },
      ],
      fixes90: [
        { categoryId: 'cat-brakes', count: 6 },
        { categoryId: 'cat-electrical', count: 0 },
        { categoryId: 'cat-cooling', count: 2 },
      ],
      latestFixes: [
        { work: 'Brake caliper rebuild', closedAt: manilaIso(now, -2, '15:00'), categoryId: 'cat-brakes' },
        { work: 'Brake pad replacement', closedAt: manilaIso(now, -16, '15:20'), categoryId: 'cat-brakes' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-pm',
      name: 'Paolo Mendoza',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [],
      fixes90: [
        { categoryId: 'cat-brakes', count: 1 },
        { categoryId: 'cat-electrical', count: 4 },
        { categoryId: 'cat-general', count: 5 },
      ],
      latestFixes: [
        { work: 'Headlight wiring repair', closedAt: manilaIso(now, -7, '14:00'), categoryId: 'cat-electrical' },
        { work: 'Alternator belt replacement', closedAt: manilaIso(now, -14, '16:10'), categoryId: 'cat-electrical' },
        { work: 'Brake pad replacement', closedAt: manilaIso(now, -21, '13:30'), categoryId: 'cat-brakes' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-do',
      name: 'Dennis Ocampo',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [
        { repairNumber: 'REP-20261209-DO01', plate: 'NCD 8810', work: 'Front shock absorbers', dueAt: manilaIso(now, 1, '13:30') },
      ],
      fixes90: [
        { categoryId: 'cat-brakes', count: 2 },
        { categoryId: 'cat-electrical', count: 1 },
        { categoryId: 'cat-suspension', count: 5 },
      ],
      latestFixes: [
        { work: 'Brake drum resurfacing', closedAt: manilaIso(now, -9, '11:00'), categoryId: 'cat-brakes' },
        { work: 'Horn wiring', closedAt: manilaIso(now, -20, '10:30'), categoryId: 'cat-electrical' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-cs',
      name: 'Carl Santos',
      rightNow: {
        state: 'ON_TICKET',
        plate: 'NHT 8821',
        repairNumber: 'REP-20261209-CS01',
        dueAt: manilaIso(now, 0, '15:00'),
      },
      openJobs: [
        { repairNumber: 'REP-20261209-CS01', plate: 'NHT 8821', work: 'Alternator not charging', dueAt: manilaIso(now, 0, '15:00') },
        { repairNumber: 'REP-20261209-CS02', plate: 'NVA 6620', work: 'Dashboard lights fault', dueAt: manilaIso(now, 2, '09:00') },
        { repairNumber: 'REP-20261209-CS03', plate: 'NGP 3314', work: 'Starter relay', dueAt: manilaIso(now, 4, '11:00') },
      ],
      fixes90: [
        { categoryId: 'cat-brakes', count: 3 },
        { categoryId: 'cat-electrical', count: 5 },
        { categoryId: 'cat-engine', count: 2 },
      ],
      latestFixes: [
        { work: 'Alternator replacement', closedAt: manilaIso(now, -2, '14:00'), categoryId: 'cat-electrical' },
        { work: 'Brake line repair', closedAt: manilaIso(now, -12, '16:00'), categoryId: 'cat-brakes' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-jd',
      name: 'Juan dela Cruz',
      rightNow: {
        state: 'ON_TICKET',
        plate: 'NDG 5821',
        repairNumber: 'REP-20261127-5EBC',
        dueAt: manilaIso(now, 1, '17:00'),
      },
      openJobs: [
        { repairNumber: 'REP-20261127-5EBC', plate: 'NDG 5821', work: 'Engine overheats on long climbs', dueAt: manilaIso(now, 1, '17:00') },
        { repairNumber: 'REP-20261208-JD02', plate: 'NKM 1140', work: 'Clutch pressure plate', dueAt: manilaIso(now, 2, '16:00') },
        { repairNumber: 'REP-20261209-JD03', plate: 'NBV 7710', work: 'Leaf spring bushing', dueAt: manilaIso(now, 4, '10:00') },
        { repairNumber: 'REP-20261209-JD04', plate: 'NCC 9021', work: 'Radiator hose leak', dueAt: manilaIso(now, 5, '15:00') },
      ],
      fixes90: [
        { categoryId: 'cat-brakes', count: 7 },
        { categoryId: 'cat-electrical', count: 0 },
        { categoryId: 'cat-cooling', count: 4 },
      ],
      latestFixes: [
        { work: 'Brake fluid flush', closedAt: manilaIso(now, -5, '16:30'), categoryId: 'cat-brakes' },
      ],
      lastOnTruck: null,
    },
  ];

  const staRosaAssignees: NewTicketAssignee[] = [
    {
      id: 'mech-lf',
      name: 'Liza Fernandez',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [],
      fixes90: [
        { categoryId: 'cat-electrical', count: 6 },
        { categoryId: 'cat-brakes', count: 2 },
      ],
      latestFixes: [
        { work: 'Alternator replacement', closedAt: manilaIso(now, -38, '12:00'), categoryId: 'cat-electrical' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-mv',
      name: 'Marco Villanueva',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [
        { repairNumber: 'REP-20261209-MV01', plate: 'NSR 2201', work: 'Brake pads and drums', dueAt: manilaIso(now, 1, '11:00') },
      ],
      fixes90: [
        { categoryId: 'cat-brakes', count: 5 },
        { categoryId: 'cat-suspension', count: 3 },
      ],
      latestFixes: [
        { work: 'Brake pad replacement', closedAt: manilaIso(now, -6, '15:00'), categoryId: 'cat-brakes' },
      ],
      lastOnTruck: null,
    },
  ];

  const valenzuelaAssignees: NewTicketAssignee[] = [
    {
      id: 'mech-ac',
      name: 'Allan Cruz',
      rightNow: {
        state: 'ON_TICKET',
        plate: 'NBQ 1175',
        repairNumber: 'REP-20261203-9K2M',
        dueAt: manilaIso(now, 1, '09:00'),
      },
      openJobs: [
        { repairNumber: 'REP-20261203-9K2M', plate: 'NBQ 1175', work: 'Clutch release bearing', dueAt: manilaIso(now, 1, '09:00') },
      ],
      fixes90: [
        { categoryId: 'cat-transmission', count: 4 },
        { categoryId: 'cat-brakes', count: 3 },
      ],
      latestFixes: [
        { work: 'Clutch disc and pressure plate replacement', closedAt: manilaIso(now, -11, '17:00'), categoryId: 'cat-transmission' },
      ],
      lastOnTruck: null,
    },
    {
      id: 'mech-bm',
      name: 'Benjie Morales',
      rightNow: { state: 'AVAILABLE', plate: null, repairNumber: null, dueAt: null },
      openJobs: [],
      fixes90: [
        { categoryId: 'cat-electrical', count: 3 },
        { categoryId: 'cat-brakes', count: 2 },
      ],
      latestFixes: [
        { work: 'Headlight wiring repair', closedAt: manilaIso(now, -8, '13:00'), categoryId: 'cat-electrical' },
      ],
      lastOnTruck: null,
    },
  ];

  const referrals: Record<string, ReferralDetail> = {
    'ref-sample-1': {
      id: 'ref-sample-1',
      status: 'WAITING',
      receivedAt: manilaIso(now, 0, '08:15'),
      workOrderNumber: 'WO-2026-0814',
      source: 'INSPECTION',
      odometerReading: 148390,
      chiefMechanicRemarks: null,
      rejectionReason: null,
      decidedByName: null,
      decidedAt: null,
      repairTicket: null,
      vehicle: {
        id: 'veh-ncv-3390',
        plateNumber: 'NCV 3390',
        model: 'Isuzu Elf NKR',
        isActive: true,
        garage: marikina,
        openTicket: null,
      },
      findings: [
        { checklistItemId: 'chk-1', label: 'Brakes squeal and pedal feels soft', note: 'Reported during pre-trip check' },
        { checklistItemId: 'chk-2', label: 'Left headlight flickers on rough roads', note: null },
      ],
    },
    // A referral someone already answered: the form must not fill from it
    'ref-handled-1': {
      id: 'ref-handled-1',
      status: 'REJECTED',
      receivedAt: manilaIso(now, -1, '08:15'),
      workOrderNumber: 'WO-2026-0790',
      source: 'INSPECTION',
      odometerReading: 213100,
      chiefMechanicRemarks: null,
      rejectionReason: 'Handled in VMMS',
      decidedByName: 'Garage Chief',
      decidedAt: manilaIso(now, -1, '09:00'),
      repairTicket: null,
      vehicle: {
        id: 'veh-nkw-2614',
        plateNumber: 'NKW 2614',
        model: 'Hino 300 Dutro',
        isActive: true,
        garage: marikina,
        openTicket: null,
      },
      findings: [{ checklistItemId: 'chk-3', label: 'Wiper arm loose', note: null }],
    },
  };

  return {
    options,
    garages: GARAGES,
    trucks,
    tripsByVehicleId,
    schedulesByVehicleId,
    summariesByVehicleId,
    assigneesByGarageId: {
      'g-marikina': marikinaAssignees,
      'g-starosa': staRosaAssignees,
      'g-valenzuela': valenzuelaAssignees,
    },
    categories: CATEGORIES,
    entries: ENTRIES,
    guideRootCauses: GUIDE_ROOT_CAUSES,
    drivers: DRIVERS,
    corporations: CORPORATIONS,
    referrals,
  };
}

/** Populates `lastOnTruck` per mechanic for the picked truck from that truck's recent repairs. */
export function attachLastOnTruck(
  assignees: readonly NewTicketAssignee[],
  summary: NewTicketVehicleSummary | null,
): NewTicketAssignee[] {
  if (!summary) return [...assignees];
  return assignees.map((mechanic) => {
    const match = summary.recentRepairs.find((r) => r.mechanics.includes(mechanic.name));
    return {
      ...mechanic,
      lastOnTruck: match?.closedAt ? { closedAt: match.closedAt, work: match.work } : null,
    };
  });
}

/** Local fixture mirror of /vrms/knowledge/search scoring for step 2's Suggested guides. */
export function searchFixtureGuides(
  entries: readonly EntryOption[],
  query: string,
  categoryId: string,
): GuideMatchItem[] {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length < 12 && !categoryId) return [];

  const tokens = trimmed
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const scored: { item: GuideMatchItem; score: number }[] = [];
  for (const entry of entries) {
    const haystack = `${entry.name} ${entry.symptoms} ${entry.categoryName}`.toLowerCase();
    let hits = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) hits += 1;
    }
    const categoryMatch = Boolean(categoryId && entry.categoryId === categoryId);
    if (hits === 0 && !categoryMatch) continue;

    const tokenRatio = tokens.length > 0 ? hits / tokens.length : 0;
    const rawScore = Math.round(
      Math.min(96, Math.max(52, 46 + tokenRatio * 48 + (categoryMatch ? 12 : 0))),
    );
    if (tokens.length > 0 && hits === 0 && !categoryMatch) continue;
    scored.push({
      item: {
        id: entry.id,
        name: entry.name,
        categoryId: entry.categoryId,
        categoryName: entry.categoryName,
        hours: entry.typicalHours ?? entry.estimatedHours,
        fixedFirstTime: null,
      },
      score: rawScore,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.item);
}
