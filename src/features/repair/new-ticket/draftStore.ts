import { NEW_TICKET_DRAFT_PREFIX } from '../../../lib/drafts/drafts';
import type { NewTicketFormState, NewTicketStep } from './types';

// Spec 0048, AC-18: browser draft per user, dropped after 7 days.
export const DRAFT_KEY_PREFIX = NEW_TICKET_DRAFT_PREFIX;
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface StoredNewTicketDraft {
  savedAt: number;
  step: NewTicketStep;
  values: NewTicketFormState;
}

export function draftKeyForUser(userId: string | null | undefined): string {
  return `${DRAFT_KEY_PREFIX}${userId?.trim() || 'anonymous'}`;
}

export function loadNewTicketDraft(
  userId: string | null | undefined,
  nowMs: number = Date.now(),
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): StoredNewTicketDraft | null {
  if (!storage) return null;
  const key = draftKeyForUser(userId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredNewTicketDraft> | null;
    if (
      !parsed ||
      typeof parsed.savedAt !== 'number' ||
      !Number.isFinite(parsed.savedAt) ||
      (parsed.step !== 1 && parsed.step !== 2 && parsed.step !== 3) ||
      !parsed.values ||
      typeof parsed.values !== 'object'
    ) {
      storage.removeItem(key);
      return null;
    }
    if (nowMs - parsed.savedAt > DRAFT_MAX_AGE_MS || parsed.savedAt > nowMs + 60_000) {
      storage.removeItem(key);
      return null;
    }
    return parsed as StoredNewTicketDraft;
  } catch {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage errors in restricted environments.
    }
    return null;
  }
}

export function saveNewTicketDraft(
  userId: string | null | undefined,
  step: NewTicketStep,
  values: NewTicketFormState,
  nowMs: number = Date.now(),
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  const payload: StoredNewTicketDraft = { savedAt: nowMs, step, values };
  try {
    storage.setItem(draftKeyForUser(userId), JSON.stringify(payload));
  } catch {
    // Ignore quota or privacy-mode storage errors.
  }
}

export function clearNewTicketDraft(
  userId: string | null | undefined,
  storage: Pick<Storage, 'removeItem'> | null = typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.removeItem(draftKeyForUser(userId));
  } catch {
    // Ignore storage errors.
  }
}

/**
 * AC-18, one draft per person: whether the draft belongs to the truck's or referral's link that was
 * opened. A link for anything else leaves the saved draft alone.
 */
export function isDraftForLink(values: NewTicketFormState, referralParam: string | null, vehicleId: string): boolean {
  if (referralParam) return values.referralId === referralParam;
  return !values.referralId && vehicleId !== '' && values.vehicleId === vehicleId;
}

/** True when the user has entered something worth keeping as a draft. */
export function hasDraftContent(values: NewTicketFormState): boolean {
  if (values.vehicleId) return true;
  if (values.odometerReading.trim()) return true;
  if (values.addingDriver && (values.newDriverName.trim() || values.newDriverLicense.trim())) return true;
  if (values.issues.some((i) => i.description.trim() || i.categoryId || i.knowledgeEntryId)) return true;
  if (values.dueMode === 'custom') return true;
  if (values.accountType === 'CORPORATE') return true;
  return false;
}
