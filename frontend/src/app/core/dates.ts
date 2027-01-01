import { Pipe, PipeTransform } from '@angular/core';
import { lang, locale, t } from './i18n';

/** Hotel dates are plain 'YYYY-MM-DD' strings. They are computed in UTC so no time zone can shift them. */
export type Day = string;

const MS = 86_400_000;
const utc = (d: Day) => Date.parse(d + 'T00:00:00Z');

export const addDays = (d: Day, n: number): Day => new Date(utc(d) + n * MS).toISOString().slice(0, 10);
export const daysBetween = (a: Day, b: Day) => Math.round((utc(b) - utc(a)) / MS);
export const dayRange = (from: Day, count: number): Day[] => Array.from({ length: count }, (_, i) => addDays(from, i));
/** 0 is Monday. */
export const weekday = (d: Day) => (new Date(utc(d)).getUTCDay() + 6) % 7;
export const isWeekend = (d: Day) => weekday(d) >= 5;
export const monthStart = (d: Day): Day => d.slice(0, 7) + '-01';
export const addMonths = (d: Day, n: number): Day => {
  const date = new Date(utc(monthStart(d)));
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 10);
};
export const daysInMonth = (d: Day) => daysBetween(monthStart(d), addMonths(d, 1));

/** Today on this computer. Prefer the date the server sends, which is the hotel's. */
export const localToday = (): Day => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};

const formats: Record<string, Intl.DateTimeFormatOptions> = {
  short: { day: 'numeric', month: 'short' },
  medium: { weekday: 'short', day: 'numeric', month: 'short' },
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  full: { day: 'numeric', month: 'short', year: 'numeric' },
  month: { month: 'long', year: 'numeric' },
  weekday: { weekday: 'narrow' },
  weekday3: { weekday: 'short' },
  day: { day: 'numeric' },
};
const cache = new Map<string, Intl.DateTimeFormat>();

export function formatDay(d: Day | null | undefined, style = 'short'): string {
  if (!d) return '';
  let f = cache.get(style);
  if (!f) cache.set(style, (f = new Intl.DateTimeFormat(locale, { ...formats[style], timeZone: 'UTC' })));
  const s = f.format(utc(d));
  return style === 'long' || style === 'month' ? s[0].toUpperCase() + s.slice(1) : s;
}

@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  transform(d: Day | null | undefined, style = 'short') {
    return formatDay(d, style);
  }
}

@Pipe({ name: 'moment' })
export class MomentPipe implements PipeTransform {
  /** Without a time zone, the one of the device. Guests need the hotel's. */
  transform(iso: string | null | undefined, timeZone?: string) {
    return iso ? new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone }) : '';
  }
}

export const nightsText = (n: number) => (lang === 'es' ? `${n} ${n === 1 ? 'noche' : 'noches'}` : `${n} ${n === 1 ? 'night' : 'nights'}`);

@Pipe({ name: 'nights' })
export class NightsPipe implements PipeTransform {
  transform(n: number) {
    return nightsText(n);
  }
}

export const peopleText = (n: number) => (n === 1 ? t('1 persona') : t('{0} personas', n));

@Pipe({ name: 'people' })
export class PeoplePipe implements PipeTransform {
  transform = peopleText;
}
