import { createContext, useContext } from 'react';
import type { Can, HelpStep, TipId } from './helpContent';
import type { HelpProgress } from './helpRules';

export type HelpStatus = 'loading' | 'ready' | 'error';

export interface HelpState {
  /** `error` when the help routes failed: nothing opens by itself for this visit (AC-13). */
  status: HelpStatus;
  progress: HelpProgress;
  /** The steps the dialog shows (AC-3); empty means no dialog and no menu item. */
  steps: HelpStep[];
  intro: string;
  can: Can;
  welcomeOpen: boolean;
  /** From the account menu: opens whether or not it was dismissed (AC-7). */
  openWelcome: () => void;
  /** ×, Escape and Open: this tab session only (AC-6). */
  closeWelcome: () => void;
  /** Got it: for good (AC-6). */
  dismissWelcome: () => void;
  markTip: (id: TipId) => void;
  /** This page view (a new one on every navigation). */
  viewKey: string;
  /** The dialog has decided for this page view whether it opens by itself (AC-9). */
  welcomeDecided: boolean;
  /** It opened by itself in this page view, so tips wait for the next visit (AC-9). */
  welcomeOpenedThisView: boolean;
}

export const HelpContext = createContext<HelpState | null>(null);

/** Null outside the app shell: the About this page button still opens, nothing is recorded. */
export function useHelp(): HelpState | null {
  return useContext(HelpContext);
}
