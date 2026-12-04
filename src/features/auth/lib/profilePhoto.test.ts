import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { OwnPhoto } from '../../../components/layout/OwnPhoto';
import { useAuthStore } from '../../../store/authStore';
import { centreSquare, photoUrl } from './profilePhoto';

// covers: suite spec 0021, AC-1, AC-2

afterEach(() => useAuthStore.setState({ picture: null }));

describe('photoUrl', () => {
  it('takes only welinc-auth’s stored form', () => {
    expect(photoUrl('/uploads/profiles/a.jpg')).toMatch(/\/uploads\/profiles\/a\.jpg$/);
    expect(photoUrl('https://elsewhere.test/a.jpg')).toBeNull();
    expect(photoUrl(null)).toBeNull();
  });
});

describe('centreSquare', () => {
  it('cuts the middle of a wide and a tall photo', () => {
    expect(centreSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
    expect(centreSquare(300, 500)).toEqual({ x: 0, y: 100, side: 300 });
  });
});

describe('OwnPhoto', () => {
  // renderToStaticMarkup reads zustand's initial state, so a set photo can't be rendered here
  it('shows initials with no photo', () => {
    const html = renderToStaticMarkup(createElement(OwnPhoto, { name: 'Ana Cruz' }));
    expect(html).toContain('AC');
    expect(html).not.toContain('<img');
  });
});
