import type { ProductDetail } from '../../src/features/products/types/product';

export const ids = {
  product: '11111111-1111-4111-8111-111111111111',
  category: '22222222-2222-4222-8222-222222222222',
  material: '33333333-3333-4333-8333-333333333333',
  collection: '44444444-4444-4444-8444-444444444444',
  variant: '55555555-5555-4555-8555-555555555555',
  adjustment: '66666666-6666-4666-8666-666666666666',
};
export const product: ProductDetail = {
  id: ids.product,
  name: 'Luna Silver Ring',
  productCode: 'JWL-RNG-001',
  description: 'A polished sterling silver ring.',
  information: { finish: 'Polished' },
  category: { id: ids.category, name: 'Rings' },
  materials: [{ id: ids.material, name: 'Sterling Silver' }],
  collections: [],
  variants: [
    {
      id: ids.variant,
      sku: 'JWL-RNG-001-5',
      sizeCode: '5',
      stockOnHand: 5,
      prices: [{ currencyCode: 'USD', priceTypeCode: 'selling', amount: '35.5' }],
    },
  ],
  images: [],
  isVisible: true,
  isAvailable: true,
  version: '1',
  createdAt: '2026-11-26T08:00:00Z',
  updatedAt: '2026-11-26T08:00:00Z',
};
export const emptyPage = { items: [], pageSize: 20, nextCursor: null, hasMore: false };
