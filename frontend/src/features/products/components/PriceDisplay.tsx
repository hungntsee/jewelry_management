import type { Currency } from '../../../shared/utils/money';
import { formatMoney } from '../../../shared/utils/money';
import type { Price } from '../types/product';

export function PriceDisplay({
  prices,
  currency,
  showList = false,
}: {
  prices: Price[];
  currency: Currency;
  showList?: boolean;
}) {
  const selling = prices.find((p) => p.currencyCode === currency && p.priceTypeCode === 'selling');
  const list = prices.find((p) => p.currencyCode === currency && p.priceTypeCode === 'list');
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
      <span className="font-semibold">
        {selling ? formatMoney(selling.amount, currency) : 'Price unavailable'}
      </span>
      {showList && list && (
        <span className="text-sm text-muted">
          <span className="sr-only">List price: </span>
          {formatMoney(list.amount, currency)}
        </span>
      )}
    </span>
  );
}
