import { readLocale } from '@/state/localeRef';

export class MoneyFormatter {
  private readonly currency: string;

  constructor(currency = 'HNL') {
    this.currency = currency;
  }

  formatCents(cents: number): string {
    if (cents <= 0) return readLocale() === 'en' ? 'Free' : 'Gratis';
    const amount = (cents / 100).toLocaleString('es-HN', {
      minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    });
    return `L. ${amount} ${this.currency}`;
  }
}

export class DurationFormatter {
  static formatMinutes(minutes: number): string {
    if (!minutes || minutes <= 0) return '';
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours && rest) return `${hours} h ${rest} min`;
    if (hours) return `${hours} h`;
    return `${rest} min`;
  }
}
