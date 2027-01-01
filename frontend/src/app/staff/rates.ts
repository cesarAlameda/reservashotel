import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Day, DayPipe, NightsPipe, addDays, dayRange, formatDay, isWeekend, localToday } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { live } from '../core/live';
import { RateRule, RoomType } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';

interface CalendarRow { roomTypeId: number; roomTypeName: string; nights: { date: Day; price: number }[] }

@Component({
  selector: 'app-rates',
  imports: [FormsModule, T, DayPipe, NightsPipe, MoneyPipe, Icon, Dialog],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Tarifas' | t }}</h1><p>{{ 'Cada noche la decide una sola tarifa: gana la específica del tipo de habitación y, entre iguales, la de mayor prioridad. Sin tarifa se aplica el precio base.' | t }}</p></div><button class="btn primary" (click)="openNew()">{{ 'Añadir tarifa' | t }}</button></header>
      <section class="panel cal">
        <div class="between head"><h2>{{ 'Precio de cada noche' | t }}</h2><div class="row"><button class="icon-btn" (click)="from.set(add(from(), -14))" [attr.aria-label]="'Dos semanas antes' | t"><app-icon name="left" /></button><button class="btn small" (click)="from.set(today)">{{ 'Hoy' | t }}</button><button class="icon-btn" (click)="from.set(add(from(), 14))" [attr.aria-label]="'Dos semanas después' | t"><app-icon name="right" /></button></div></div>
        <div class="table-wrap"><table class="num"><thead><tr><th></th>@for (d of dates(); track d) { <th>{{ d | day: 'weekday3' }}<br /><b>{{ d | day }}</b></th> }</tr></thead>
          <tbody>@for (r of calendar.data(); track r.roomTypeId) { <tr><th>{{ r.roomTypeName }}</th>@for (n of r.nights; track n.date) { <td [style.--heat.%]="heat(r, n.price)">{{ n.price | money }}</td> }</tr> }</tbody></table></div>
      </section>
      <section class="panel">
        @if (live.data(); as rules) {
          <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Nombre' | t }}</th><th>{{ 'Noches' | t }}</th><th>{{ 'Se aplica a' | t }}</th><th>{{ 'Precio' | t }}</th><th>{{ 'Estancia mínima' | t }}</th><th>{{ 'Prioridad' | t }}</th></tr></thead><tbody>
            @for (r of rules; track r.id) {
              <tr class="open" (click)="editing.set(copy(r))"><td><button class="link">{{ r.name }}</button></td><td><span class="num">{{ r.startDate | day: 'full' }} – {{ r.endDate | day: 'full' }}</span><div class="small muted">{{ daysText(r.weekdays) }}</div></td><td>{{ typeName(r.roomTypeId) }}</td>
                <td class="num">@if (r.closed) { <b class="closed">{{ 'Cerrado a la venta' | t }}</b> } @else if (r.adjustment === 'FIXED') { {{ r.amount | money }} } @else { {{ r.amount > 0 ? '+' : '' }}{{ r.amount }} % }</td><td>{{ r.minNights | nights }}</td><td class="num">{{ r.priority }}</td></tr>
            }
          </tbody></table></div>
          @if (!rules.length) { <p class="empty">{{ 'Aún no hay tarifas. Ahora se vende todo al precio base de cada tipo de habitación.' | t }}</p> }
        }
      </section>
    </div>
    @if (editing(); as r) {
      <app-dialog [heading]="(r.id ? 'Editar tarifa' : 'Añadir tarifa') | t" (closed)="editing.set(null)">
        <form (ngSubmit)="save(r)" #f="ngForm">
          <div class="dialog-body"><div class="form">
            <label class="field full">{{ 'Nombre' | t }}<input name="n" [(ngModel)]="r.name" required maxlength="80" [placeholder]="'Por ejemplo, Semana Santa' | t" /></label>
            <label class="field half">{{ 'Primera noche' | t }}<input type="date" name="a" [(ngModel)]="r.startDate" required /></label>
            <label class="field half">{{ 'Última noche' | t }}<input type="date" name="b" [(ngModel)]="r.endDate" required [min]="r.startDate" /></label>
            <div class="field full">{{ 'Noches de la semana' | t }}<div class="week">@for (w of week; track $index) { <button type="button" [class.on]="has(r, $index)" [attr.aria-pressed]="has(r, $index)" (click)="flip(r, $index)">{{ w }}</button> }</div></div>
            <label class="field full">{{ 'Se aplica a' | t }}<select name="t" [(ngModel)]="r.roomTypeId"><option [ngValue]="null">{{ 'Todas las habitaciones' | t }}</option>@for (x of types.data(); track x.id) { <option [ngValue]="x.id">{{ x.name }}</option> }</select></label>
            <label class="field half">{{ 'Precio' | t }}<select name="adj" [(ngModel)]="r.adjustment"><option value="PERCENT">{{ 'Variación sobre el precio base' | t }}</option><option value="FIXED">{{ 'Precio fijo por noche' | t }}</option></select></label>
            <label class="field half">{{ (r.adjustment === 'FIXED' ? 'Importe' : 'Porcentaje, negativo para rebajar') | t }}<input type="number" step="0.01" name="am" [(ngModel)]="r.amount" required /></label>
            <label class="field half">{{ 'Mínimo de noches' | t }}<input type="number" name="mn" min="1" max="365" [(ngModel)]="r.minNights" required /></label>
            <label class="field half">{{ 'Prioridad' | t }}<input type="number" name="pr" min="0" max="100" [(ngModel)]="r.priority" required /></label>
            <label class="check full"><input type="checkbox" name="cl" [(ngModel)]="r.closed" />{{ 'Cerrar estas noches a la venta en la web' | t }}</label>
          </div></div>
          <div class="dialog-foot">@if (r.id) { <button type="button" class="link danger grow left" (click)="remove(r)">{{ 'Eliminar tarifa' | t }}</button> }<button class="btn primary" [disabled]="f.invalid || !r.weekdays">{{ 'Guardar tarifa' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `
    .cal { margin-bottom: 32px; } .head { padding-bottom: 10px; } .cal table { border-collapse: collapse; width: 100%; } .cal th { font-weight: 400; padding: 6px 8px; white-space: nowrap; } .cal thead th { background: var(--head); color: #b9b3a9; font-size: 0.72rem; } .cal thead b { color: #faf9f6; } .cal tbody th { text-align: left; font: 600 0.85rem var(--body); position: sticky; left: 0; background: var(--bone); border-right: 1px solid var(--ink); }
    .cal td { text-align: center; padding: 9px 6px; white-space: nowrap; border-bottom: 1px solid var(--rule); border-right: 1px solid var(--rule); background: color-mix(in srgb, var(--sand) var(--heat), var(--bone)); } :host-context([data-theme='dark']) .cal td { background: color-mix(in srgb, #6b5636 var(--heat), var(--bone)); } .cal tbody th { border-bottom: 1px solid var(--rule); }
    .closed { color: var(--terra); } .left { text-align: left; }
    .week { display: flex; } .week button { flex: 1; height: 36px; border: 1px solid var(--ink-3); margin-right: -1px; background: none; color: var(--ink-2); font: 500 0.85rem var(--body); } .week button.on { background: var(--ink); border-color: var(--ink); color: var(--bone); }
  `,
})
export class RatesPage {
  private api = inject(Api);
  private desk = inject(Desk);
  today = localToday();
  from = signal<Day>(this.today);
  editing = signal<RateRule | null>(null);
  live = live(() => this.api.get<RateRule[]>('/rates'));
  types = live(() => this.api.get<RoomType[]>('/room-types'));
  calendar = live(() => this.api.get<CalendarRow[]>('/rates/calendar', { from: this.from(), days: 14 }));
  dates = computed(() => dayRange(this.from(), 14));
  add = addDays;
  weekend = isWeekend;
  week = dayRange('2024-01-01', 7).map((d) => formatDay(d, 'weekday3'));
  has = (r: RateRule, i: number) => (r.weekdays & (1 << i)) !== 0;
  flip = (r: RateRule, i: number) => (r.weekdays ^= 1 << i);
  copy = (r: RateRule) => ({ ...r });

  typeName = (id: number | null) => (id ? (this.types.data()?.find((x) => x.id === id)?.name ?? '') : t('Todas las habitaciones'));
  daysText = (mask: number) => (mask === 127 ? t('Todos los días') : this.week.filter((_, i) => mask & (1 << i)).join(', '));
  /** Shade of each price inside its own row: what matters is the dear night, not the dear room. */
  heat(r: CalendarRow, price: number) {
    const all = r.nights.map((n) => n.price);
    const min = Math.min(...all);
    const max = Math.max(...all);
    return max === min ? 0 : Math.round(((price - min) / (max - min)) * 70);
  }
  openNew() {
    this.editing.set({ id: 0, roomTypeId: null, name: '', startDate: this.today, endDate: addDays(this.today, 30), weekdays: 127, adjustment: 'PERCENT', amount: 10, minNights: 1, closed: false, priority: 0 });
  }
  async save(r: RateRule) {
    if (await this.desk.attempt(() => this.api.save('/rates', r.id, r), t('Tarifa guardada'))) this.editing.set(null);
  }
  async remove(r: RateRule) {
    const a = await this.desk.ask({ title: t('Eliminar la tarifa {0}', r.name), text: t('Las reservas ya hechas conservan su precio.'), action: t('Eliminar tarifa'), danger: true });
    if (a && (await this.desk.attempt(() => this.api.delete(`/rates/${r.id}`), t('Tarifa eliminada')))) this.editing.set(null);
  }
}
