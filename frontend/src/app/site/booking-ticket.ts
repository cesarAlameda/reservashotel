import { Component, input } from '@angular/core';
import { DayPipe, MomentPipe, NightsPipe } from '../core/dates';
import { T } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { Site, SiteBooking } from '../core/models';
import { MoneyPipe } from '../core/money';

/** The booking as the big tag of a hotel key. */
@Component({
  selector: 'app-booking-ticket',
  imports: [T, DayPipe, NightsPipe, MoneyPipe, MomentPipe, LabelPipe],
  template: `
    @let x = b();
    <div class="fob"><i></i><div><span>{{ 'Código' | t }}</span><strong>{{ x.code }}</strong></div><span class="state">{{ x.status | label: 'status' }}</span></div>
    <dl>
      <dt>{{ 'A nombre de' | t }}</dt><dd>{{ x.guestName }}</dd>
      <dt>{{ 'Habitación' | t }}</dt><dd>{{ x.roomTypeName }}</dd>
      <dt>{{ 'Llegada' | t }}</dt><dd>{{ x.checkIn | day: 'long' }}, {{ 'desde las {0}' | t: site().checkInTime.slice(0, 5) }}</dd>
      <dt>{{ 'Salida' | t }}</dt><dd>{{ x.checkOut | day: 'long' }}, {{ 'hasta las {0}' | t: site().checkOutTime.slice(0, 5) }}</dd>
      @if (x.status !== 'CANCELLED') { <dt>{{ 'Alojamiento, {0}' | t: (x.nights | nights) }}</dt><dd class="num">{{ x.roomTotal | money: site().currency }}</dd> }
      @for (e of x.extras; track $index) { <dt>{{ e.description }}</dt><dd class="num">{{ e.amount | money: site().currency }}</dd> }
      <dt class="sum">Total</dt><dd class="sum num">{{ x.total | money: site().currency }}</dd>
      @if (x.balance !== x.total) { <dt>{{ 'Pendiente de pago' | t }}</dt><dd class="num">{{ x.balance | money: site().currency }}</dd> }
    </dl>
    @if (x.cancellable) { <p class="small muted">{{ 'Puedes cancelar gratis hasta el {0}.' | t: (x.freeCancelUntil | moment: site().timezone) }}</p> }
  `,
  styles: `
    :host { display: grid; gap: 16px; } .fob { display: flex; align-items: center; gap: 20px; background: var(--night); color: #fff; border-radius: 48px 16px 16px 48px; padding: 20px 24px 20px 28px; } .fob i { width: 24px; height: 24px; border-radius: 50%; background: var(--surface); box-shadow: 0 0 0 5px var(--lamp); flex: none; } .fob div { flex: 1; display: grid; } .fob span { color: #c9dce1; font-size: 0.9rem; } .fob strong { font: 400 clamp(1.5rem, 6vw, 2.1rem)/1.15 var(--display); color: var(--lamp); letter-spacing: 0.04em; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 9px 20px; margin: 0; } dt { color: var(--ink-2); } dd { margin: 0; text-align: right; font-weight: 550; } .sum { border-top: 1px solid var(--line); padding-top: 10px; font-size: 1.2rem; font-weight: 700; color: var(--ink); }
  `,
})
export class BookingTicket {
  b = input.required<SiteBooking>();
  site = input.required<Site>();
}
