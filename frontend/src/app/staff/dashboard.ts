import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { DayPipe, NightsPipe, isWeekend, peopleText } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { live } from '../core/live';
import { Booking, Dashboard } from '../core/models';
import { MoneyPipe } from '../core/money';
import { BookingActions } from './booking-actions';

@Component({
  selector: 'app-dashboard',
  imports: [DayPipe, T, LabelPipe, NightsPipe, MoneyPipe, RouterLink],
  template: `
    <div class="page">
      @if (d(); as d) {
        <header class="page-head">
          <div>
            <h1>{{ d.today | day: 'long' }}</h1>
            <p>{{ summary() }}</p>
          </div>
          <div class="row wrap">@if (d.incomplete) { <a class="btn" routerLink="/app/reservas" [queryParams]="{ incompletas: 1 }">{{ 'Faltan datos: {0}' | t: d.incomplete }}</a> }
          @if (d.pending) { <a class="btn" routerLink="/app/reservas" [queryParams]="{ estado: 'PENDING' }">{{ 'Por confirmar: {0}' | t: d.pending }}</a> }</div>
        </header>
        @if (d.rooms.length) {
          <section class="plan" [attr.aria-label]="'Habitaciones esta noche' | t">
            @for (f of floors(); track f.floor) {
              <h2>{{ 'Planta {0}' | t: f.floor }}</h2>
              <div class="rooms">
                @for (r of f.rooms; track r.id) {
                  <button class="room {{ r.state }}" [disabled]="r.state === 'BLOCKED'" (click)="open(r.id)">
                    <span class="between"><span class="no">{{ r.number }}</span>@if (r.housekeeping !== 'CLEAN') { <span class="status {{ r.housekeeping }}">{{ r.housekeeping | label: 'cleaning' }}</span> }</span>
                    <span class="who ellipsis">{{ r.guestName }}</span>
                    <span class="status {{ r.state }}">{{ r.state | label: 'room' }}</span>
                  </button>
                }
              </div>
            }
          </section>
        } @else {
          <div class="panel empty"><h2>{{ 'Todavía no hay habitaciones' | t }}</h2><a class="btn primary" routerLink="/app/habitaciones">{{ 'Añadir habitaciones' | t }}</a></div>
        }
        <div class="two">
          <section>
            <h2>{{ 'Llegadas' | t }}</h2>
            <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Hab.' | t }}</th><th>{{ 'Huésped' | t }}</th><th class="right num">{{ d.arrivals.length }}</th></tr></thead><tbody>
              @for (b of d.arrivals; track b.id) {
                <tr class="open" (click)="desk.bookingId.set(b.id)"><td><span class="tag">{{ b.roomNumber }}</span></td>
                  <td class="guest"><button class="name">{{ b.guestName }}</button> @if (b.vip) { <span class="vip">VIP</span> }
                    <div class="small muted">@if (hold(b); as why) { <span class="due">{{ why }}</span> } @else { {{ b.nights | nights }}, {{ b.roomTypeName }} }</div></td>
                  <td class="right"><button class="btn small" (click)="$event.stopPropagation(); actions.checkIn(b)">{{ 'Check-in' | t }}</button></td></tr>
              } @empty { <tr><td colspan="3" class="muted">{{ 'Sin llegadas pendientes.' | t }}</td></tr> }
            </tbody></table></div>
          </section>
          <section>
            <h2>{{ 'Salidas' | t }}</h2>
            <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Hab.' | t }}</th><th>{{ 'Huésped' | t }}</th><th class="right num">{{ d.departures.length }}</th></tr></thead><tbody>
              @for (b of d.departures; track b.id) {
                <tr class="open" (click)="desk.bookingId.set(b.id)"><td><span class="tag">{{ b.roomNumber }}</span></td>
                  <td class="guest"><button class="name">{{ b.guestName }}</button> @if (b.vip) { <span class="vip">VIP</span> }
                    <div class="small muted">@if (b.checkOut < d.today) { <span class="due">{{ 'Debía salir el {0}' | t: (b.checkOut | day) }}</span> } @else if (b.balance > 0) { <span class="due">{{ 'Debe {0}' | t: (b.balance | money) }}</span> } @else { {{ 'Todo pagado' | t }} }</div></td>
                  <td class="right"><button class="btn small" (click)="$event.stopPropagation(); actions.checkOut(b)">{{ 'Check-out' | t }}</button></td></tr>
              } @empty { <tr><td colspan="3" class="muted">{{ 'Sin salidas pendientes.' | t }}</td></tr> }
            </tbody></table></div>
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
    /* the floor plan as a ledger: one line per storey, one box per room */
    .plan { display: grid; grid-template-columns: 88px minmax(0, 1fr); border-bottom: 1px solid var(--ink); }
    .plan h2 { border-top: 1px solid var(--ink); padding-top: 12px; font-size: 1.1rem; }
    .rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); border-top: 1px solid var(--ink); overflow: hidden; }
    .room { display: grid; gap: 2px; align-content: start; justify-items: start; min-width: 0; padding: 10px 12px 12px; margin-bottom: -1px; border: 0; border-left: 1px solid var(--rule); border-bottom: 1px solid var(--rule); background: none; color: inherit; font: inherit; text-align: left; }
    .room .between { width: 100%; min-height: 24px; } .no { font: 400 1.15rem/1.2 var(--mono); } .who { max-width: 100%; min-height: 1.45em; margin-bottom: 4px; font-size: 0.85rem; font-weight: 550; }
    .room:is(.OCCUPIED, .LEAVING) { background: var(--stone); } .room:hover:not(:disabled) { box-shadow: inset 0 0 0 1px var(--ink); } .room:disabled { cursor: default; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin: 32px 0; align-items: start; } .two section { min-width: 0; } .two h2 { margin-bottom: 10px; }
    .name { border: 0; background: none; padding: 0; color: inherit; font: 600 0.9rem var(--body); text-align: left; } .guest { width: 100%; } .two td { vertical-align: middle; }
    ol { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: repeat(14, minmax(40px, 1fr)); overflow-x: auto; border-bottom: 1px solid var(--ink); }
    ol li { display: grid; text-align: center; border-left: 1px solid var(--rule); } ol li:first-child { border: 0; } .pct { padding: 4px 0; }
    .track { display: flex; align-items: flex-end; height: 72px; padding: 0 20%; border-bottom: 1px solid var(--ink); } .fill { width: 100%; background: var(--ink-2); min-height: 1px; }
    .d { padding: 4px 0 6px; font-size: 0.78rem; line-height: 1.35; color: var(--ink-2); } .d b { color: var(--ink); } .we { background: var(--stone); }
    @media (max-width: 1100px) { .two { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 760px) { .plan { grid-template-columns: minmax(0, 1fr); } .plan h2 { padding: 8px 0; } .rooms { grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); border-top-color: var(--rule); } .room { padding: 8px; } .room .between { flex-wrap: wrap; gap: 2px 6px; } }
  `,
})
export class DashboardPage {
  private api = inject(Api);
  desk = inject(Desk);
  actions = inject(BookingActions);
  live = live(() => this.api.get<Dashboard>('/dashboard'));
  d = this.live.data;

  floors = computed(() => {
    const byFloor = new Map<number, Dashboard['rooms']>();
    for (const r of this.d()?.rooms ?? []) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), r]);
    return [...byFloor.entries()].sort((a, b) => a[0] - b[0]).map(([floor, rooms]) => ({ floor, rooms }));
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
