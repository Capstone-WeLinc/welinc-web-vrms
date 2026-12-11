import { describe, expect, it } from 'vitest';
import { targetPath } from './notificationDisplay';

describe('targetPath', () => {
  it('opens the ticket', () => {
    expect(targetPath({ type: 'REPAIR_TICKET', id: 't 1' })).toBe('/repairs/t%201');
  });

  it('opens the guide an unsafe flag was about', () => {
    expect(targetPath({ type: 'KNOWLEDGE_ENTRY', id: 'e-1' })).toBe('/knowledge-base/e-1');
  });

  it('does not navigate for an unknown type or no target', () => {
    expect(targetPath({ type: 'SOMETHING_NEW', id: 'x' })).toBeNull();
    expect(targetPath(null)).toBeNull();
  });
});
