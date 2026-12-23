import { describe, expect, it } from 'vitest';
import {
  calculateLineTotal,
  isValidIndianPhone,
  isValidPin,
  isValidPositiveQuantity,
} from './validation';

describe('checkout validation', () => {
  it('accepts valid Indian mobile numbers', () => {
    expect(isValidIndianPhone('9876543210')).toBe(true);
    expect(isValidIndianPhone('+91 98765 43210')).toBe(true);
  });

  it('rejects invalid mobile numbers and PINs', () => {
    expect(isValidIndianPhone('1234567890')).toBe(false);
    expect(isValidIndianPhone('98765')).toBe(false);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('1234')).toBe(true);
  });

  it('accepts only positive finite quantities', () => {
    expect(isValidPositiveQuantity(1.25)).toBe(true);
    expect(isValidPositiveQuantity(0)).toBe(false);
    expect(isValidPositiveQuantity(Number.NaN)).toBe(false);
  });

  it('calculates line totals and rounds currency safely', () => {
    expect(calculateLineTotal(1.5, 40)).toBe(60);
    expect(calculateLineTotal(0.333, 19.99)).toBe(6.66);
  });
});
