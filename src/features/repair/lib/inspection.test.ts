import { describe, expect, it } from 'vitest';
import type { ReferralInspectionData, ReferralMeasurement, ReferralPhoto } from '../../../lib/api/referralsApi';
import { findingPhotos, fuelLines, inspectionFacts, photoLines, readingChip, readingSentence, viewerPhoto, type ShownPhoto } from './inspection';

// covers: spec 0052 AC-2, AC-15, AC-16, AC-18 and AC-30 (the words of a VMMS inspection)

const reading = (over: Partial<ReferralMeasurement> = {}): ReferralMeasurement => ({
  label: 'Lining thickness',
  unit: 'mm',
  value: 2,
  min: 3,
  max: 12,
  outOfRange: true,
  ...over,
});

const photo = (id: string, over: Partial<ReferralPhoto> = {}): ReferralPhoto => ({
  id,
  checklistItemId: 'A1',
  fileName: 'pads.jpg',
  state: 'COPIED',
  reason: null,
  removed: false,
  url: 'https://blob/file',
  thumbnailUrl: null,
  ...over,
});

const referral = (over: Partial<ReferralInspectionData> = {}): ReferralInspectionData => ({
  id: 'r1',
  receivedAt: '2026-12-16T01:00:00Z',
  workOrderNumber: 'WO-1',
  odometerReading: 1,
  findings: [
    { checklistItemId: 'a1', label: 'Brake pads', note: null },
    { checklistItemId: 'b2', label: 'Lights', note: null },
  ],
  chiefMechanicRemarks: null,
  ...over,
});

describe('a reading', () => {
  it('says which limit it broke on the chip, and only the reading in range', () => {
    expect(readingChip(reading())).toBe('2 mm, below 3 mm');
    expect(readingChip(reading({ value: 13 }))).toBe('13 mm, above 12 mm');
    expect(readingChip(reading({ value: 5, outOfRange: false }))).toBe('5 mm');
    expect(readingChip(reading({ value: 5, unit: null, outOfRange: false }))).toBe('5');
  });

  it('names the allowed range in an issue line, with one limit or none', () => {
    expect(readingSentence(reading())).toBe('Reading 2 mm, allowed 3 to 12 mm');
    expect(readingSentence(reading({ max: null }))).toBe('Reading 2 mm, allowed 3 mm or more');
    expect(readingSentence(reading({ min: null }))).toBe('Reading 2 mm, allowed 12 mm or less');
    expect(readingSentence(reading({ min: null, max: null }))).toBe('Reading 2 mm');
  });
});

describe('inspectionFacts', () => {
  it('shows only the facts that came, in order', () => {
    expect(
      inspectionFacts({
        scheduleTitle: 'Monthly check',
        checklistType: 'Brakes',
        checklistVersion: 3,
        priority: 'HIGH',
        mechanicName: null,
        chiefMechanicName: 'Arturo',
        outsourcedProvider: null,
        garage: null,
      }),
    ).toEqual([
      { label: 'Schedule', value: 'Monthly check' },
      { label: 'Checklist', value: 'Brakes, version 3' },
      { label: 'VMMMS priority', value: 'High' },
      { label: 'Referred by', value: 'Arturo' },
    ]);
    expect(inspectionFacts(null)).toEqual([]);
    expect(inspectionFacts(undefined)).toEqual([]);
  });
});

describe('fuelLines', () => {
  const now = new Date('2026-12-16T04:00:00Z');
  const fuel = {
    entryDate: '2026-12-14',
    liters: 120,
    stationName: 'Petron Calamba',
    efficiencyKmPerL: 5.1,
    rollingAverageKmPerL: 7.8,
    thresholdPercent: 20,
    filledBy: 'Rodel',
  };

  it('compares the efficiency, then the fill up and who filled it', () => {
    expect(fuelLines({ fuel }, now)).toEqual([
      '5.1 km/L against a 7.8 km/L average (35% below; flags at 20%)',
      '120 L at Petron Calamba, Dec 14',
      'Filled by Rodel',
    ]);
  });

  it('leaves out what did not come', () => {
    const nothing = { entryDate: null, liters: null, stationName: null, efficiencyKmPerL: null, rollingAverageKmPerL: null, thresholdPercent: null, filledBy: null };
    expect(fuelLines({ fuel: nothing }, now)).toEqual([]);
    expect(fuelLines({ fuel: { ...nothing, liters: 80 } }, now)).toEqual(['80 L']);
    expect(fuelLines(null, now)).toEqual([]);
  });
});

describe('the photos', () => {
  it('says how many are still copying, not copied and cut', () => {
    const lines = photoLines({
      photos: [photo('1', { state: 'PENDING' }), photo('2', { state: 'FAILED' }), photo('3', { state: 'SKIPPED' }), photo('4')],
      photosCut: { kept: 20, sent: 27 },
    });
    expect(lines.copying).toBe('Copying 1 photo from VMMMS');
    expect(lines.missing).toBe('2 photos could not be copied from VMMMS');
    expect(lines.cut).toContain('20 of 27 photos');
    expect(photoLines({})).toEqual({ copying: null, missing: null, cut: null });
  });

  it('go under their finding, copied or removed on the ticket, never twice', () => {
    const data = referral({
      findings: [
        { checklistItemId: 'a1', label: 'Brake pads', note: null },
        { checklistItemId: 'a1', label: 'Brake pads again', note: null },
      ],
      photos: [photo('1'), photo('2', { removed: true, url: null }), photo('3', { state: 'PENDING', url: null })],
    });
    expect(findingPhotos(data, 0).map((p) => p.id)).toEqual(['1', '2']);
    expect(findingPhotos(data, 1)).toEqual([]);
    expect(findingPhotos(referral(), 0)).toEqual([]);
  });

  it('carry their finding into the viewer', () => {
    expect(viewerPhoto(referral(), photo('1') as ShownPhoto).fromVmms).toEqual({ workOrderNumber: 'WO-1', checklistLabel: 'Brake pads' });
  });
});
