import { LosslessNumber } from 'lossless-json';

export type Currency = 'USD';

export function validAmount(value: string, currency: Currency) {
  if (currency !== 'USD') return false;
  const pattern = /^(0|[1-9]\d*)(?:\.\d{1,2})?$/;
  if (!pattern.test(value) || value.length > 18) return false;
  const [whole, fraction = ''] = value.split('.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return minor > 0n && minor < 10000000000000000n;
}

export function exactAmount(value: string) {
  return new LosslessNumber(value);
}

export function formatMoney(value: string, currency: Currency) {
  const [whole, fraction = ''] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency === 'USD' ? '$' : ''}${grouped}.${fraction.padEnd(2, '0')}`;
}

export function compareAmounts(a: string, b: string) {
  const minor = (v: string) => {
    const [whole, fraction = ''] = v.split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  };
  return minor(a) < minor(b) ? -1 : minor(a) > minor(b) ? 1 : 0;
}
