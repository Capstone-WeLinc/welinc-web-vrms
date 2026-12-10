import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { IssueHintsResult } from '../../../lib/api/aiApi';
import { buildAiHelp, buildOffers, createEmptyIssue, type AiHelp } from './logic';
import { Step2Issues } from './Step2Issues';
import { buildNewTicketFixtures, searchFixtureGuides } from './testFixtures';

const NOW = new Date('2026-12-10T01:40:00.000Z');
const idle = { failed: false, retry: () => {} };
const bundle = buildNewTicketFixtures(NOW);
const entries = new Map(bundle.entries.map((e) => [e.id, e]));
const categories = new Map(bundle.categories.map((c) => [c.id, c]));

const hints = (patch: Partial<IssueHintsResult> = {}): IssueHintsResult => ({
  meaning: true,
  knownFixes: [{ entryId: 'kb-brake-pads', name: 'Brake pad replacement', match: 86 }],
  alreadyListed: [],
  alreadyOpen: [],
  repeat: [],
  ...patch,
});

const text = 'Brakes squeal and the pedal feels soft when loaded';
const matches = searchFixtureGuides(bundle.entries, text, 'cat-brakes');

function renderStep2(aiHelp: AiHelp | null, knowledgeEntryId = '') {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(Step2Issues, {
        categoriesRead: idle,
        entriesRead: idle,
        guideRead: idle,
        now: NOW,
        truck: null,
        summary: null,
        issues: [{ ...createEmptyIssue(), description: text, knowledgeEntryId }],
        openIssueIndex: 0,
        categories: bundle.categories,
        entries: bundle.entries,
        guideMatches: matches,
        aiHelp,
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
    ),
  );
}

describe('AI hints on step 2 (spec 0042, AC-15, AC-16)', () => {
  it('gives each known fix the system of its guide, three at most', () => {
    const many = ['kb-brake-pads', 'kb-missing', 'kb-brake-pads', 'kb-brake-pads', 'kb-brake-pads'];
    const help = buildAiHelp(hints({ knownFixes: many.map((entryId) => ({ entryId, name: 'Fix', match: 70 })) }), entries, categories);
    expect(help?.guides).toHaveLength(2);
    expect(help?.guides[0]).toMatchObject({ id: 'kb-brake-pads', categoryId: 'cat-brakes', categoryName: 'Brakes', match: 70 });
  });

  it('is nothing with no hints, word matches, an empty answer or the knowledge base off', () => {
    expect(buildAiHelp(null, entries, categories)).toBeNull();
    expect(buildAiHelp(hints({ meaning: false }), entries, categories)).toBeNull();
    expect(buildAiHelp(hints({ knownFixes: [] }), entries, categories)).toBeNull();
    expect(buildAiHelp(hints(), new Map(), categories)).toBeNull();
    // Warnings still show with no guide to offer
    expect(buildAiHelp(hints({ alreadyListed: [1] }), new Map(), categories)?.alreadyListed).toEqual([1]);
  });

  it('shows the card above Suggested guides and lists no guide twice', () => {
    const html = renderStep2(buildAiHelp(hints(), entries, categories));
    expect(html).toContain('AI suggestions');
    expect(html).toContain('86% match');
    expect(html.indexOf('AI suggestions')).toBeLessThan(html.indexOf('Suggested guides'));
    expect(matches.map((m) => m.id)).toContain('kb-brake-pads');
    const rows = (markup: string) => markup.split(`>${entries.get('kb-brake-pads')!.name}<`).length - 1;
    expect(rows(renderStep2(null))).toBe(1);
    expect(rows(html)).toBe(1);
  });

  it('marks the used guide, and warns of a listed issue and a repeat repair', () => {
    const help = buildAiHelp(
      hints({ alreadyListed: [2], repeat: [{ ticketId: 't1', repairNumber: 'REP-1', issue: 1, daysAgo: 1 }] }),
      entries,
      categories,
    );
    const html = renderStep2(help, 'kb-brake-pads');
    expect(html).toContain('Used');
    expect(html).toContain('Already listed: issue 2');
    expect(html).toContain('Repeat repair: same fix closed 1 day ago on');
    expect(html).toContain('href="/repairs/t1"');
  });

  it('leaves the panel as it was with no hints', () => {
    const html = renderStep2(null);
    expect(html).not.toContain('AI suggestions');
    expect(html).toContain('Suggested guides');
  });

  it('offers the AI guides first, each guide once, five at most', () => {
    expect(buildOffers(['a', 'b'], ['b', 'c', 'd', 'e', 'f'])).toEqual(
      ['a', 'b', 'c', 'd', 'e'].map((entryId, i) => ({
        entryId,
        rank: i + 1,
        source: i < 2 ? 'AI' : 'WORD_SEARCH',
        surface: 'AI_TYPING',
      })),
    );
    expect(buildOffers([], [])).toEqual([]);
  });
});
