import { describe, expect, it } from 'vitest';
import { stringify } from 'lossless-json';
import {
  compareAmounts,
  exactAmount,
  formatMoney,
  validAmount,
} from '../../src/shared/utils/money';

describe('exact prices', () => {
  it('formats high USD values without losing cents', () =>
    expect(formatMoney('99999999999999.99', 'USD')).toBe('$99,999,999,999,999.99'));
  it('pads USD cents', () => expect(formatMoney('35.5', 'USD')).toBe('$35.50'));
  it.each([
    ['0', 'USD'],
    ['-1', 'USD'],
    ['1.005', 'USD'],
    ['1.001', 'USD'],
    ['100000000000000', 'USD'],
    ['1e4', 'USD'],
  ] as const)('rejects invalid price %s %s', (value, currency) =>
    expect(validAmount(value, currency)).toBe(false),
  );
  it('accepts the largest supported two-decimal USD value', () =>
    expect(validAmount('99999999999999.99', 'USD')).toBe(true));
  it('serialises decimals as exact numeric literals', () =>
    expect(stringify({ amount: exactAmount('99999999999999.99') })).toBe(
      '{"amount":99999999999999.99}',
    ));
  it('compares high values exactly', () =>
    expect(compareAmounts('99999999999999.98', '99999999999999.99')).toBe(-1));
});
