// Spec 0041, UI: the Filters panel's open or hidden choice is kept per person in the browser, the
// same for every report. Open is the default, and storage that throws changes nothing.

export const panelKey = (userId: string | undefined) => `vrms.reports.filtersPanel.${userId ?? 'anon'}`;

export function readPanelOpen(userId: string | undefined): boolean {
  try {
    return localStorage.getItem(panelKey(userId)) !== 'hidden';
  } catch {
    return true;
  }
}

export function writePanelOpen(userId: string | undefined, open: boolean): void {
  try {
    localStorage.setItem(panelKey(userId), open ? 'open' : 'hidden');
  } catch {
    // Private window or blocked storage: the choice lasts until the page closes
  }
}
