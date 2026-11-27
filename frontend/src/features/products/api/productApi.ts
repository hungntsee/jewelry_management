import { z } from 'zod';
import { stringify } from 'lossless-json';
import { request } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { pageSchema } from '../../../shared/schemas/contracts';
import { exactAmount } from '../../../shared/utils/money';
import {
  jsonDepth,
  parseInformation,
  productDetailSchema,
  productSummarySchema,
} from '../schemas/productSchemas';
import type { ProductDetail, ProductFilters, ProductFormValues } from '../types/product';

export function getProducts(
  filters: ProductFilters,
  publicCatalog: boolean,
  cursor?: string,
  signal?: AbortSignal,
) {
  const params = { ...filters, limit: 20, ...(cursor ? { cursor } : {}) };
  if (publicCatalog) delete params.isVisible;
  return request(
    publicCatalog ? '/catalog/products' : '/products',
    pageSchema(productSummarySchema),
    { params, signal },
  );
}
export function getProduct(id: string, publicCatalog = false, signal?: AbortSignal) {
  return request(
    `${publicCatalog ? '/catalog/products' : '/products'}/${id}`,
    productDetailSchema,
    { signal },
  );
}
export function productPayload(values: ProductFormValues) {
  const payload = {
    productCode: values.productCode.trim(),
    name: values.name.trim(),
    description: values.description || null,
    categoryId: values.categoryId,
    materialIds: values.materialIds,
    collectionIds: values.collectionIds,
    information: parseInformation(values.information),
    variants: values.variants.map((v) => ({
      ...(v.id ? { id: v.id } : { initialQuantity: Number(v.initialQuantity) }),
      sku: v.sku.trim(),
      sizeCode: v.sizeCode.trim(),
      prices: [
        { currencyCode: 'USD', priceTypeCode: 'selling', amount: exactAmount(v.sellingUsd) },
        ...(v.listUsd
          ? [{ currencyCode: 'USD', priceTypeCode: 'list', amount: exactAmount(v.listUsd) }]
          : []),
      ],
    })),
    images: values.images.map((image, index) => ({
      url: image.url.trim(),
      altText: image.altText || null,
      sortOrder: index,
    })),
  };
  if (new TextEncoder().encode(stringify(payload)).length > 131072)
    throw new ApiError(
      'The product is too large to save. Reduce its text or image URLs.',
      400,
      'request_too_large',
    );
  if (jsonDepth(payload) > 16)
    throw new ApiError('Product information has too many nested levels.', 400, 'request_too_deep');
  return payload;
}
export function saveProduct(
  values: ProductFormValues,
  existing?: Pick<ProductDetail, 'id' | 'version'>,
) {
  return request(existing ? `/products/${existing.id}` : '/products', productDetailSchema, {
    method: existing ? 'PUT' : 'POST',
    version: existing?.version,
    body: productPayload(values),
  });
}
export function setVisibility(id: string, version: string, isVisible: boolean) {
  return request(`/products/${id}/visibility`, productDetailSchema, {
    method: 'PATCH',
    version,
    body: { isVisible },
  });
}
export function deleteProduct(id: string, version: string) {
  return request(`/products/${id}`, z.undefined(), { method: 'DELETE', version });
}

export async function addProductToCollection(product: ProductDetail, collectionId: string) {
  if (product.collections.some((item) => item.id === collectionId)) return product;

  // Membership uses the product PUT contract, so retain the other editable fields.
  return request(`/products/${product.id}`, productDetailSchema, {
    method: 'PUT',
    version: product.version,
    body: {
      name: product.name,
      productCode: product.productCode,
      description: product.description,
      information: product.information,
      categoryId: product.category.id,
      materialIds: product.materials.map((item) => item.id),
      collectionIds: [collectionId],
      variants: product.variants.map((variant) => ({
        id: variant.id,
        sku: variant.sku,
        sizeCode: variant.sizeCode,
        prices: variant.prices.map((price) => ({ ...price, amount: exactAmount(price.amount) })),
      })),
      images: product.images.map(({ url, altText, sortOrder }) => ({ url, altText, sortOrder })),
    },
  });
}
