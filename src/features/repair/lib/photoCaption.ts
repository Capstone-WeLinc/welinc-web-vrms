import { systemLabel } from '@/lib/systemLabel';
import type { Attachment } from '../../../lib/api/attachmentsApi';
import { formatDateTime } from '../../../lib/utils/format';

/** `Nov 1 10:42`, in Asia/Manila whatever the device's zone. */
export function formatManilaDateTime(value: string | Date): string {
  return formatDateTime(value);
}

export interface PhotoMark {
  id: 'takenBeforeWork' | 'returnedAfter' | 'addedAfterWorkStarted';
  /** The chip on the thumbnail. */
  short: string;
  /** The line in the viewer. */
  long: string;
}

/**
 * Spec 0018: the evidence marks on a photo. "Taken before work started" reaches verifiers only
 * (the server leaves the flag out for everyone else, AC-13); "Added after return" is for everyone (AC-14).
 */
export function photoMarks(photo: Pick<Attachment, 'takenBeforeWork' | 'returnedAfter' | 'addedAfterWorkStarted'>): PhotoMark[] {
  const marks: PhotoMark[] = [];
  if (photo.takenBeforeWork) {
    marks.push({ id: 'takenBeforeWork', short: 'Taken before work started', long: 'Taken before work started' });
  }
  if (photo.returnedAfter) {
    marks.push({ id: 'returnedAfter', short: 'Added after return', long: 'Added after the ticket was returned to the mechanic' });
  }
  // Spec 0024, AC-22: a Before photo that does not show the truck before work, so it is not protected
  if (photo.addedAfterWorkStarted) {
    marks.push({ id: 'addedAfterWorkStarted', short: 'Added after work started', long: 'Added after work started' });
  }
  return marks;
}

/** `Before photo by Jo, Nov 1 10:42`: how a photo is named to a screen reader (thumbnail and viewer). */
export function photoName(photo: Pick<Attachment, 'uploadedBy' | 'createdAt' | 'fromVmms'>, groupLabel: string): string {
  // Spec 0052, AC-32: what the inspection found matters more than when the copy came in
  if (photo.fromVmms) return `${groupLabel} photo from the VMMMS inspection, ${photo.fromVmms.checklistLabel}`;
  return `${groupLabel} photo by ${systemLabel(photo.uploadedBy.name)}, ${formatManilaDateTime(photo.createdAt)}`;
}

/** The name plus its evidence marks, as the image's alt text. */
export function photoAlt(
  photo: Pick<Attachment, 'uploadedBy' | 'createdAt' | 'fromVmms' | 'takenBeforeWork' | 'returnedAfter' | 'addedAfterWorkStarted'>,
  groupLabel: string,
): string {
  const name = photoName(photo, groupLabel);
  const marks = photoMarks(photo);
  return marks.length ? `${name}. ${marks.map((mark) => mark.short).join('. ')}` : name;
}

/**
 * The viewer caption: uploader as the title, then one line each for the group (Before or After,
 * spec 0018), when, and the issue's name when an older photo was tagged (AC-24). Lines, not a dot
 * separator, since the date already holds commas (spec 0024, AC-19). Each evidence mark adds a line.
 */
export function photoCaption(photo: Attachment, issueNames: Map<string, string>): { title: string; description: string } {
  const issue = photo.issueId ? issueNames.get(photo.issueId) : undefined;
  const group = photo.kind === 'PROOF' ? 'After' : 'Before';
  // Spec 0052, AC-32: the checklist item it shows is the title
  if (photo.fromVmms) {
    const { checklistLabel, workOrderNumber } = photo.fromVmms;
    return { title: checklistLabel, description: `${group}\nFrom VMMMS${workOrderNumber ? ` ${workOrderNumber}` : ''}` };
  }
  const lines = [group, formatManilaDateTime(photo.createdAt), ...(issue ? [issue] : []), ...photoMarks(photo).map((mark) => mark.long)];
  return { title: systemLabel(photo.uploadedBy.name), description: lines.join('\n') };
}
