import { Pipe, PipeTransform, inject } from '@angular/core';
import { Session } from './auth';
import { locale } from './i18n';

const cache = new Map<string, Intl.NumberFormat>();

export function money(v: number | null | undefined, currency: string, compact = false): string {
  const value = v ?? 0;
  const whole = compact || Number.isInteger(value);
  const key = currency + whole;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 })));
  return f.format(value);
}

/** Uses the currency of the hotel open in the staff app unless one is given. */
@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  private session = inject(Session);
  transform(v: number | null | undefined, currency?: string) {
    return money(v, currency ?? this.session.property()?.currency ?? 'EUR');
  }
}
