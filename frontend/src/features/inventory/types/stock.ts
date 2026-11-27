import type { z } from 'zod';
import type {
  pendingStockSchema,
  stockFormSchema,
  stockReceiptSchema,
} from '../schemas/stockSchemas';
export type StockReceipt = z.infer<typeof stockReceiptSchema>;
export type PendingStock = z.infer<typeof pendingStockSchema>;
export type StockFormValues = z.infer<typeof stockFormSchema>;
