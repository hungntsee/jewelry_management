import { describe, expect, it } from 'vitest';
import { parse } from 'lossless-json';
import { z } from 'zod';
import { exactNumberSchema, pageSchema, versionSchema } from '../../src/shared/schemas/contracts';
import { collectPages } from '../../src/shared/api/pagination';
import { imageSource } from '../../src/shared/utils/images';
import {
  apiFilters,
  filterSchema,
  readFilters,
} from '../../src/features/products/hooks/useProductFilters';
import { ids } from '../fixtures/catalog';

describe('API contracts and filters', () => {
  it('decodes database decimal scale without rounding', () =>
    expect(exactNumberSchema.parse(parse('890000.0000'))).toBe('890000'));
  it('preserves Int64 versions above Number.MAX_SAFE_INTEGER', () =>
    expect(versionSchema.parse(parse('9223372036854775807'))).toBe('9223372036854775807'));
  it('rejects out-of-range resource versions', () =>
    expect(versionSchema.safeParse('9223372036854775808').success).toBe(false));
  it.each(['1.0', '1.5', '0', '-1'])('rejects invalid version %s', (value) =>
    expect(versionSchema.safeParse(parse(value)).success).toBe(false),
  );
  it('rejects a noncanonical version string', () =>
    expect(versionSchema.safeParse('01').success).toBe(false));
  it('rejects inconsistent pagination metadata', () =>
    expect(
      pageSchema(z.string()).safeParse({ items: [], pageSize: 20, nextCursor: null, hasMore: true })
        .success,
    ).toBe(false));
  it('loads reference options across every cursor page', async () => {
    const calls: (string | undefined)[] = [];
    const items = await collectPages(async (cursor) => {
      calls.push(cursor);
      return cursor
        ? { items: ['B'], pageSize: 1, nextCursor: null, hasMore: false }
        : { items: ['A'], pageSize: 1, nextCursor: ids.category, hasMore: true };
    });
    expect(items).toEqual(['A', 'B']);
    expect(calls).toEqual([undefined, ids.category]);
  });
  it('detects repeated cursors', async () =>
    expect(
      collectPages(async () => ({
        items: ['A'],
        pageSize: 1,
        nextCursor: ids.category,
        hasMore: true,
      })),
    ).rejects.toThrow('cursor'));
  it('allows an unfiltered list', () => {
    const value = readFilters(new URLSearchParams(), true);
    expect(filterSchema.safeParse(value).success).toBe(true);
    expect(apiFilters(value, true)).toEqual({ currency: 'USD' });
  });
  it('omits management-only visibility from public requests', () => {
    const value = readFilters(new URLSearchParams('isVisible=false'), true);
    expect(apiFilters(value, true)).not.toHaveProperty('isVisible');
  });
  it('validates each optional ID independently', () => {
    const value = readFilters(new URLSearchParams(`categoryId=${ids.category}`), true);
    expect(filterSchema.safeParse(value).success).toBe(true);
    value.materialId = 'bad';
    expect(filterSchema.safeParse(value).success).toBe(false);
  });
  it('compares price ranges exactly', () => {
    const value = readFilters(
      new URLSearchParams('currency=USD&minPrice=99999999999999.99&maxPrice=99999999999999.98'),
      true,
    );
    expect(filterSchema.safeParse(value).success).toBe(false);
  });
  it('routes seed image URLs through the same-origin proxy', () =>
    expect(imageSource('http://localhost:5080/demo/images/ring.svg')).toBe(
      '/demo/images/ring.svg',
    ));
  it('preserves external image URLs', () =>
    expect(imageSource('https://images.example.com/ring.jpg')).toBe(
      'https://images.example.com/ring.jpg',
    ));
  it('rejects script URLs', () => expect(imageSource('javascript:alert(1)')).toBeUndefined());
});
