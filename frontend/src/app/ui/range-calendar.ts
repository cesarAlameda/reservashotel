import { Component, computed, input, output, signal } from '@angular/core';
import { Day, DayPipe, addMonths, dayRange, daysInMonth, formatDay, monthStart, weekday } from '../core/dates';
import { T } from '../core/i18n';
import { Icon } from './icon';

/** Picks arrival and departure. The first click is the arrival; the next later day is the departure. */
@Component({
  selector: 'app-range-calendar',
  imports: [DayPipe, Icon, T],
  template: `
    <div class="months">
      @for (m of months(); track m.start; let first = $first, last = $last) {
        <section>
          <header>
            <button type="button" class="icon-btn" [class.ghost]="!first" [disabled]="!first || cursor() <= firstMonth()" (click)="shift(-1)" [attr.aria-label]="'Mes anterior' | t"><app-icon name="left" /></button>
            <h3>{{ m.start | day: 'month' }}</h3>
            <button type="button" class="icon-btn" [class.ghost]="!last" (click)="shift(1)" [attr.aria-label]="'Mes siguiente' | t"><app-icon name="right" /></button>
          </header>
          <div class="grid">
            @for (w of weekdays; track $index) { <span class="wd">{{ w }}</span> }
            @for (d of m.days; track d; let i = $index) {
              <button type="button" [style.grid-column-start]="i === 0 ? m.offset + 1 : null" [disabled]="d < min()" [class.edge]="d === from() || d === to()" [class.start]="d === from() && !!shownEnd()" [class.end]="d === shownEnd()"
                [class.in]="!!from() && !!shownEnd() && d > from()! && d < shownEnd()!" (click)="choose(d)" (pointerenter)="hover.set(d)" [attr.aria-label]="d | day: 'long'" [attr.aria-pressed]="d === from() || d === to()">
                <span>{{ +d.slice(8) }}</span>
              </button>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .months { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; }
    header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .ghost { visibility: hidden; }
    .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); border-top: 1px solid var(--ink); }
    .wd { text-align: center; font-size: 0.75rem; color: var(--ink-2); padding: 6px 0; }
    .grid button { border: 0; border-top: 1px solid var(--rule); background: none; padding: 0; height: 40px; font: 400 0.82rem var(--mono); color: var(--ink); cursor: pointer; }
    .grid button span { display: grid; place-items: center; height: 100%; }
    .grid button:disabled { color: var(--ink-3); cursor: default; text-decoration: line-through; }
    .grid button:not(:disabled):hover { box-shadow: inset 0 0 0 1px var(--ink); }
    .in { background: var(--stone) !important; }
    .edge { background: var(--ink) !important; color: var(--bone) !important; }
    @media (max-width: 680px) { .months { grid-template-columns: 1fr; } section:nth-child(2) { display: none; } section:first-child header button:last-child { visibility: visible; } }
  `,
})
export class RangeCalendar {
  min = input.required<Day>();
  from = input<Day | null>(null);
  to = input<Day | null>(null);
  changed = output<{ from: Day; to: Day | null }>();
  hover = signal<Day | null>(null);
  private moved = signal<Day | null>(null);

  firstMonth = computed(() => monthStart(this.min()));
  cursor = computed(() => this.moved() ?? monthStart(this.from() ?? this.min()));
  months = computed(() =>
    [0, 1].map((n) => {
      const start = addMonths(this.cursor(), n);
      return { start, offset: weekday(start), days: dayRange(start, daysInMonth(start)) };
    }),
  );
  /** While choosing the departure, previews the stay under the pointer. */
  shownEnd = computed(() => this.to() ?? (this.from() && this.hover() && this.hover()! > this.from()! ? this.hover() : null));
  weekdays = dayRange('2024-01-01', 7).map((d) => formatDay(d, 'weekday'));

  shift(n: number) {
    this.moved.set(addMonths(this.cursor(), n));
  }

  choose(d: Day) {
    this.moved.set(this.cursor());
    const from = this.from();
    if (from && !this.to() && d > from) this.changed.emit({ from, to: d });
    else this.changed.emit({ from: d, to: null });
  }
}
