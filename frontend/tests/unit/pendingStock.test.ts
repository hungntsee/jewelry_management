import { describe, expect, it } from 'vitest';
import {
  clearPendingStock,
  loadPendingStock,
  pendingKey,
  persistPendingStock,
} from '../../src/features/inventory/utils/pendingStock';
import type { PendingStock } from '../../src/features/inventory/types/stock';
import { ids } from '../fixtures/catalog';

const pending: PendingStock = {
  key: ids.adjustment,
  productId: ids.product,
  version: '9223372036854775806',
  body: { variantId: ids.variant, delta: -1, reason: 'Stock correction' },
};
describe('pending stock storage', () => {
  it('preserves the exact retry key, version and payload', () => {
    persistPendingStock(pending);
    expect(loadPendingStock(ids.product)).toEqual(pending);
  });
  it('rejects zero-quantity pending requests', () =>
    expect(() =>
      persistPendingStock({ ...pending, body: { ...pending.body, delta: 0 } }),
    ).toThrow());
  it('rejects records belonging to another product', () => {
    sessionStorage.setItem(pendingKey(ids.category), JSON.stringify(pending));
    expect(() => loadPendingStock(ids.category)).toThrow('another product');
  });
  it('surfaces corrupted storage', () => {
    sessionStorage.setItem(pendingKey(ids.product), '{');
    expect(() => loadPendingStock(ids.product)).toThrow();
  });
  it('does not hide storage failures', () => {
    const storage = {
      setItem() {
        throw new Error('Quota exceeded');
      },
    } as unknown as Storage;
    expect(() => persistPendingStock(pending, storage)).toThrow('Quota');
  });
  it('clears only the completed product operation', () => {
    persistPendingStock(pending);
    sessionStorage.setItem('unrelated', 'keep');
    clearPendingStock(ids.product);
    expect(loadPendingStock(ids.product)).toBeNull();
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
  });
});
