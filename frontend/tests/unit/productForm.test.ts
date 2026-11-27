import { describe, expect, it } from 'vitest';
import { stringify } from 'lossless-json';
import {
  productFormSchema,
  parseInformation,
} from '../../src/features/products/schemas/productSchemas';
import { formValues, newVariant } from '../../src/features/products/utils/formValues';
import { productPayload } from '../../src/features/products/api/productApi';
import { product, ids } from '../fixtures/catalog';
import { stockFormSchema } from '../../src/features/inventory/schemas/stockSchemas';

function validForm() {
  return structuredClone(formValues(product));
}
describe('product form rules', () => {
  it('accepts an existing product', () =>
    expect(productFormSchema.safeParse(validForm()).success).toBe(true));
  it('requires at least one material', () => {
    const v = validForm();
    v.materialIds = [];
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('requires at least one variant', () => {
    const v = validForm();
    v.variants = [];
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('rejects duplicate case-insensitive size codes', () => {
    const v = validForm();
    v.variants.push({
      ...v.variants[0],
      id: undefined,
      sku: 'OTHER',
      sizeCode: '5',
      initialQuantity: '0',
    });
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('rejects duplicate normalised SKUs', () => {
    const v = validForm();
    v.variants.push({
      ...v.variants[0],
      id: undefined,
      sku: 'jwl-rng-001-5',
      sizeCode: '6',
      initialQuantity: '0',
    });
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('keeps ONE_SIZE exclusive', () => {
    const v = validForm();
    v.variants.push({
      ...v.variants[0],
      id: undefined,
      sku: 'OTHER',
      sizeCode: 'one_size',
      initialQuantity: '0',
    });
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('rejects an invalid optional USD list price', () => {
    const v = validForm();
    v.variants[0].listUsd = '1.001';
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('rejects unsafe image protocols', () => {
    const v = validForm();
    v.images = [{ url: 'javascript:alert(1)', altText: '' }];
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('enforces image count', () => {
    const v = validForm();
    v.images = Array.from({ length: 11 }, () => ({
      url: 'https://example.com/ring.png',
      altText: '',
    }));
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it('checks initial quantities for new sizes', () => {
    const v = validForm();
    v.variants.push({
      ...newVariant(),
      sku: 'NEW-SKU',
      sizeCode: '6',
      sellingUsd: '36',
      initialQuantity: '-1',
    });
    expect(productFormSchema.safeParse(v).success).toBe(false);
  });
  it.each(['abc', '1.5', '1e3', ''])('rejects invalid quantity %s without throwing', (quantity) => {
    const v = validForm();
    v.variants[0].id = undefined;
    v.variants[0].initialQuantity = quantity;
    expect(productFormSchema.safeParse(v).success).toBe(false);
    expect(
      stockFormSchema.safeParse({
        variantId: ids.variant,
        direction: 'add',
        quantity,
        reason: 'Stock received',
      }).success,
    ).toBe(false);
  });
  it('preserves IDs and excludes readonly stock fields on existing variants', () => {
    const payload = productPayload(validForm());
    expect(payload.variants[0]).toHaveProperty('id', product.variants[0].id);
    expect(payload.variants[0]).not.toHaveProperty('initialQuantity');
    expect(payload.variants[0]).not.toHaveProperty('stockOnHand');
    expect(payload).not.toHaveProperty('version');
  });
  it('assigns contiguous image positions after reordering', () => {
    const v = validForm();
    v.images = [
      { url: 'https://example.com/b.png', altText: 'B' },
      { url: 'https://example.com/a.png', altText: 'A' },
    ];
    expect(productPayload(v).images.map((p) => p.sortOrder)).toEqual([0, 1]);
  });
  it('preserves nested unknown attributes and unsafe integers', () => {
    const v = validForm();
    v.information = '{"serial":9007199254740993,"custom":{"labels":["gift",true]}}';
    const raw = stringify(productPayload(v));
    expect(raw).toContain('"serial":9007199254740993');
    expect(raw).toContain('"labels":["gift",true]');
  });
  it('rejects arrays as product information', () =>
    expect(() => parseInformation('[]')).toThrow('JSON object'));
  it('counts UTF-8 bytes rather than characters', () =>
    expect(() => parseInformation(JSON.stringify({ text: 'đ'.repeat(4100) }))).toThrow('8192'));
  it('rejects excessive nested information', () => {
    let nested: unknown = {};
    for (let i = 0; i < 15; i++) nested = { item: nested };
    expect(() => parseInformation(JSON.stringify(nested))).toThrow('nested');
  });
});
