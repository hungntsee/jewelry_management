import { formatMoney } from '../../../shared/utils/money';
import type { Currency } from '../../../shared/utils/money';

const steps = 1000;

function readAmount(value: string) {
  const pattern = /^\d+(?:\.\d{1,2})?$/;
  if (!pattern.test(value) || value.length > 18) return null;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
}

function amountValue(value: bigint) {
  return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
}

export function PriceRangeSlider({
  currency,
  minimum,
  maximum,
  onChange,
}: {
  currency: Currency;
  minimum: string;
  maximum: string;
  onChange: (field: 'minPrice' | 'maxPrice', value: string) => void;
}) {
  const lower = readAmount(minimum) ?? 0n;
  const upper = readAmount(maximum);
  let ceiling = 100000n;
  while (lower > ceiling || (upper !== null && upper > ceiling)) ceiling *= 10n;

  const position = (value: bigint) => Number((value * BigInt(steps)) / ceiling);
  const lowerPosition = position(lower);
  const upperPosition = upper === null ? steps : position(upper);
  const selected = upperPosition >= lowerPosition;
  const lowerLabel = formatMoney(amountValue(lower), currency);
  const upperLabel = upper === null ? 'No maximum' : formatMoney(amountValue(upper), currency);

  function change(field: 'minPrice' | 'maxPrice', point: number) {
    let amount = (ceiling * BigInt(point)) / BigInt(steps);
    if (field === 'minPrice') {
      if (upper !== null && amount > upper) amount = upper;
      onChange(field, amount === 0n ? '' : amountValue(amount));
    } else {
      if (amount < lower) amount = lower;
      onChange(field, point === steps ? '' : amountValue(amount));
    }
  }

  return (
    <div className="space-y-2" role="group" aria-label="Price range slider">
      <div className="flex flex-wrap justify-between gap-2 text-sm font-semibold tabular-nums">
        <span>{lowerLabel}</span>
        <span>{upperLabel}</span>
      </div>
      <div className="relative mx-1 h-11">
        <div className="absolute inset-x-[22px] top-5 h-1 rounded-full bg-line">
          {selected && (
            <div
              className="absolute inset-y-0 rounded-full bg-brand"
              style={{
                left: `${lowerPosition / 10}%`,
                width: `${(upperPosition - lowerPosition) / 10}%`,
              }}
            />
          )}
        </div>
        <input
          className={`price-range-input ${lowerPosition > steps / 2 ? 'z-30' : 'z-10'}`}
          type="range"
          min={0}
          max={steps}
          step={1}
          value={lowerPosition}
          aria-label="Minimum price slider"
          aria-valuetext={lowerLabel}
          onChange={(event) => change('minPrice', Number(event.target.value))}
        />
        <input
          className="price-range-input z-20"
          type="range"
          min={0}
          max={steps}
          step={1}
          value={upperPosition}
          aria-label="Maximum price slider"
          aria-valuetext={upperLabel}
          onChange={(event) => change('maxPrice', Number(event.target.value))}
        />
      </div>
      <div className="flex justify-between gap-3 text-xs text-muted tabular-nums">
        <span>{formatMoney('0', currency)}</span>
        <span>{formatMoney(amountValue(ceiling), currency)}+</span>
      </div>
      <p className="text-xs text-muted">Drag the handles or enter exact amounts above.</p>
    </div>
  );
}
