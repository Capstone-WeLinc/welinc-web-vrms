// Fixed option lists for the repair form. The form reads the lists only through
// getRepairFormOptions(), so feature 40 can swap the source for Admin managed lists.

export const ACCOUNT_TYPE_OPTIONS = [
  { value: 'ONLINE', label: 'Online' },
  { value: 'CORPORATE', label: 'Corporate' },
] as const;

export const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
] as const;

const ROOT_CAUSE_OPTIONS = [
  'Wear and tear',
  'Hydraulic leak',
  'Electrical fault',
  'Overheating',
  'Impact damage',
  'Unknown',
];

export interface RepairFormOptions {
  rootCauses: readonly string[];
}

const REPAIR_FORM_OPTIONS: RepairFormOptions = {
  rootCauses: ROOT_CAUSE_OPTIONS,
};

export function getRepairFormOptions(): RepairFormOptions {
  return REPAIR_FORM_OPTIONS;
}

/** Causes every system can have, kept at the end of each list. */
const SHARED_CAUSES = ['Wear and tear', 'Impact damage', 'Unknown'];

/**
 * The likely causes for each vehicle system, so a brake issue offers brake causes. Matched on the
 * system's name; a system with no list of its own (General, or one an Admin adds) gets the general
 * list. The server takes any cause up to 100 characters, so these can grow without a release of it.
 */
const CAUSES_BY_SYSTEM: { match: RegExp; causes: string[] }[] = [
  {
    match: /brake/i,
    causes: [
      'Worn pads or shoes',
      'Warped or scored rotors or drums',
      'Brake fluid leak',
      'Air in the brake lines',
      'Seized caliper or wheel cylinder',
      'Air brake system leak',
      'ABS sensor fault',
    ],
  },
  {
    match: /engine/i,
    causes: [
      'Oil leak',
      'Clogged fuel or air filter',
      'Water in the fuel',
      'Fuel injector fault',
      'Worn belt or tensioner',
      'Glow plug or hard starting fault',
      'Turbocharger fault',
      'Low compression',
      'Overheating',
    ],
  },
  {
    match: /cool|radiator/i,
    causes: [
      'Coolant leak',
      'Cracked or loose hose',
      'Radiator clogged or damaged',
      'Water pump failure',
      'Thermostat stuck',
      'Cooling fan fault',
      'Overheating',
    ],
  },
  {
    match: /electric/i,
    causes: [
      'Weak or dead battery',
      'Alternator not charging',
      'Starter motor fault',
      'Blown fuse or relay',
      'Wiring damage or short circuit',
      'Lights fault',
      'Sensor fault',
    ],
  },
  {
    match: /suspension|steer/i,
    causes: [
      'Worn shock absorbers',
      'Worn or broken leaf springs',
      'Worn bushings',
      'Worn kingpin or ball joint',
      'Wheel alignment off',
      'Tire wear or damage',
    ],
  },
  {
    match: /transmission|clutch|drive/i,
    causes: [
      'Worn clutch',
      'Clutch hydraulic leak',
      'Gear slipping or hard shifting',
      'Transmission fluid leak',
      'Worn U joint or driveshaft',
      'Differential fault',
    ],
  },
];

const GENERAL_CAUSES = ['Hydraulic leak', 'Electrical fault', 'Overheating'];

/** The root causes to offer for a vehicle system, by its name (spec 0016's list for anything else). */
export function rootCausesFor(systemName: string | undefined): string[] {
  const own = systemName ? CAUSES_BY_SYSTEM.find((s) => s.match.test(systemName))?.causes : undefined;
  const list = [...(own ?? GENERAL_CAUSES), ...SHARED_CAUSES];
  return [...new Set(list)];
}
