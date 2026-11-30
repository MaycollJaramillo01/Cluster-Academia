export const CURRENCY = 'HNL';
export const USD_HNL_RATE = 27;

export function usdToHnlCents(cents: number) {
  return Math.round(cents * USD_HNL_RATE);
}

export function hnlToUsdCents(cents: number) {
  return Math.round(cents / USD_HNL_RATE);
}

export function academyMoney(cents: number) {
  return new Intl.NumberFormat('es-HN', { style: 'currency', currency: CURRENCY, currencyDisplay: 'narrowSymbol' }).format((Number(cents) || 0) / 100);
}

export function splitCents(amountCents: number, commissionPercent: number) {
  const amount = Math.max(0, Math.round(amountCents));
  const rate = Math.min(100, Math.max(0, commissionPercent)) / 100;
  const fee = Math.round(amount * rate);
  return { amount, fee, seller: amount - fee };
}

export function periodYm(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'America/Tegucigalpa' }).slice(0, 7);
}

export function validPeriodYm(period: string) {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(period);
}

export function previousYm(period: string) {
  if (!validPeriodYm(period)) throw new Error('Periodo de liquidación inválido');
  const [year, month] = period.split('-').map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function payoutDueAt(period: string) {
  if (!validPeriodYm(period)) throw new Error('Periodo de liquidación inválido');
  const [year, month] = period.split('-').map(Number);
  // El día 10 a las 23:59:59 en Honduras equivale al día 11 a las 05:59:59 UTC.
  return new Date(Date.UTC(year, month, 11, 5, 59, 59));
}

export function slugify(value: string) {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
  return slug || 'entrada';
}
