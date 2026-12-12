import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StatusBadge } from './StatusBadge';

const classes = (status: string) => renderToStaticMarkup(createElement(StatusBadge, { status })).match(/class="([^"]*)"/)?.[1] ?? '';
const hue = (status: string) => classes(status).match(/bg-status-([a-z-]+)-bg/)?.[1];

// covers: list board r1, status pill hues
describe('StatusBadge', () => {
  it('gives the board its hues: Open grey, Assigned teal, In progress navy, Pending approval amber, For verification violet', () => {
    expect(hue('OPEN')).toBe('open');
    expect(hue('ASSIGNED')).toBe('assigned');
    expect(hue('IN_PROGRESS')).toBe('in-progress');
    expect(hue('PENDING_APPROVAL')).toBe('pending');
    expect(hue('FOR_VERIFICATION')).toBe('for-verification');
  });

  it('gives every open ticket status a hue of its own', () => {
    const open = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'OUTSOURCED', 'PENDING_APPROVAL', 'FOR_VERIFICATION'];
    expect(new Set(open.map(hue)).size).toBe(open.length);
    expect(hue('ON_HOLD')).toBe('on-hold');
    expect(hue('OUTSOURCED')).toBe('outsourced');
  });

  it('keeps Closed green and Cancelled slate, and an unknown status slate', () => {
    expect(hue('CLOSED')).toBe('completed');
    expect(hue('CANCELLED')).toBe('cancelled');
    expect(hue('SOMETHING_NEW')).toBe('cancelled');
  });

  it('pairs each tint with its own text colour', () => {
    for (const status of ['OPEN', 'ASSIGNED', 'ON_HOLD', 'OUTSOURCED']) {
      const name = hue(status);
      expect(classes(status)).toContain(`text-status-${name}-fg`);
    }
  });
});
