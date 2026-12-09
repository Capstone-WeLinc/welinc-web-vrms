import { create } from 'zustand';
import { readStoredPick, writeStoredPick } from './pickerLogic';

/**
 * Spec 0046, AC-11: the picked garage per person (null is the default). Remembered in
 * localStorage keyed by user id, so another person on the same device starts from their own.
 */
interface PickState {
  picks: Record<string, string | null>;
  setPick: (userId: string, garageId: string | null) => void;
}

export const useGaragePickStore = create<PickState>()((set) => ({
  picks: {},
  setPick: (userId, garageId) => {
    writeStoredPick(userId, garageId);
    set((state) => ({ picks: { ...state.picks, [userId]: garageId } }));
  },
}));

export function storedPickFor(picks: Record<string, string | null>, userId: string): string | null {
  return userId in picks ? picks[userId] : readStoredPick(userId);
}
