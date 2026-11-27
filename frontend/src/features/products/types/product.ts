import type { z } from 'zod';
import type {
  priceSchema,
  productDetailSchema,
  productSummarySchema,
  productFormSchema,
  variantSchema,
} from '../schemas/productSchemas';

export type Price = z.infer<typeof priceSchema>;
export type ProductSummary = z.infer<typeof productSummarySchema>;
export type ProductDetail = z.infer<typeof productDetailSchema>;
export type ProductFormValues = z.infer<typeof productFormSchema>;
export type Variant = z.infer<typeof variantSchema>;
export interface ProductFilters {
  categoryId?: string;
  materialId?: string;
  collectionId?: string;
  minPrice?: string;
  maxPrice?: string;
  currency?: 'USD';
  isVisible?: boolean;
}
