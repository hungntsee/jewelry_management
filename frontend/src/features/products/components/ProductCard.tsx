import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProductSummary } from '../types/product';
import type { Currency } from '../../../shared/utils/money';
import { Badge } from '../../../shared/ui/Badge';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { PriceDisplay } from './PriceDisplay';

export function ProductCard({
  product,
  currency,
  category,
  eager = false,
}: {
  product: ProductSummary;
  currency: Currency;
  category?: string;
  eager?: boolean;
}) {
  return (
    <article className="group min-w-0">
      <Link
        to={`/catalog/${product.id}?variantId=${product.variantId || ''}`}
        className="block rounded-card"
        aria-label={`View ${product.name}`}
      >
        <div className="relative">
          <ProductImage
            url={product.coverImageUrl}
            alt={product.name}
            eager={eager}
            className="aspect-[6/5]"
          />
          <span className="absolute left-4 top-4">
            <Badge tone={product.isAvailable ? 'success' : 'neutral'}>
              {product.isAvailable ? 'In stock' : 'Out of stock'}
            </Badge>
          </span>
        </div>
        <h2 className="mt-5 font-display text-2xl">{product.name}</h2>
      </Link>
      <p className="mt-2 text-sm text-muted">{category || 'Jewelry'}</p>
      <div className="mt-4">
        <PriceDisplay prices={product.prices} currency={currency} />
      </div>
      <Link
        className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm font-semibold text-brand"
        to={`/catalog/${product.id}?variantId=${product.variantId || ''}`}
      >
        View product
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </article>
  );
}
