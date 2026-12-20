import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ShopContact } from './OutsideShopsSection';

describe('ShopContact', () => {
  const html = (contact: Parameters<typeof ShopContact>[0]['contact']) => renderToStaticMarkup(createElement(ShopContact, { contact }));
  it('links the phone number, or says VMMMS has no contact yet', () => {
    expect(html({ contactPerson: 'Ana Cruz', phone: '0917 555 0134', address: 'San Fernando' })).toMatch(/^Ana Cruz, <a href="tel:09175550134".*>0917 555 0134<\/a>, San Fernando$/);
    expect(html({ contactPerson: 'Ana Cruz', phone: null, address: 'San Fernando' })).toBe('Ana Cruz, San Fernando');
    expect(html(null)).toBe('Contact details not in VMMMS yet');
  });
});
