import { Pipe, PipeTransform } from '@angular/core';
import { en } from './en';

export type Lang = 'es' | 'en';

const stored = localStorage.getItem('rh.lang');
export const lang: Lang = stored === 'en' || stored === 'es' ? stored : navigator.language.startsWith('es') ? 'es' : 'en';
export const locale = lang === 'es' ? 'es-ES' : 'en-GB';

/** Spanish is the source language: the text itself is the key. `{0}` marks a value. */
export function t(text: string, ...values: unknown[]): string {
  const out = lang === 'es' ? text : (en[text] ?? text);
  return values.length ? out.replace(/\{(\d)\}/g, (_, i) => String(values[+i])) : out;
}

/** The dictionary is fixed for the life of the page, so switching reloads it. */
export function switchLang() {
  localStorage.setItem('rh.lang', lang === 'es' ? 'en' : 'es');
  location.reload();
}

@Pipe({ name: 't' })
export class T implements PipeTransform {
  transform(text: string, ...values: unknown[]) {
    return t(text, ...values);
  }
}
