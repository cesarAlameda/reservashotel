import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorText } from '../core/api';
import { Day, NightsPipe, addDays, daysBetween, localToday } from '../core/dates';
import { Desk, NewBookingSeed } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe, options } from '../core/labels';
import { BookingDetail, ChargeMode, Extra, Guest, Offer, Page, Source } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';

export const units = (mode: ChargeMode, nights: number, people: number) => ({ PER_STAY: 1, PER_NIGHT: nights, PER_PERSON: people, PER_PERSON_NIGHT: nights * people })[mode];

@Component({
  selector: 'app-booking-form',
  imports: [Dialog, FormsModule, T, NightsPipe, MoneyPipe, LabelPipe],
  template: `
    <app-dialog [wide]="true" [heading]="'Nueva reserva' | t" (closed)="desk.seed.set(null)">
      <form (ngSubmit)="save()" #f="ngForm">
        <div class="dialog-body">
          <div class="form">
            <label class="field third">{{ 'Llegada' | t }}<input type="date" name="in" [ngModel]="checkIn()" (ngModelChange)="setIn($event)" required /></label>
            <label class="field third">{{ 'Salida' | t }}<input type="date" name="out" [ngModel]="checkOut()" (ngModelChange)="checkOut.set($event)" [min]="checkIn()" required /></label>
            <div class="third row people">
              <label class="field">{{ 'Adultos' | t }}<input type="number" name="ad" min="1" max="50" [ngModel]="adults()" (ngModelChange)="adults.set($event ?? 1)" required /></label>
              <label class="field">{{ 'Niños' | t }}<input type="number" name="ch" min="0" max="50" [ngModel]="children()" (ngModelChange)="children.set($event ?? 0)" required /></label>
            </div>
          </div>

          <fieldset>
            <legend>{{ 'Habitación' | t }}</legend>
            @if (failed()) { <p class="alert">{{ failed() }}</p> }
            <div class="offers">@for (o of offers(); track o.type.id) {
              <label class="offer" [class.on]="typeId() === o.type.id" [class.off]="!o.rooms.length">
                <input type="radio" name="type" [value]="o.type.id" [ngModel]="typeId()" (ngModelChange)="pickType($event)" [disabled]="!o.rooms.length" />
                <span class="grow"><b>{{ o.type.name }}</b><br /><span class="small muted">
                  @if (!o.rooms.length) { {{ 'Completo' | t }} } @else { {{ 'Libres: {0}' | t: o.rooms.length }} }
                  @if (o.quote.closed) { <span class="warn">{{ 'Cerrado a la venta en la web' | t }}</span> } @else if (o.quote.minNights > nights()) { <span class="warn">{{ 'Mínimo {0}' | t: (o.quote.minNights | nights) }}</span> }
                </span></span>
                @if (typeId() === o.type.id) {
                  <select name="room" [ngModel]="roomId()" (ngModelChange)="roomId.set($event)" [attr.aria-label]="'Número de habitación' | t"><option [ngValue]="null">{{ 'La primera libre' | t }}</option>@for (r of o.rooms; track r.id) { <option [ngValue]="r.id">{{ r.number }}</option> }</select>
                }
                <span class="right num"><b>{{ o.quote.total | money }}</b><br /><span class="small muted">{{ o.quote.nights.length | nights }}</span></span>
              </label>
            } @empty { @if (!failed()) { <p class="muted">{{ 'No hay habitaciones para tantas personas.' | t }}</p> } }</div>
          </fieldset>

          <fieldset>
            <legend>{{ 'Huésped' | t }}</legend>
            @if (guest(); as g) {
              <div class="box between"><span><b>{{ g.firstName }} {{ g.lastName }}</b>&ngsp;<span class="muted">{{ g.email }}</span></span><button type="button" class="link" (click)="guest.set(null)">{{ 'Cambiar' | t }}</button></div>
            } @else {
              <div class="search">
                <input name="q" [ngModel]="query()" (ngModelChange)="search($event)" [placeholder]="'Buscar un huésped registrado' | t" autocomplete="off" />
                @if (found().length) { <ul>@for (g of found(); track g.id) { <li><button type="button" (click)="guest.set(g); found.set([])"><b>{{ g.firstName }} {{ g.lastName }}</b> <span class="muted small">{{ g.email ?? g.phone }}</span></button></li> }</ul> }
              </div>
              <div class="form">
                <label class="field half">{{ 'Nombre' | t }}<input name="fn" [(ngModel)]="fresh.firstName" required maxlength="80" /></label>
                <label class="field half">{{ 'Apellidos' | t }}<input name="ln" [(ngModel)]="fresh.lastName" required maxlength="120" /></label>
                <label class="field">{{ 'Correo' | t }}<input name="em" type="email" email [(ngModel)]="fresh.email" maxlength="160" /></label>
                <label class="field">{{ 'Teléfono' | t }}<input name="ph" type="tel" [(ngModel)]="fresh.phone" maxlength="40" /></label>
              </div>
            }
          </fieldset>

          @if (extras().length) {
            <fieldset>
              <legend>{{ 'Extras' | t }}</legend>
              <div class="extras">@for (x of extras(); track x.id) { <label class="check"><input type="checkbox" [name]="'x' + x.id" [ngModel]="picked().has(x.id)" (ngModelChange)="toggle(x.id)" /><span>{{ x.name }}<br /><span class="small muted">{{ x.price | money }} {{ x.chargeMode | label: 'mode' }}</span></span></label> }</div>
            </fieldset>
          }

          <div class="form">
            <label class="field third">{{ 'Canal' | t }}<select name="src" [(ngModel)]="source">@for (o of sources; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
            <label class="field third">{{ 'Referencia en el canal' | t }}<input name="ref" [(ngModel)]="externalRef" maxlength="80" [placeholder]="'Opcional' | t" /></label>
            <label class="field third">{{ 'Precio de la estancia' | t }}<input type="number" name="np" min="0" step="0.01" [ngModel]="agreed()" (ngModelChange)="agreed.set($event)" [placeholder]="'Según tarifa' | t" /></label>
            <label class="field half">{{ 'Idioma del huésped' | t }}<select name="lang" [(ngModel)]="language"><option value="es">Español</option><option value="en">English</option></select></label>
            <label class="field full">{{ 'Peticiones del huésped' | t }}<textarea name="req" [(ngModel)]="requests" maxlength="1000"></textarea></label>
            <label class="check full"><input type="checkbox" name="pend" [(ngModel)]="pending" />{{ 'Dejar pendiente de confirmar' | t }}</label>
          </div>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        </div>
        <div class="dialog-foot">
          <span class="total grow"><span class="muted">Total</span> <b class="num">{{ total() | money }}</b></span>
          <button class="btn primary" [disabled]="busy() || f.invalid || !typeId()">{{ 'Crear reserva' | t }}</button>
        </div>
      </form>
    </app-dialog>
  `,
  styles: `
    .people { align-items: start; } .people .field { flex: 1; }
    .offers { display: grid; border-top: 1px solid var(--ink); }
    .offer { display: flex; align-items: center; gap: 14px; padding: 10px 12px; border-bottom: 1px solid var(--rule); cursor: pointer; } .offer.on { background: var(--stone); } .offer.off { color: var(--ink-3); cursor: default; } .offer.off .muted { color: inherit; }
    .offer input { width: 16px; height: 16px; flex: none; margin: 0; } .offer select { width: 150px; } .warn { color: var(--terra); font-weight: 550; }
    .search { position: relative; } .search ul { position: absolute; z-index: 5; inset: 35px 0 auto; background: var(--bone); border: 1px solid var(--ink); list-style: none; margin: 0; padding: 0; } .search li + li { border-top: 1px solid var(--rule); } .search li button { width: 100%; text-align: left; border: 0; background: none; color: inherit; font: inherit; padding: 9px 12px; } .search li button:hover { background: var(--stone); }
    .extras { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 12px; }
    .box.between { display: flex; } .total b { font-size: 1.2rem; margin-left: 8px; }
    @media (max-width: 640px) { .offer { flex-wrap: wrap; } .offer select { order: 4; width: 100%; } .search ul { top: 43px; } }
  `,
})
export class BookingForm implements OnInit {
  private api = inject(Api);
  desk = inject(Desk);
  seed = input.required<NewBookingSeed>();
  sources = options('source');

  checkIn = signal<Day>(localToday());
  checkOut = signal<Day>(addDays(localToday(), 1));
  adults = signal(2);
  children = signal(0);
  offers = signal<Offer[]>([]);
  typeId = signal<number | null>(null);
  roomId = signal<number | null>(null);
  extras = signal<Extra[]>([]);
  picked = signal(new Set<number>());
  /** What the guest and the channel agreed for the whole stay. */
  agreed = signal<number | null>(null);
  externalRef = '';
  query = signal('');
  found = signal<Guest[]>([]);
  guest = signal<Pick<Guest, 'id' | 'firstName' | 'lastName' | 'email'> | null>(null);
  error = signal<string | null>(null);
  failed = signal<string | null>(null);
  busy = signal(false);
  fresh = { firstName: '', lastName: '', email: '', phone: '' };
  source: Source = 'PHONE';
  language = 'es';
  requests = '';
  pending = false;

  nights = computed(() => Math.max(0, daysBetween(this.checkIn(), this.checkOut())));
  total = computed(() => {
    const offer = this.offers().find((o) => o.type.id === this.typeId());
    if (!offer) return 0;
    const n = this.nights();
    const room = this.agreed() ?? offer.quote.total;
    return this.extras().filter((x) => this.picked().has(x.id)).reduce((sum, x) => sum + x.price * units(x.chargeMode, n, this.adults() + this.children()), room);
  });

  constructor() {
    effect(() => {
      const q = { checkIn: this.checkIn(), checkOut: this.checkOut(), people: this.adults() + this.children() };
      untracked(() => this.load(q));
    });
  }

  ngOnInit() {
    const s = this.seed();
    if (s.checkIn) this.checkIn.set(s.checkIn);
    this.checkOut.set(s.checkOut ?? addDays(this.checkIn(), 1));
    if (s.guestId) this.guest.set({ id: s.guestId, firstName: s.guestName ?? '', lastName: '', email: null });
    this.api.get<Extra[]>('/extras').then((l) => this.extras.set(l.filter((x) => x.active)));
  }

  setIn(d: Day) {
    if (!d) return;
    const nights = Math.max(1, this.nights());
    this.checkIn.set(d);
    if (this.checkOut() <= d) this.checkOut.set(addDays(d, nights));
  }

  private run = 0;
  private async load(q: { checkIn: Day; checkOut: Day; people: number }) {
    const mine = ++this.run;
    if (!q.checkIn || !q.checkOut || q.checkOut <= q.checkIn) {
      this.offers.set([]);
      return;
    }
    try {
      const offers = await this.api.get<Offer[]>('/availability', q);
      if (mine !== this.run) return;
      this.failed.set(null);
      this.offers.set(offers);
      const wanted = this.roomId() ?? this.seed().roomId;
      const withRoom = offers.find((o) => o.rooms.some((r) => r.id === wanted));
      if (withRoom) {
        this.typeId.set(withRoom.type.id);
        this.roomId.set(wanted!);
      } else {
        this.roomId.set(null);
        const same = offers.find((o) => o.type.id === this.typeId() && o.rooms.length);
        this.typeId.set((same ?? offers.find((o) => o.rooms.length))?.type.id ?? null);
      }
    } catch (e) {
      if (mine === this.run) (this.failed.set(errorText(e)), this.offers.set([]), this.typeId.set(null));
    }
  }

  pickType(id: number) {
    this.typeId.set(id);
    this.roomId.set(null);
  }

  toggle(id: number) {
    this.picked.update((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  private timer?: ReturnType<typeof setTimeout>;
  search(q: string) {
    this.query.set(q);
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      const items = q.trim().length < 2 ? [] : (await this.api.get<Page<Guest>>('/guests', { q })).items.slice(0, 6);
      if (q === this.query()) this.found.set(items);
    }, 220);
  }

  async save() {
    this.busy.set(true);
    this.error.set(null);
    const g = this.guest();
    try {
      const b = await this.api.post<BookingDetail>('/bookings', {
        roomTypeId: this.typeId(), roomId: this.roomId(), guestId: g?.id, guest: g ? null : { ...this.fresh, email: this.fresh.email || null, vip: false },
        checkIn: this.checkIn(), checkOut: this.checkOut(), adults: this.adults(), children: this.children(), source: this.source, pending: this.pending,
        extraIds: [...this.picked()], roomTotal: this.agreed(), externalRef: this.externalRef || null, specialRequests: this.requests || null, language: this.language,
      });
      this.desk.seed.set(null);
      this.desk.touch();
      this.desk.say(t('Reserva creada: {0}', b.summary.code));
      this.desk.bookingId.set(b.summary.id);
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
