// Spec 0050, AC-27: a fetch the app makes on its own (a poll, a live refresh, the safety refresh)
// carries X-VRMS-Background: 1, so the server doesn't count it as the person being active.

export type BackgroundCall = { background?: boolean };

/** What the live refresh engine passes to every refresh it runs. */
export const BACKGROUND = { background: true } as const;

export const BACKGROUND_HEADER = 'X-VRMS-Background';
