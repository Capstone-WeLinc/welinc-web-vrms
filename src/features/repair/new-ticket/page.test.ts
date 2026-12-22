import { createMongoAbility } from '@casl/ability';
import { AbilityProvider } from '@casl/react';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, parsePath } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearUserDrafts } from '../../../lib/drafts/drafts';
import { opensAddIssue } from '../lib/ticketEdits';
import { CustomCalendarPopover } from './CustomCalendarPopover';
import { draftKeyForUser, isDraftForLink, saveNewTicketDraft } from './draftStore';
import { attachLastOnTruck, buildNewTicketFixtures } from './testFixtures';
import {
  createEmptyIssue,
  createInitialFormState,
  droppedMechanicsNote,
  rankAssignees,
  resolveHighlight,
  shownMechanicIds,
  singleIssueHours,
  topBarGarageDefault,
  totalWorkHours,
  upcomingTripTimes,
  validateNewTicket,
  visibleTrucks,
} from './logic';
import type { NewTicketData, UseNewTicketDataParams } from './useNewTicketData';
import { NewTicketForm } from './NewTicketPage';
import { Step3BillingWhenWho } from './Step3BillingWhenWho';

const NOW = new Date('2026-12-10T01:40:00.000Z');
const bundle = buildNewTicketFixtures(NOW);

const idle = { failed: false, retry: () => {} };

vi.mock('./useNewTicketData', () => ({
  useNewTicketData: ({ previewVehicleId, selectedVehicleId, garageId }: UseNewTicketDataParams): NewTicketData => {
    const summaryOf = (id: string | null) => (id ? (bundle.summariesByVehicleId[id] ?? null) : null);
    return {
      tripsByVehicleId: bundle.tripsByVehicleId,
      tripsLoading: false,
      previewSummary: summaryOf(previewVehicleId),
      selectedSummary: summaryOf(selectedVehicleId),
      summaryRead: idle,
      selectedSchedule: null,
      lastDriver: selectedVehicleId
        ? {
            vehicleId: selectedVehicleId,
            state: 'ready',
            answer: summaryOf(selectedVehicleId)?.lastDriver
              ? {
                  bms: 'UNAVAILABLE',
                  lastTrip: null,
                  lastTicket: {
                    driverId: summaryOf(selectedVehicleId)!.lastDriver!.id,
                    name: summaryOf(selectedVehicleId)!.lastDriver!.name,
                    licenseNumber: summaryOf(selectedVehicleId)!.lastDriver!.licenseNumber,
                    at: '2026-11-02T02:00:00Z',
                    repairNumber: 'REP-1',
                  },
                  prefill: 'LAST_TICKET',
                }
              : null,
          }
        : null,
      assignees: attachLastOnTruck(bundle.assigneesByGarageId[garageId] ?? [], summaryOf(selectedVehicleId)),
      extraAssignees: [],
      searchHitIds: new Set<string>(),
      assigneesReady: Boolean(garageId),
      assigneesRead: { ...idle, loading: false },
      mechanicNames: new Map(),
      categories: bundle.categories,
      categoriesRead: idle,
      entries: bundle.entries,
      entriesRead: idle,
      corporations: bundle.corporations,
      corporationsRead: idle,
      drivers: bundle.drivers,
      driversRead: idle,
      guideMatches: [],
      guideRead: idle,
    };
  },
}));

function renderPage(path: string, state?: unknown) {
  const referralId = new URLSearchParams(path.split('?')[1]).get('referral');
  const base = {
    options: bundle.options,
    trucks: bundle.trucks,
    garages: bundle.garages,
    referral: referralId ? (bundle.referrals[referralId] ?? null) : null,
  };
  const form = createElement(NewTicketForm, { base, onReloadOptions: async () => {}, onReloadTrucks: async () => {} });
  return renderToStaticMarkup(
    createElement(AbilityProvider, {
      value: createMongoAbility([]),
      children: createElement(MemoryRouter, { initialEntries: [{ ...parsePath(path), state }] }, form),
    }),
  );
}

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('NewTicketPage render', () => {
  it('opens on step 1 with three step headers, no draft offer and no shortcut hints', () => {
    const html = renderPage('/repairs/new');
    expect(html).toContain('aria-label="Steps"');
    expect(html).toContain('Billing, when and who');
    expect(html).toContain('aria-label="Trucks"');
    expect(html).toContain('Continue');
    expect(html).not.toContain('You left a ticket half done');
    expect(html).not.toContain('<kbd');
  });

  it('starts ?truck= on step 2 with the VMMMS reading, so step 1 asks for nothing', () => {
    const html = renderPage('/repairs/new?truck=veh-ncv-3390');
    expect(html).toContain('Help for issue 1');
    expect(html).toContain('Opened from NCV 3390');
    expect(html).not.toContain('Needs the odometer');
    expect(html).not.toContain('Needs a driver');
  });

  it('fills a waiting referral and ignores one already handled', () => {
    expect(renderPage('/repairs/new?referral=ref-sample-1')).toContain('From VMMMS referral');

    const handled = renderPage('/repairs/new?referral=ref-handled-1');
    expect(handled).toContain('This referral was already handled.');
    expect(handled).not.toContain('From VMMMS referral');
    expect(handled).not.toContain('Wiper arm loose');
    expect(handled).toContain('aria-label="Trucks"');
  });

  it('offers a saved draft back', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const values = { ...createInitialFormState('g-marikina'), vehicleId: 'veh-ncv-3390' };
    saveNewTicketDraft('local-user', 2, values, Date.now(), storage);
    const html = renderPage('/repairs/new');
    expect(html).toContain('You left a ticket half done');
    expect(html).toContain('Restore your draft');
    expect(html).toContain('Discard');
  });

  it('takes a referral draft back with its referral, on that referral\u2019s link', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    const values = {
      ...createInitialFormState('g-marikina'),
      referralId: 'ref-sample-1',
      vehicleId: 'veh-ncv-3390',
      issues: [{ ...createEmptyIssue(), description: 'Brake hose from my draft' }],
    };
    saveNewTicketDraft('local-user', 2, values, Date.now(), storage);
    const html = renderPage('/repairs/new?referral=ref-sample-1', { restoreDraft: true });
    expect(html).toContain('Brake hose from my draft');
    expect(html).toContain('From VMMMS referral');
    expect(html).not.toContain('You left a ticket half done');
    expect(html).not.toContain('isn\u2019t saved as a draft');
    // Opening the link itself still starts from the referral, not from the draft
    expect(renderPage('/repairs/new?referral=ref-sample-1')).not.toContain('Brake hose from my draft');
  });
});

describe('a saved draft and a truck or referral link (AC-18, one draft per person)', () => {
  it('keeps a draft about something else, and says this one is not saved', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    saveNewTicketDraft('local-user', 2, { ...createInitialFormState('g-marikina'), vehicleId: 'veh-ncv-3390' }, Date.now(), storage);
    expect(renderPage('/repairs/new?referral=ref-sample-1')).toContain('isn\u2019t saved as a draft');
    // The link of the truck the draft is about carries on as before
    expect(renderPage('/repairs/new?truck=veh-ncv-3390')).not.toContain('isn\u2019t saved as a draft');
  });

  it('matches a draft to its own link only', () => {
    const plain = { ...createInitialFormState(), vehicleId: 'v1' };
    const referred = { ...plain, referralId: 'r1' };
    expect(isDraftForLink(plain, null, 'v1')).toBe(true);
    expect(isDraftForLink(plain, null, 'v2')).toBe(false);
    expect(isDraftForLink(plain, null, '')).toBe(false);
    expect(isDraftForLink(referred, null, 'v1')).toBe(false);
    expect(isDraftForLink(referred, 'r1', 'v1')).toBe(true);
    expect(isDraftForLink(referred, 'r2', 'v1')).toBe(false);
    expect(isDraftForLink(plain, 'r1', 'v1')).toBe(false);
  });
});

describe('sign out and Add issue link', () => {
  it('sign out drops that person\u2019s new ticket draft only', () => {
    const storage = memoryStorage();
    vi.stubGlobal('localStorage', storage);
    storage.setItem(draftKeyForUser('u1'), '{}');
    storage.setItem(draftKeyForUser('u10'), '{}');
    clearUserDrafts('u1');
    expect(storage.getItem(draftKeyForUser('u1'))).toBeNull();
    expect(storage.getItem(draftKeyForUser('u10'))).toBe('{}');
  });

  it('opens Add issue only where the Add issue button would show', () => {
    const open = { status: 'IN_PROGRESS' as const, isUnlocked: false, can: { edit: true } as never };
    expect(opensAddIssue('1', open, false)).toBe(true);
    expect(opensAddIssue(null, open, false)).toBe(false);
    expect(opensAddIssue('1', open, true)).toBe(false);
    expect(opensAddIssue('1', { ...open, can: { edit: false } as never }, false)).toBe(false);
    expect(opensAddIssue('1', { ...open, status: 'CLOSED' as never }, false)).toBe(false);
  });
});

describe('form rules', () => {
  it('sorts the picked garage first in a search and previews the highlighted row', () => {
    const all = visibleTrucks(bundle.trucks, 'isuzu', 'g-valenzuela').ready;
    const valenzuela = all.filter((t) => t.homeGarage?.id === 'g-valenzuela').length;
    expect(all.slice(0, valenzuela).every((t) => t.homeGarage?.id === 'g-valenzuela')).toBe(true);
    expect(all.length).toBeGreaterThan(valenzuela);

    const { ordered } = visibleTrucks(bundle.trucks, '', 'g-marikina');
    expect(resolveHighlight(ordered, ordered[1].id, ordered[0].id, '')).toBe(ordered[1].id);
    expect(resolveHighlight(ordered, null, ordered[2].id, '')).toBe(ordered[2].id);
    expect(resolveHighlight(ordered, null, 'veh-elsewhere', 'abc')).toBe(ordered[0].id);
  });

  it('falls back to All garages when the picked garage is not listed', () => {
    const picker = { mode: 'menu' as const, garageId: 'g-nowhere', label: 'Nowhere' };
    expect(topBarGarageDefault(bundle.garages, picker)).toBe('');
    expect(topBarGarageDefault(bundle.garages, { ...picker, label: 'Valenzuela' })).toBe('g-valenzuela');
  });

  it('keeps today\u2019s trip with no dispatch time and drops past and cancelled ones', () => {
    const trip = (serviceDate: string, dispatchTime: string | null, status = 'CONFIRMED') => ({
      serviceDate,
      dispatchTime,
      status,
    });
    const kept = upcomingTripTimes(
      [
        trip('2026-12-12', '08:00', 'CANCELLED'),
        trip('2026-12-12', '09:00', 'COMPLETED'),
        trip('2026-12-10', '07:00'),
        trip('2026-12-09', null),
        trip('2026-12-11', '14:00'),
        trip('2026-12-10', null),
      ],
      NOW,
    );
    expect(kept.map((x) => [x.item.serviceDate, x.item.dispatchTime])).toEqual([
      ['2026-12-10', null],
      ['2026-12-11', '14:00'],
    ]);
  });

  it('ignores guide hours with the knowledge module off', () => {
    const issues = [{ ...createEmptyIssue(), knowledgeEntryId: 'kb-brake-pads', categoryId: 'cat-brakes' }];
    const entries = new Map(bundle.entries.map((e) => [e.id, e]));
    const categories = new Map(bundle.categories.map((c) => [c.id, c]));
    expect(totalWorkHours(issues, entries, categories, 2160, true)).toBe(4.5);
    expect(totalWorkHours(issues, entries, categories, 2160, false)).toBe(6);
    expect(singleIssueHours(issues[0], entries, categories, false)).toBe(6);
  });

  it('names what the incomplete issues are missing', () => {
    const base = { ...createEmptyIssue(), description: 'Squeal', categoryId: 'cat-brakes', rootCause: 'Worn' };
    const problem = (...issues: (typeof base)[]) =>
      validateNewTicket(
        { ...createInitialFormState(), issues },
        { truck: null, summary: null, options: bundle.options, now: NOW, driverOptional: false },
      ).step2Problem;
    expect(problem({ ...base, rootCause: '' })).toBe('1 issue needs a root cause');
    expect(problem({ ...base, description: '' })).toBe('1 issue needs a description');
    expect(problem({ ...base, categoryId: '' }, { ...base, categoryId: '' })).toBe('2 issues need a system');
    expect(problem({ ...base, categoryId: '' }, { ...base, rootCause: '' })).toBe('2 issues need details');
  });

  it('ticks the best fit over the comeback mechanic, and keeps only listed ticks after that', () => {
    const ranked = rankAssignees(bundle.assigneesByGarageId['g-marikina'], ['cat-brakes', 'cat-electrical']);
    const comeback = new Set(['mech-ir']);
    const untouched = { mechanicIds: [], mechanicsTouched: false };
    expect(shownMechanicIds(untouched, ranked, comeback, true)).toEqual(['mech-pm']);
    expect(shownMechanicIds(untouched, ranked, comeback, false)).toEqual([]);
    expect(
      shownMechanicIds({ mechanicIds: ['mech-lf', 'mech-ir'], mechanicsTouched: true }, ranked, comeback, true),
    ).toEqual(['mech-ir']);
    expect(droppedMechanicsNote(['mech-lf'], new Map([['mech-lf', 'Liza Fernandez']]), 'Marikina')).toBe(
      'Liza Fernandez is not in Marikina\u2019s list and was unticked.',
    );
  });
});

describe('step 3 gates, custom date and latest fixes', () => {
  const due = new Date('2026-12-13T01:40:00.000Z');
  const ranked = rankAssignees(bundle.assigneesByGarageId['g-marikina'], ['cat-brakes']);

  function renderStep3(over: Partial<ComponentProps<typeof Step3BillingWhenWho>>) {
    const values = {
      ...createInitialFormState('g-marikina'),
      issues: [{ ...createEmptyIssue(), categoryId: 'cat-brakes' }],
      mechanicIds: ['mech-ir'],
      mechanicsTouched: true,
    };
    const noop = () => {};
    return renderToStaticMarkup(
      createElement(Step3BillingWhenWho, {
        corporationsRead: idle,
        assigneesRead: { ...idle, loading: false },
        now: NOW,
        values,
        options: bundle.options,
        truck: null,
        garageName: 'Marikina',
        selectedSchedule: null,
        priorityDues: { CRITICAL: due, HIGH: due, MEDIUM: due, LOW: due },
        activeDueAt: due,
        workHours: 6,
        categories: bundle.categories,
        corporations: bundle.corporations,
        rankedAssignees: ranked,
        extraAssignees: [],
        searchHitIds: new Set<string>(),
        mechanicSearch: '',
        onMechanicSearch: () => {},
        comebackIds: new Set<string>(),
        droppedMechanicNote: null,
        validation: validateNewTicket(values, {
          truck: null,
          summary: null,
          options: bundle.options,
          now: NOW,
          driverOptional: false,
        }),
        showValidationErrors: false,
        onSelectPriority: noop,
        onToggleCustomDue: noop,
        onCustomDayChange: noop,
        onCustomTimeChange: noop,
        onAccountTypeChange: noop,
        onCorporationChange: noop,
        onToggleMechanic: noop,
        ...over,
      }),
    );
  }

  it('shows the latest fixes beside the open jobs, only for the ticket\u2019s systems', () => {
    const html = renderStep3({});
    expect(html).toContain('Open jobs');
    expect(html).toContain('Latest brakes fixes');

    const noSystem = renderStep3({
      values: { ...createInitialFormState('g-marikina'), mechanicIds: ['mech-ir'], mechanicsTouched: true },
    });
    expect(noSystem).not.toContain('Latest');
  });

  it('lists the garage only, finds other garages by the typed text and labels them', () => {
    const far = { ...ranked[0], id: 'mech-far', name: 'Juan Far', email: null, homeGarage: { id: 'g-pulilan', name: 'Pulilan' } };
    const plain = renderStep3({ extraAssignees: [far] });
    expect(plain).toContain('aria-label="Search mechanics"');
    expect(plain).not.toContain('Juan Far');

    const searched = renderStep3({ extraAssignees: [far], searchHitIds: new Set([far.id]), mechanicSearch: 'juan' });
    expect(searched).toContain('Juan Far');
    expect(searched).toContain('from Pulilan');
    // The garage's own mechanics are narrowed by the same text
    // (Isabel is still named in the selected panel, but has no row in the list)
    expect(searched.match(/role="checkbox"/g)).toHaveLength(2);
    expect(plain.match(/role="checkbox"/g)!.length).toBeGreaterThan(2);
  });

  it('hides Custom and the Who section without the permissions', () => {
    const html = renderStep3({ options: { ...bundle.options, canSetDueDate: false, canAssign: false } });
    expect(html).not.toContain('>Custom<');
    expect(html).not.toContain('aria-label="Who"');
    expect(html).not.toContain('aria-label="Selected mechanics"');
  });

  it('shows no date for a half typed custom due', () => {
    const html = renderStep3({
      activeDueAt: null,
      values: { ...createInitialFormState('g-marikina'), dueMode: 'custom', customDay: '2026-12-11', customTime: '1' },
    });
    expect(html).toContain('Pick a day and time');
    expect(html).not.toContain(', custom date');
  });

  it('renders the calendar trigger at touch height', () => {
    const html = renderToStaticMarkup(
      createElement(CustomCalendarPopover, { now: NOW, value: '2026-12-11', tripDays: new Set<string>(), onChange: () => {} }),
    );
    expect(html).toContain('Tomorrow');
    expect(html).toContain('h-11');
  });
});
