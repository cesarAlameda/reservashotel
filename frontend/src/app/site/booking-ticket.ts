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
    <div class="ref"><div><span class="small muted">{{ 'Código' | t }}</span><strong>{{ x.code }}</strong></div><span class="status {{ x.status }}">{{ x.status | label: 'status' }}</span></div>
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
    @if (x.cancellable) { <p class="small muted">{{ 'Cancelación gratuita hasta el {0}.' | t: (x.freeCancelUntil | moment: site().timezone) }}</p> }
  `,
  styles: `
    :host { display: grid; gap: 16px; } .ref { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--ink); padding-bottom: 12px; } .ref div { display: grid; } .ref strong { font: 400 1.6rem/1.2 var(--mono); }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 20px; margin: 0; } dt { color: var(--ink-2); } dd { margin: 0; text-align: right; font-weight: 550; } .sum { border-top: 1px solid var(--ink); padding-top: 10px; font-size: 1.05rem; color: var(--ink); }
  `,
})
export class BookingTicket {
  b = input.required<SiteBooking>();
  site = input.required<Site>();
}
