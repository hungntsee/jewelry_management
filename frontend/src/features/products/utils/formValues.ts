import { stringify } from 'lossless-json';
import type { ProductDetail, ProductFormValues, Variant } from '../types/product';

export function newVariant() {
  return {
    sku: '',
    sizeCode: '',
    stockOnHand: 0,
    initialQuantity: '0',
    sellingUsd: '',
    listUsd: '',
  };
}
function variantValues(variant: Variant) {
  const price = (currency: string, type: string) =>
    variant.prices.find((p) => p.currencyCode === currency && p.priceTypeCode === type)?.amount ||
    '';
  return {
    id: variant.id,
    sku: variant.sku,
    sizeCode: variant.sizeCode,
    stockOnHand: variant.stockOnHand,
    initialQuantity: '',
    sellingUsd: price('USD', 'selling'),
    listUsd: price('USD', 'list'),
  };
}
export function formValues(product?: ProductDetail): ProductFormValues {
  if (!product)
    return {
      name: '',
      productCode: '',
      description: '',
      categoryId: '',
      materialIds: [],
      collectionIds: [],
      information: '{}',
      variants: [newVariant()],
      images: [],
    };
  return {
    name: product.name,
    productCode: product.productCode,
    description: product.description || '',
    categoryId: product.category.id,
    materialIds: product.materials.map((m) => m.id),
    collectionIds: product.collections.map((c) => c.id),
    information: stringify(product.information, null, 2) || '{}',
    variants: product.variants.map(variantValues),
    images: product.images.map((image) => ({ url: image.url, altText: image.altText || '' })),
  };
}
