import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DndContext } from '@dnd-kit/core';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { Attachment } from '../../../lib/api/attachmentsApi';
import { PhotoThumb } from './PhotoThumb';

// The dialog renders through a portal, which static markup leaves out: show its parts in place
vi.mock('../../../components/shared/ResponsiveDialog', async () => {
  const { createElement: h } = await import('react');
  return {
    ResponsiveDialog: (props: { title: string; description: string; children: unknown; footer: unknown }) =>
      h('div', null, h('h2', null, props.title), h('p', null, props.description), props.children as never, props.footer as never),
  };
});
import { RemovePhotoReasonDialog } from './RemovePhotoReasonDialog';

// An unlocked closed ticket: Remove shows on exactly the photos the server marks removable (an
// After photo added since the unlock), and it asks why

const photo = (over: Partial<Attachment>): Attachment => ({
  id: 'p1',
  kind: 'PROOF',
  issueId: null,
  fileName: 'after.jpg',
  mimeType: 'image/jpeg',
  sizeBytes: 1,
  width: 1,
  height: 1,
  uploadedBy: { id: 'u', name: 'Jo' },
  createdAt: '2026-12-11T02:00:00Z',
  url: 'https://blob/after.jpg',
  thumbnailUrl: 'https://blob/after.webp',
  canRemove: false,
  canMove: false,
  returnedAfter: false,
  ...over,
});

const thumb = (p: Attachment) =>
  renderToStaticMarkup(
    createElement(TooltipProvider, null, createElement(DndContext, null, createElement(PhotoThumb, { photo: p, groupLabel: 'After', onOpen: () => {}, onRemove: () => {}, onLinkError: () => Promise.resolve() }))),
  );

describe('Remove on an unlocked closed ticket’s photos', () => {
  it('shows on an After photo added since the unlock, and on no other', () => {
    expect(thumb(photo({ id: 'new', canRemove: true }))).toContain('aria-label="Remove ');
    expect(thumb(photo({ id: 'old', canRemove: false }))).not.toContain('aria-label="Remove ');
    expect(thumb(photo({ id: 'before', kind: 'VEHICLE_PHOTO', canRemove: false }))).not.toContain('aria-label="Remove ');
  });
});

describe('RemovePhotoReasonDialog', () => {
  it('asks for the reason an unlocked closed ticket’s edits need', () => {
    const html = renderToStaticMarkup(createElement(RemovePhotoReasonDialog, { open: true, onOpenChange: () => {}, onRemove: () => Promise.resolve(null) }));
    expect(html).toContain('Remove this photo?');
    expect(html).toContain('Reason for the change');
    expect(html).toContain('5 to 500 characters');
    expect(html).toContain('>Remove</button>');
  });
});
