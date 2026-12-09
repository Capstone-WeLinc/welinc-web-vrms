import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { chiefOwnWork, DASHBOARD_ADMIN_LIMIT, dashboardFetchPlan } from './dashboardScope';

describe('dashboardFetchPlan (spec 0046, AC-12 and AC-13)', () => {
  const garageId = 'garage-marikina';

  it('drops garageId on the mechanic dashboard for a mechanic without view_all', () => {
    expect(
      dashboardFetchPlan({
        includeHistory: false,
        ownOnly: true,
        garageId,
        seesAll: false,
        inRoster: true,
      }),
    ).toEqual({
      active: {},
      history: null,
      mine: null,
    });
  });

  it('uses view=mine without garageId on the mechanic dashboard for a viewer with view_all and roster membership', () => {
    expect(
      dashboardFetchPlan({
        includeHistory: false,
        ownOnly: true,
        garageId,
        seesAll: true,
        inRoster: true,
      }),
    ).toEqual({
      active: { view: 'mine' },
      history: null,
      mine: null,
    });
  });

  it('sends garageId for Chief garage-wide active list and drops garageId on view=mine for My work', () => {
    expect(
      dashboardFetchPlan({
        includeHistory: false,
        includeOwn: true,
        garageId,
        seesAll: true,
        inRoster: true,
      }),
    ).toEqual({
      active: { garageId },
      history: null,
      mine: { view: 'mine' },
    });
  });

  it('skips view=mine when the Chief is not in the roster so the server never returns 403', () => {
    expect(
      dashboardFetchPlan({
        includeHistory: false,
        includeOwn: true,
        garageId,
        seesAll: true,
        inRoster: false,
      }),
    ).toEqual({
      active: { garageId },
      history: null,
      mine: null,
    });
  });

  it('sends garageId on both active and history lists for the Admin dashboard', () => {
    expect(
      dashboardFetchPlan({
        includeHistory: true,
        garageId,
        seesAll: true,
        inRoster: false,
      }),
    ).toEqual({
      active: { page: 1, limit: DASHBOARD_ADMIN_LIMIT, garageId },
      history: { page: 1, limit: DASHBOARD_ADMIN_LIMIT, garageId },
      mine: null,
    });
  });
});

describe('chiefOwnWork', () => {
  const workable = (id: string, garageLocation: string) =>
    ticket({
      id,
      garageLocation,
      can: { work: true, administer: false, verify: false, editCosts: false, unlock: false, assign: false, edit: false, editChecklist: false, editDueDate: false },
    });

  it('keeps the Chief’s own tickets from another garage when view=mine loaded', () => {
    const active = [workable('marikina-1', 'Marikina')];
    const mine = [workable('marikina-1', 'Marikina'), workable('pulilan-2', 'Pulilan')];
    expect(chiefOwnWork(mine, active).map((t) => t.id)).toEqual(['marikina-1', 'pulilan-2']);
  });

  it('falls back to workable tickets from active when view=mine was not requested', () => {
    const active = [workable('marikina-1', 'Marikina'), ticket({ id: 'other-2' })];
    expect(chiefOwnWork(null, active).map((t) => t.id)).toEqual(['marikina-1']);
  });
});
