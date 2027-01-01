import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { DayPipe, NightsPipe, isWeekend, peopleText } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { label } from '../core/labels';
import { live } from '../core/live';
import { Booking, Dashboard } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Session } from '../core/auth';
import { Facade, FacadeWindow } from '../ui/facade';
import { Icon } from '../ui/icon';
import { BookingActions } from './booking-actions';

@Component({
  selector: 'app-dashboard',
  imports: [Facade, DayPipe, T, NightsPipe, MoneyPipe, RouterLink, Icon],
  template: `
    <div class="page">
      @if (d(); as d) {
        <header class="page-head">
          <div>
            <h1>{{ d.today | day: 'long' }}</h1>
            <p>{{ summary() }}</p>
          </div>
          @if (d.pending) { <a class="btn" routerLink="/app/reservas" [queryParams]="{ estado: 'PENDING' }">{{ 'Por confirmar: {0}' | t: d.pending }}</a> }
        </header>
        <div class="top">
          <section class="night" [attr.aria-label]="'Habitaciones esta noche' | t">
            @if (d.rooms.length) {
              <app-facade [floors]="floors()" [name]="session.property()!.name" [pickable]="true" (pick)="open($event)" />
              <ul class="legend">
                <li><i class="lit"></i>{{ 'Alojado' | t }}</li><li><i class="arr">↓</i>{{ 'Llega hoy' | t }}</li><li><i class="lit">↑</i>{{ 'Sale hoy' | t }}</li><li><i></i>{{ 'Libre' | t }}</li>
              </ul>
            } @else {
              <div class="empty light"><h2>{{ 'Todavía no hay habitaciones' | t }}</h2><a class="btn lamp" routerLink="/app/habitaciones">{{ 'Añadir habitaciones' | t }}</a></div>
            }
          </section>
          <section class="panel">
            <header><h2>{{ 'Llegadas' | t }}</h2><span class="count num">{{ d.arrivals.length }}</span></header>
            @for (b of d.arrivals; track b.id) {
              <div class="guest" (click)="desk.bookingId.set(b.id)">
                <span class="tag">{{ b.roomNumber }}</span>
                <div class="grow"><button class="name ellipsis" (click)="desk.bookingId.set(b.id)">{{ b.guestName }} @if (b.vip) { <app-icon name="star" [size]="14" /> }</button>
                  <p class="small muted ellipsis">@if (hold(b); as why) { <span class="warn">{{ why }}</span> } @else { {{ b.nights | nights }}, {{ b.roomTypeName }} }</p></div>
                <button class="btn small primary" (click)="$event.stopPropagation(); actions.checkIn(b)">{{ 'Check-in' | t }}</button>
              </div>
            } @empty { <p class="none">{{ 'No queda nadie por llegar.' | t }}</p> }
          </section>
          <section class="panel">
            <header><h2>{{ 'Salidas' | t }}</h2><span class="count num">{{ d.departures.length }}</span></header>
            @for (b of d.departures; track b.id) {
              <div class="guest" (click)="desk.bookingId.set(b.id)">
                <span class="tag">{{ b.roomNumber }}</span>
                <div class="grow"><button class="name ellipsis" (click)="desk.bookingId.set(b.id)">{{ b.guestName }}</button>
                  <p class="small muted ellipsis">@if (b.checkOut < d.today) { {{ 'Debía salir el {0}' | t: (b.checkOut | day) }} } @else if (b.balance > 0) { {{ 'Debe {0}' | t: (b.balance | money) }} } @else { {{ 'Todo pagado' | t }} }</p></div>
                <button class="btn small primary" (click)="$event.stopPropagation(); actions.checkOut(b)">{{ 'Check-out' | t }}</button>
              </div>
            } @empty { <p class="none">{{ 'No queda ninguna salida pendiente.' | t }}</p> }
          </section>
        </div>
        <section class="panel pad forecast">
          <div class="between wrap"><h2>{{ 'Ocupación de las próximas dos semanas' | t }}</h2><a routerLink="/app/planning">{{ 'Abrir el planning' | t }}</a></div>
          <ol>
            @for (f of d.forecast; track f.date) {
              <li [class.we]="weekend(f.date)" [title]="(f.date | day: 'long') + ': ' + f.occupied + ' / ' + f.available">
                <span class="pct num">{{ pct(f) }}%</span>
                <span class="track"><span class="fill" [style.height.%]="pct(f)"></span></span>
                <span class="d">{{ f.date | day: 'weekday3' }}<br /><b class="num">{{ f.date | day: 'day' }}</b></span>
              </li>
            }
          </ol>
        </section>
      } @else if (live.error()) { <p class="alert">{{ live.error() }}</p> }
    </div>
  `,
  styles: `
    .top { display: grid; grid-template-columns: minmax(330px, 1.1fr) minmax(0, 1fr) minmax(0, 1fr); gap: 18px; align-items: start; }
    .night { background: var(--night); border-radius: 16px; padding: 18px 18px 0; display: flex; flex-direction: column; position: relative; }
    .night app-facade { height: 430px; order: 2; }
    .legend { order: 1; display: flex; flex-wrap: wrap; gap: 6px 16px; list-style: none; margin: 0 0 12px; padding: 0; color: #cfdfe3; font-size: 0.875rem; }
    .legend li { display: flex; align-items: center; gap: 7px; } .legend i { width: 15px; height: 18px; border-radius: 8px 8px 2px 2px; background: #2a5563; border: 1.5px solid #fff6f2; font: 700 11px/14px var(--body); text-align: center; color: #fff; } .legend i.lit { background: var(--lamp); color: #12343f; }
    .light { color: #cfdfe3; }
    .panel header { display: flex; align-items: center; justify-content: space-between; padding: 16px 18px 10px; }
    .count { font: 400 1.5rem var(--display); color: var(--ink-2); }
    .guest { display: flex; align-items: center; gap: 12px; padding: 11px 18px; border-top: 1px solid var(--line); cursor: pointer; }
    .guest:hover { background: var(--sunken); } .guest:last-child { border-radius: 0 0 16px 16px; }
    .name { display: block; max-width: 100%; border: 0; background: none; padding: 0; color: inherit; font: 600 1rem var(--body); text-align: left; } .name app-icon { color: #c98d0c; vertical-align: -2px; }
    .warn { font-weight: 600; color: var(--danger); }
    .none { padding: 14px 18px 20px; color: var(--ink-2); border-top: 1px solid var(--line); }
    .forecast { margin-top: 18px; }
    ol { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(14, minmax(34px, 1fr)); gap: 6px; overflow-x: auto; }
    li { display: grid; justify-items: center; gap: 6px; }
    ol li { text-align: center; } .pct { font-size: 0.8rem; color: var(--ink-2); }
    .track { display: flex; align-items: flex-end; width: 24px; height: 96px; } .fill { width: 100%; background: var(--sea); border-radius: 4px 4px 0 0; min-height: 2px; }
    .d { font-size: 0.8rem; line-height: 1.3; color: var(--ink-2); } .d b { color: var(--ink); font-size: 0.95rem; } .we .d b { color: var(--danger); }
    @media (max-width: 1240px) { .top { grid-template-columns: 1fr 1fr; } .night { grid-column: 1 / -1; } .night app-facade { height: 380px; } }
    @media (max-width: 760px) { .top { grid-template-columns: minmax(0, 1fr); } .night app-facade { height: 330px; } }
  `,
})
export class DashboardPage {
  private api = inject(Api);
  desk = inject(Desk);
  session = inject(Session);
  actions = inject(BookingActions);
  live = live(() => this.api.get<Dashboard>('/dashboard'));
  d = this.live.data;

  floors = computed<FacadeWindow[][]>(() => {
    const byFloor = new Map<number, FacadeWindow[]>();
    for (const r of this.d()?.rooms ?? []) {
      const w: FacadeWindow = {
        id: r.id,
        label: r.number,
        title: [r.number, label(r.state, 'room'), r.guestName].filter(Boolean).join(', '),
        lit: r.state === 'OCCUPIED' || r.state === 'LEAVING',
        mark: r.state === 'ARRIVING' ? 'arrive' : r.state === 'LEAVING' ? 'leave' : r.state === 'BLOCKED' ? 'blocked' : null,
      };
      byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), w]);
    }
    return [...byFloor.entries()].sort((a, b) => a[0] - b[0]).map(([, w]) => w);
  });

  summary = computed(() => {
    const d = this.d();
    return d ? t('{0} de {1} habitaciones con huéspedes, {2} en el hotel.', d.inHouseRooms, d.rooms.length, peopleText(d.inHouseGuests)) : '';
  });

  pct = (f: { occupied: number; available: number }) => (f.available ? Math.min(100, Math.round((f.occupied / f.available) * 100)) : 0);
  weekend = isWeekend;
  /** Why the guest cannot go up to the room yet, if there is a reason. */
  hold(b: Booking) {
    const room = this.d()?.rooms.find((r) => r.id === b.roomId);
    if (room?.state === 'LEAVING' || room?.state === 'OCCUPIED') return t('Aún ocupada');
    return room && room.housekeeping !== 'CLEAN' ? t('Sin limpiar') : null;
  }

  open(roomId: number) {
    const r = this.d()?.rooms.find((x) => x.id === roomId);
    if (r?.bookingId) this.desk.bookingId.set(r.bookingId);
    else if (r?.state === 'FREE') this.desk.seed.set({ roomId, checkIn: this.d()!.today });
  }
}
