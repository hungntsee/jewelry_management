import { Link } from 'react-router-dom';
import { useCurrencies, usePriceTypes } from '../features/pricing/hooks/usePricing';
import { ErrorPanel, LoadingState } from '../shared/ui/Feedback';

export function Component() {
  const currencies = useCurrencies();
  const types = usePriceTypes();
  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-heading">Pricing guide</h1>
          <p className="mt-2 text-muted">Reference for entering prices on product sizes.</p>
        </div>
        <Link className="btn btn-secondary" to="/manage/products">
          Manage product prices
        </Link>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel space-y-5">
          <h2 className="section-title">Currency</h2>
          {currencies.isPending ? (
            <LoadingState />
          ) : currencies.isError ? (
            <ErrorPanel error={currencies.error} onRetry={() => void currencies.refetch()} />
          ) : (
            <ul className="divide-y divide-line">
              {currencies.data.map((item) => (
                <li className="flex justify-between gap-4 py-4" key={item.code}>
                  <span className="font-semibold">{item.code}</span>
                  <span className="text-muted">
                    {item.decimalPlaces === 0
                      ? 'Whole amounts'
                      : `${item.decimalPlaces} decimal places`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted">
            All product prices are entered in USD with up to two decimal places.
          </p>
        </section>
        <section className="panel space-y-5">
          <h2 className="section-title">Price types</h2>
          {types.isPending ? (
            <LoadingState />
          ) : types.isError ? (
            <ErrorPanel error={types.error} onRetry={() => void types.refetch()} />
          ) : (
            <ul className="divide-y divide-line">
              {types.data.map((item) => (
                <li className="py-4" key={item.code}>
                  <h3 className="font-semibold">{item.name}</h3>
                  <p className="mt-2 text-sm text-muted">
                    {item.code === 'selling'
                      ? 'Required USD selling price for every size.'
                      : 'Optional USD list price.'}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="text-sm text-muted">These configuration values are read-only.</p>
        </section>
      </div>
    </>
  );
}
