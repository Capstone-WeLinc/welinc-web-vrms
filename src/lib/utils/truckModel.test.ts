import { describe, expect, it } from 'vitest';
import { truckModelText } from './truckModel';

describe('truckModelText', () => {
  it('says the make once when the model already starts with it', () => {
    expect(truckModelText('Isuzu', 'Isuzu Forward FRR')).toBe('Isuzu Forward FRR');
    expect(truckModelText('Mitsubishi', 'Mitsubishi Fuso FE')).toBe('Mitsubishi Fuso FE');
    expect(truckModelText('Mitsubishi Fuso', 'Mitsubishi Fuso FE')).toBe('Mitsubishi Fuso FE');
    expect(truckModelText('Mitsubishi Mitsubishi Fuso Canter FE71')).toBe('Mitsubishi Fuso Canter FE71');
  });

  it('leaves the rest as it is', () => {
    expect(truckModelText('Isuzu', 'Elf NKR')).toBe('Isuzu Elf NKR');
    expect(truckModelText(null, 'Elf')).toBe('Elf');
    expect(truckModelText('Hino', 'Hinomoto 5')).toBe('Hino Hinomoto 5');
    expect(truckModelText(null, undefined)).toBe('');
  });
});
