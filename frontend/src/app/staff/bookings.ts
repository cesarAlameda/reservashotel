import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Day, DayPipe, NightsPipe } from '../core/dates';
import { Desk } from '../core/desk';
import { T } from '../core/i18n';
import { LabelPipe, options } from '../core/labels';
import { live } from '../core/live';
import { Booking, Page } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Icon } from '../ui/icon';
import { Pager } from '../ui/pager';

@Component({
  selector: 'app-bookings',
  imports: [FormsModule, T, DayPipe, NightsPipe, LabelPipe, MoneyPipe, Icon, Pager],
  template: `
    <div class="page">
      <header class="page-head"><h1>{{ 'Reservas' | t }}</h1></header>
      <div class="panel">
        <div class="filters">
          <label class="search"><app-icon name="search" /><input type="search" [ngModel]="q()" (ngModelChange)="type($event)" [placeholder]="'Nombre, correo, código, referencia o habitación' | t" [attr.aria-label]="'Buscar reservas' | t" /></label>
          <select [ngModel]="status()" (ngModelChange)="status.set($event); page.set(0)" [attr.aria-label]="'Estado' | t"><option value="">{{ 'Todos los estados' | t }}</option>@for (o of statuses; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select>
          <select [ngModel]="source()" (ngModelChange)="source.set($event); page.set(0)" [attr.aria-label]="'Canal' | t"><option value="">{{ 'Todos los canales' | t }}</option>@for (o of sources; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select>
          <label class="check small"><input type="checkbox" [ngModel]="incomplete()" (ngModelChange)="incomplete.set($event); page.set(0)" />{{ 'Faltan datos' | t }}</label>
          <label class="row small">{{ 'Del' | t }}<input type="date" [ngModel]="from()" (ngModelChange)="from.set($event); page.set(0)" /></label>
          <label class="row small">{{ 'al' | t }}<input type="date" [ngModel]="to()" (ngModelChange)="to.set($event); page.set(0)" /></label>
        </div>
        @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
        @if (live.data(); as p) {
          <div class="table-wrap"><table class="list">
            <thead><tr><th>{{ 'Huésped' | t }}</th><th>{{ 'Habitación' | t }}</th><th>{{ 'Llegada' | t }}</th><th>{{ 'Salida' | t }}</th><th>{{ 'Estado' | t }}</th><th>{{ 'Canal' | t }}</th><th class="right">Total</th><th class="right">{{ 'Pendiente' | t }}</th></tr></thead>
            <tbody>
              @for (b of p.items; track b.id) {
                <tr class="open" (click)="desk.bookingId.set(b.id)">
                  <td><button class="name">{{ b.guestName }}</button> @if (b.vip) { <span class="vip">VIP</span> }<div class="code muted">{{ b.code }}@if (b.incomplete) { <span class="due"> {{ 'Faltan datos' | t }}</span> }</div></td>
                  <td><span class="tag">{{ b.roomNumber }}</span></td>
                  <td class="num">{{ b.checkIn | day: 'full' }}</td><td class="num">{{ b.checkOut | day: 'full' }}<div class="small muted">{{ b.nights | nights }}</div></td>
                  <td><span class="status {{ b.status }}">{{ b.status | label: 'status' }}</span></td><td>{{ b.source | label: 'source' }}@if (b.externalRef) { <div class="code muted">{{ b.externalRef }}</div> }</td>
                  <td class="right num">{{ b.total | money }}</td><td class="right num" [class.due]="b.balance > 0">{{ b.balance | money }}</td>
                </tr>
              }
            </tbody></table></div>
          @if (!p.items.length) { <div class="empty"><p>{{ 'Ninguna reserva coincide con la búsqueda.' | t }}</p><button class="btn" (click)="desk.seed.set({})">{{ 'Nueva reserva' | t }}</button></div> }
          <app-pager [total]="p.total" [pages]="p.pages" [(page)]="page" />
        }
      </div>
    </div>
  `,
  styles: `
    .name { border: 0; background: none; padding: 0; color: inherit; font: 600 0.9rem var(--body); text-align: left; } td { white-space: nowrap; }
  `,
})
export class BookingsPage implements OnInit {
  private api = inject(Api);
  desk = inject(Desk);
  estado = input<string>();
  incompletas = input<string>();
  source = signal('');
  incomplete = signal(false);
  sources = options('source');
  q = signal('');
  status = signal('');
  from = signal<Day>('');
  to = signal<Day>('');
  page = signal(0);
  statuses = options('status');
  live = live(() => this.api.get<Page<Booking>>('/bookings', { q: this.q(), status: this.status(), source: this.source(), incomplete: this.incomplete(), from: this.from(), to: this.to(), page: this.page() }));

  ngOnInit() {
    if (this.incompletas()) this.incomplete.set(true);
    if (this.estado()) this.status.set(this.estado()!);
  }

  private timer?: ReturnType<typeof setTimeout>;
  type(v: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.q.set(v), this.page.set(0)), 250);
  }
}
