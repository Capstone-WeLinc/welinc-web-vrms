import type { Attachment } from '../../../lib/api/attachmentsApi';
import type {
  ReferralDetails,
  ReferralInspectionData,
  ReferralMeasurement,
  ReferralPhoto,
} from '../../../lib/api/referralsApi';
import { formatCalendarDay, formatDateTime } from '../../../lib/utils/format';

// Spec 0052, AC-15 and AC-16: the words of a VMMS inspection, on the referral and on its ticket.

const number = (value: number) => value.toLocaleString('en-PH', { maximumFractionDigits: 2 });
const amount = (value: number, unit: string | null) => (unit ? `${number(value)} ${unit}` : number(value));

export const VMMS_PRIORITY_LABEL = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' } as const;

/** "2 mm, below 3 mm" when it is out of range, else "5 mm". */
export function readingChip(m: ReferralMeasurement): string {
  const reading = amount(m.value, m.unit);
  if (!m.outOfRange) return reading;
  if (m.min !== null && m.value < m.min) return `${reading}, below ${amount(m.min, m.unit)}`;
  if (m.max !== null && m.value > m.max) return `${reading}, above ${amount(m.max, m.unit)}`;
  return reading;
}

/** "Reading 2 mm, allowed 3 to 12 mm", for an issue line (AC-18). */
export function readingSentence(m: ReferralMeasurement): string {
  const reading = `Reading ${amount(m.value, m.unit)}`;
  if (m.min !== null && m.max !== null) return `${reading}, allowed ${number(m.min)} to ${amount(m.max, m.unit)}`;
  if (m.min !== null) return `${reading}, allowed ${amount(m.min, m.unit)} or more`;
  if (m.max !== null) return `${reading}, allowed ${amount(m.max, m.unit)} or less`;
  return reading;
}

/** The facts that came, in AC-15's order. Empty when VMMS sent none. */
export function inspectionFacts(details: ReferralDetails | null | undefined): { label: string; value: string }[] {
  if (!details) return [];
  const version = details.checklistVersion == null ? null : `version ${details.checklistVersion}`;
  const checklist = [details.checklistType, version].filter(Boolean).join(', ');
  const facts: [string, string | null | undefined][] = [
    ['Schedule', details.scheduleTitle],
    ['Checklist', checklist && checklist.charAt(0).toUpperCase() + checklist.slice(1)],
    ['VMMMS priority', details.priority && VMMS_PRIORITY_LABEL[details.priority]],
    ['Serviced by', details.mechanicName],
    ['Referred by', details.chiefMechanicName],
    ['Serviced at', details.outsourcedProvider],
    ['Inspected at', details.garage?.name],
    ['Inspected', details.inspectedAt && formatDateTime(details.inspectedAt)],
  ];
  return facts.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

/** A fuel anomaly in up to three lines: the efficiency, the fill up, and who filled it. */
export function fuelLines(details: ReferralDetails | null | undefined, now: Date = new Date()): string[] {
  const fuel = details?.fuel;
  if (!fuel) return [];
  const lines: string[] = [];
  const { efficiencyKmPerL: actual, rollingAverageKmPerL: average, thresholdPercent: threshold } = fuel;
  if (actual !== null && average !== null) {
    const below = average > 0 ? Math.round(((average - actual) / average) * 100) : 0;
    const why = [below > 0 ? `${below}% below` : null, threshold !== null ? `flags at ${number(threshold)}%` : null].filter(Boolean).join('; ');
    lines.push(`${number(actual)} km/L against a ${number(average)} km/L average${why ? ` (${why})` : ''}`);
  } else if (actual !== null) {
    lines.push(`${number(actual)} km/L`);
  }
  const liters = fuel.liters !== null ? `${number(fuel.liters)} L` : null;
  const place = [liters ?? (fuel.stationName ? 'Filled' : null), fuel.stationName && `at ${fuel.stationName}`].filter(Boolean).join(' ');
  const fill = [place, fuel.entryDate && formatCalendarDay(fuel.entryDate, now)].filter(Boolean).join(', ');
  if (fill) lines.push(fill);
  if (fuel.filledBy) lines.push(`Filled by ${fuel.filledBy}`);
  return lines;
}

/** "DOT 3 brake fluid, 0.5 L". */
export function partsLine(finding: { partsUsed?: string | null; quantity?: string | null }): string | null {
  if (!finding.partsUsed) return null;
  return finding.quantity ? `${finding.partsUsed}, ${finding.quantity}` : finding.partsUsed;
}

const photos = (count: number) => `${count} ${count === 1 ? 'photo' : 'photos'}`;

/** AC-16 and AC-2: what to say about photos that are not here. Null for each line that doesn't apply. */
export function photoLines(referral: Pick<ReferralInspectionData, 'photos' | 'photosCut'>) {
  const all = referral.photos ?? [];
  const copying = all.filter((photo) => photo.state === 'PENDING').length;
  const missing = all.filter((photo) => photo.state === 'FAILED' || photo.state === 'SKIPPED').length;
  const cut = referral.photosCut;
  return {
    copying: copying ? `Copying ${photos(copying)} from VMMMS` : null,
    missing: missing ? `${photos(missing)} could not be copied from VMMMS` : null,
    cut: cut ? `${cut.kept} of ${cut.sent} photos. VRMS keeps the first ${cut.kept}.` : null,
  };
}

export type ShownPhoto = ReferralPhoto & { url: string };
export const isShown = (photo: ReferralPhoto): photo is ShownPhoto => photo.state === 'COPIED' && !photo.removed && !!photo.url;

/** A finding's photos to show: the copied ones, and those an Admin removed on the ticket (AC-30). */
export function findingPhotos(referral: Pick<ReferralInspectionData, 'photos' | 'findings'>, index: number): ReferralPhoto[] {
  const item = (id: string) => id.toLowerCase();
  const id = item(referral.findings[index].checklistItemId);
  // Two findings with one item id: the first one has the photos
  if (referral.findings.findIndex((finding) => item(finding.checklistItemId) === id) !== index) return [];
  return (referral.photos ?? []).filter((photo) => item(photo.checklistItemId) === id && (photo.removed || isShown(photo)));
}

/** The photo as the ticket's viewer reads one, captioned with its finding. */
export function viewerPhoto(referral: ReferralInspectionData, photo: ShownPhoto): Attachment {
  const label = referral.findings.find((f) => f.checklistItemId.toLowerCase() === photo.checklistItemId.toLowerCase())?.label;
  return {
    id: photo.id,
    kind: 'VEHICLE_PHOTO',
    issueId: null,
    fileName: photo.fileName,
    mimeType: 'image/jpeg',
    sizeBytes: 0,
    width: null,
    height: null,
    uploadedBy: { id: '', name: 'VMMMS' },
    createdAt: referral.details?.inspectedAt ?? referral.receivedAt,
    url: photo.url,
    thumbnailUrl: photo.thumbnailUrl,
    canRemove: false,
    canMove: false,
    returnedAfter: false,
    fromVmms: { workOrderNumber: referral.workOrderNumber, checklistLabel: label ?? 'VMMMS inspection' },
  };
}
