import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { computeDueAt } from '../lib/computeDueAt';
import { attachLastOnTruck, buildNewTicketFixtures, searchFixtureGuides } from './testFixtures';
import {
  PRIORITY_ORDER,
  comebackMechanicIds,
  createEmptyIssue,
  createInitialFormState,
  rankAssignees,
  validateNewTicket,
} from './logic';
import { Step1Truck } from './Step1Truck';
import { Step2Issues } from './Step2Issues';
import { Step3BillingWhenWho } from './Step3BillingWhenWho';
import type { PriorityLevel } from '../../../types';

const idle = { failed: false, retry: () => {} };
const NOW = new Date('2026-12-10T01:40:00.000Z');
const ISO_DATE_RE = /\b20\d{2}-\d{2}-\d{2}\b/;

describe('new-ticket step renders (spec 0048 AC-1 to AC-21)', () => {
  const bundle = buildNewTicketFixtures(NOW);
  const ncv = bundle.trucks.find((t) => t.id === 'veh-ncv-3390')!;
  const ndg = bundle.trucks.find((t) => t.id === 'veh-ndg-5821')!;
  const ncvSummary = bundle.summariesByVehicleId[ncv.id];
  const ndgSummary = bundle.summariesByVehicleId[ndg.id];

  it('renders Step 1 picked truck and open-ticket truck with no ISO dates or shortcut hints', () => {
    const values = {
      ...createInitialFormState('g-marikina'),
      vehicleId: ncv.id,
      odometerReading: '148310',
      driverId: 'drv-ar',
      driverLabel: 'Arnel Bautista',
    };
    const validation = validateNewTicket(values, {
      truck: ncv,
      summary: ncvSummary,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(Step1Truck, {
          summaryRead: idle,
          lastDriver: null,
          lastDriverLoading: false,
          driversRead: idle,
          now: NOW,
          values,
          garages: bundle.garages,
          trucks: bundle.trucks,
          tripsByVehicleId: bundle.tripsByVehicleId,
          tripsLoading: false,
          highlightedId: ncv.id,
          search: '',
          onSearchChange: () => {},
          previewSummary: ncvSummary,
          selectedSchedule: bundle.schedulesByVehicleId[ncv.id],
          drivers: bundle.drivers,
          driverOptional: false,
          validation,
          showValidationErrors: false,
          onHighlightChange: () => {},
          onGarageChange: () => {},
          onPickTruck: () => {},
          onOdometerChange: () => {},
          onSelectDriver: () => {},
          onDriverSearchChange: () => {},
          onToggleAddingDriver: () => {},
          onNewDriverNameChange: () => {},
          onNewDriverLicenseChange: () => {},
        }),
      ),
    );

    expect(html).toContain('NCV 3390');
    expect(html).toContain('Ready for a new ticket');
    expect(html).toContain('Tomorrow 14:00');
    expect(html).toContain('2 more this week');
    expect(html).toContain('Already in repair');
    expect(html).not.toMatch(ISO_DATE_RE);
    expect(html).not.toContain('<kbd');

    // Open ticket panel (AC-4)
    const openValues = { ...createInitialFormState('g-marikina'), vehicleId: ndg.id };
    const openValidation = validateNewTicket(openValues, {
      truck: ndg,
      summary: ndgSummary,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });
    const openHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(Step1Truck, {
          summaryRead: idle,
          lastDriver: null,
          lastDriverLoading: false,
          driversRead: idle,
          now: NOW,
          values: openValues,
          garages: bundle.garages,
          trucks: bundle.trucks,
          tripsByVehicleId: bundle.tripsByVehicleId,
          tripsLoading: false,
          highlightedId: ndg.id,
          search: '',
          onSearchChange: () => {},
          previewSummary: ndgSummary,
          selectedSchedule: bundle.schedulesByVehicleId[ndg.id],
          drivers: bundle.drivers,
          driverOptional: false,
          validation: openValidation,
          showValidationErrors: false,
          onHighlightChange: () => {},
          onGarageChange: () => {},
          onPickTruck: () => {},
          onOdometerChange: () => {},
          onSelectDriver: () => {},
          onDriverSearchChange: () => {},
          onToggleAddingDriver: () => {},
          onNewDriverNameChange: () => {},
          onNewDriverLicenseChange: () => {},
        }),
      ),
    );
    expect(openHtml).toContain('Add the new issues to this ticket');
    expect(openHtml).toContain('REP-20261127-5EBC');
    expect(openHtml).not.toMatch(ISO_DATE_RE);
  });

  it('names a picked driver the first page of drivers leaves out, and says the make once', () => {
    const truck = { ...ncv, make: 'Toyota', model: 'Toyota Hilux' };
    const values = {
      ...createInitialFormState('g-marikina'),
      vehicleId: truck.id,
      odometerReading: '148310',
      driverId: 'drv-not-listed',
      driverLabel: 'Romeo Lagman',
    };
    const validation = validateNewTicket(values, {
      truck,
      summary: ncvSummary,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });
    const render = (lastDriver: { id: string; name: string; licenseNumber: string } | null) =>
      renderToStaticMarkup(
        createElement(
          MemoryRouter,
          null,
          createElement(Step1Truck, {
            summaryRead: idle,
            lastDriver: lastDriver
              ? {
                  bms: 'OK' as const,
                  lastTrip: null,
                  lastTicket: { driverId: lastDriver.id, name: lastDriver.name, licenseNumber: lastDriver.licenseNumber, at: '2026-11-02T02:00:00Z', repairNumber: 'REP-1' },
                  prefill: 'LAST_TICKET' as const,
                }
              : null,
            lastDriverLoading: false,
            driversRead: idle,
            now: NOW,
            values,
            garages: bundle.garages,
            trucks: [truck],
            tripsByVehicleId: bundle.tripsByVehicleId,
            tripsLoading: false,
            highlightedId: truck.id,
            search: '',
            onSearchChange: () => {},
            previewSummary: ncvSummary,
            selectedSchedule: bundle.schedulesByVehicleId[truck.id],
            drivers: bundle.drivers,
            driverOptional: false,
            validation,
            showValidationErrors: false,
            onHighlightChange: () => {},
            onGarageChange: () => {},
            onPickTruck: () => {},
            onOdometerChange: () => {},
            onSelectDriver: () => {},
            onDriverSearchChange: () => {},
            onToggleAddingDriver: () => {},
            onNewDriverNameChange: () => {},
            onNewDriverLicenseChange: () => {},
          }),
        ),
      );

    const asLast = render({ id: 'drv-not-listed', name: 'Romeo Lagman', licenseNumber: 'N01-00-000001' });
    expect(asLast).toContain('Romeo Lagman (drove it last, repair Nov 2');
    expect(asLast).not.toContain('>drv-not-listed<');
    const picked = render(null);
    expect(picked).toContain('Romeo Lagman');
    expect(picked).not.toContain('>drv-not-listed<');
    expect(picked).toContain('Toyota Hilux');
    expect(picked).not.toContain('Toyota Toyota');
  });

  it('renders Step 2 with comeback card, Common chips, Suggested guides and Earlier repairs', () => {
    const issues = [
      {
        ...createEmptyIssue(),
        description: 'Brakes squeal and the pedal feels soft when loaded',
        knowledgeEntryId: 'kb-brake-pads',
        categoryId: 'cat-brakes',
        rootCause: 'Worn pads or shoes',
      },
      {
        ...createEmptyIssue(),
        description: 'Left headlight flickers on rough roads',
      },
    ];
    const matches = searchFixtureGuides(bundle.entries, issues[0].description, issues[0].categoryId);

    const html = renderToStaticMarkup(
      createElement(Step2Issues, {
        categoriesRead: idle,
        entriesRead: idle,
        guideRead: idle,
        now: NOW,
        truck: ncv,
        summary: ncvSummary,
        issues,
        openIssueIndex: 0,
        categories: bundle.categories,
        entries: bundle.entries,
        guideMatches: matches,
        aiHelp: null,
        knowledgeEnabled: true,
        showValidationErrors: false,
        onOpenIssueChange: () => {},
        onAddIssue: () => {},
        onRemoveIssue: () => {},
        onUpdateIssue: () => {},
        onApplyGuide: () => {},
        onUnlinkGuide: () => {},
        onPickCommonChip: () => {},
      }),
    );

    expect(html).toContain('Help for issue 1');
    expect(html).toContain('Comeback.');
    expect(html).toContain('REP-20261124-B3KD');
    expect(html).toContain('Isabel Reyes');
    expect(html).toContain('Common on Isuzu Elf NKR');
    expect(html).toContain('Earlier on NCV 3390');
    expect(html).toContain('Needs a system');
    expect(html).not.toMatch(ISO_DATE_RE);
  });

  it('renders Step 3 Suggested tag, When card, Best fit, comeback flag and multi-mechanic panel without Lead', () => {
    const priorityDues = {} as Record<PriorityLevel, Date>;
    for (const p of PRIORITY_ORDER) {
      priorityDues[p] = new Date(
        computeDueAt({
          priority: p,
          issues: [{ guideTypicalHours: 4.5 }, { guideTypicalHours: 2.5 }],
          settings: {
            priorityHours: bundle.options.priorityHours,
            maxIssueHours: bundle.options.maxIssueHours,
          },
          now: NOW,
        }).dueAt,
      );
    }

    const marikina = attachLastOnTruck(bundle.assigneesByGarageId['g-marikina'], ncvSummary);
    const systems = ['cat-brakes', 'cat-electrical'];
    const ranked = rankAssignees(marikina, systems);
    const comebacks = comebackMechanicIds(ncvSummary, systems);

    const baseValues = {
      ...createInitialFormState('g-marikina'),
      vehicleId: ncv.id,
      odometerReading: '148310',
      driverId: 'drv-ar',
      driverLabel: 'Arnel Bautista',
      issues: [
        { ...createEmptyIssue(), description: 'Brakes squeal', knowledgeEntryId: 'kb-brake-pads', categoryId: 'cat-brakes', rootCause: 'Worn pads or shoes' },
        { ...createEmptyIssue(), description: 'Headlight flickers', knowledgeEntryId: 'kb-headlight-wiring', categoryId: 'cat-electrical', rootCause: 'Lights fault' },
      ],
      priority: 'MEDIUM' as const,
      mechanicIds: ['mech-pm'],
      mechanicsTouched: false,
    };

    const validation = validateNewTicket(baseValues, {
      truck: ncv,
      summary: ncvSummary,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });

    const singleHtml = renderToStaticMarkup(
      createElement(Step3BillingWhenWho, {
        corporationsRead: idle,
        assigneesRead: { ...idle, loading: false },
        now: NOW,
        values: baseValues,
        options: bundle.options,
        truck: ncv,
        garageName: 'Marikina',
        selectedSchedule: bundle.schedulesByVehicleId[ncv.id],
        priorityDues,
        activeDueAt: priorityDues.MEDIUM,
        workHours: 7,
        categories: bundle.categories,
        corporations: bundle.corporations,
        rankedAssignees: ranked,
        extraAssignees: [],
        searchHitIds: new Set<string>(),
        mechanicSearch: '',
        onMechanicSearch: () => {},
        comebackIds: comebacks,
        droppedMechanicNote: null,
        validation,
        showValidationErrors: false,
        onSelectPriority: () => {},
        onToggleCustomDue: () => {},
        onCustomDayChange: () => {},
        onCustomTimeChange: () => {},
        onAccountTypeChange: () => {},
        onCorporationChange: () => {},
        onToggleMechanic: () => {},
      }),
    );

    // The tag sits on the High card and no other
    const cards = [...singleHtml.matchAll(/<button[^>]*role="radio".*?<\/button>/g)].map((m) => m[0]);
    expect(cards).toHaveLength(4);
    expect(cards.map((card) => card.includes('>Suggested<'))).toEqual([false, true, false, false]);
    expect(singleHtml).toContain('Suggested: High, the lowest priority due before the BMS trip.');
    expect(singleHtml).toContain('Best fit');
    expect(singleHtml).toContain('Did the fix that came back');
    expect(singleHtml).toContain('Can start and finish today');
    expect(singleHtml).toContain('BMS trip');
    expect(singleHtml).toContain('Tomorrow 14:00');
    // Custom is a toggle beside the radio group, not a second checked radio
    expect(singleHtml).toMatch(/<button type="button" aria-pressed="false"/);
    expect(singleHtml.match(/aria-checked="true"[^>]*role="radio"|role="radio" aria-checked="true"/g)).toHaveLength(1);
    expect(singleHtml).not.toMatch(ISO_DATE_RE);

    // Multi-mechanic panel (AC-16): 3 mechanics, no Lead label
    const multiValues = {
      ...baseValues,
      mechanicIds: ['mech-do', 'mech-ir', 'mech-cs'],
      mechanicsTouched: true,
    };
    const multiHtml = renderToStaticMarkup(
      createElement(Step3BillingWhenWho, {
        corporationsRead: idle,
        assigneesRead: { ...idle, loading: false },
        now: NOW,
        values: multiValues,
        options: bundle.options,
        truck: ncv,
        garageName: 'Marikina',
        selectedSchedule: bundle.schedulesByVehicleId[ncv.id],
        priorityDues,
        activeDueAt: priorityDues.MEDIUM,
        workHours: 7,
        categories: bundle.categories,
        corporations: bundle.corporations,
        rankedAssignees: ranked,
        extraAssignees: [],
        searchHitIds: new Set<string>(),
        mechanicSearch: '',
        onMechanicSearch: () => {},
        comebackIds: comebacks,
        droppedMechanicNote: null,
        validation,
        showValidationErrors: false,
        onSelectPriority: () => {},
        onToggleCustomDue: () => {},
        onCustomDayChange: () => {},
        onCustomTimeChange: () => {},
        onAccountTypeChange: () => {},
        onCorporationChange: () => {},
        onToggleMechanic: () => {},
      }),
    );

    expect(multiHtml).toContain('3 mechanics');
    expect(multiHtml).toContain('Can start now');
    expect(multiHtml).toContain('Their open jobs, soonest first');
    expect(multiHtml).not.toContain('Lead');
    expect(multiHtml).not.toMatch(ISO_DATE_RE);
  });
});
