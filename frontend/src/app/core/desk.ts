import { Injectable, signal } from '@angular/core';
import { errorText } from './api';
import { Day } from './dates';

export interface NewBookingSeed { roomId?: number; checkIn?: Day; checkOut?: Day; guestId?: number; guestName?: string }
export interface Question {
  title: string; text?: string; action: string; danger?: boolean;
  /** Asks for an amount of money. */
  amountLabel?: string; amount?: number | null; amountMax?: number;
  checkLabel?: string; checked?: boolean;
}
export interface Answer { amount: number | null; checked: boolean }
export interface Toast { id: number; text: string; kind: 'ok' | 'error' }

/** What the whole staff app shares: open drawers, questions, messages and the signal that data changed. */
@Injectable({ providedIn: 'root' })
export class Desk {
  readonly version = signal(0);
  readonly bookingId = signal<number | null>(null);
  readonly seed = signal<NewBookingSeed | null>(null);
  readonly question = signal<Question | null>(null);
  readonly toasts = signal<Toast[]>([]);
  private answer?: (a: Answer | null) => void;
  private ids = 0;

  touch() {
    this.version.update((v) => v + 1);
  }

  ask(q: Question): Promise<Answer | null> {
    this.question.set(q);
    return new Promise((resolve) => (this.answer = resolve));
  }

  reply(a: Answer | null) {
    this.question.set(null);
    this.answer?.(a);
  }

  say(text: string, kind: Toast['kind'] = 'ok') {
    const id = ++this.ids;
    this.toasts.update((l) => [...l, { id, text, kind }]);
    setTimeout(() => this.dismiss(id), kind === 'ok' ? 3500 : 8000);
  }

  dismiss(id: number) {
    this.toasts.update((l) => l.filter((x) => x.id !== id));
  }

  /** Runs an action, reports how it went and refreshes the screens. Returns whether it worked. */
  async attempt(action: () => Promise<unknown>, done?: string): Promise<boolean> {
    try {
      await action();
      if (done) this.say(done);
      this.touch();
      return true;
    } catch (e) {
      this.say(errorText(e), 'error');
      return false;
    }
  }
}
