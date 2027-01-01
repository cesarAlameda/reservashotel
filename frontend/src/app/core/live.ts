import { Signal, effect, inject, signal } from '@angular/core';
import { errorText } from './api';
import { Session } from './auth';
import { Desk } from './desk';

export interface Live<T> { data: Signal<T | null>; error: Signal<string | null>; loading: Signal<boolean>; reload: () => void }

/**
 * Loads data for a screen and loads it again when the hotel changes, when a booking changes anywhere
 * (Desk.touch) or when a signal read by `fetch` changes. Late answers to old requests are ignored.
 */
export function live<T>(fetch: () => Promise<T>): Live<T> {
  const session = inject(Session);
  const desk = inject(Desk);
  const data = signal<T | null>(null);
  const error = signal<string | null>(null);
  const loading = signal(true);
  const again = signal(0);
  let run = 0;
  effect(() => {
    desk.version();
    again();
    if (!session.propertyId()) return;
    const mine = ++run;
    loading.set(true);
    fetch().then(
      (v) => {
        if (mine === run) (data.set(v), error.set(null), loading.set(false));
      },
      (e) => {
        if (mine === run) (error.set(errorText(e)), loading.set(false));
      },
    );
  });
  return { data, error, loading, reload: () => again.update((n) => n + 1) };
}
