import { Component, ElementRef, OnInit, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { Api, errorCode, errorText } from '../core/api';
import { Day, DayPipe, NightsPipe, PeoplePipe, daysBetween } from '../core/dates';
import { T, lang, t } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { Site, SiteBooking, SiteExtra, SiteOffer, SiteType } from '../core/models';
import { MoneyPipe } from '../core/money';
import { units } from '../staff/booking-form';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { RangeCalendar } from '../ui/range-calendar';
import { BookingTicket } from './booking-ticket';
import { SiteHeader } from './site-header';

@Component({
  selector: 'app-hotel',
  imports: [FormsModule, RouterLink, T, DayPipe, NightsPipe, PeoplePipe, MoneyPipe, LabelPipe, Icon, RangeCalendar, Dialog, SiteHeader, BookingTicket],
  template: `
    @if (error()) { <main class="lost"><h1>{{ error() }}</h1><a class="btn" routerLink="/">{{ 'Volver al inicio' | t }}</a></main> }
    @if (site(); as s) {
      <app-site-header [site]="s" />
      <div class="intro"><h1>{{ s.tagline || s.name }}</h1><p class="muted" aria-live="polite">{{ freeText() }}</p></div>

      <form class="search" (ngSubmit)="search()" #bar>
        <button type="button" class="slot" (click)="picking.set(!picking())" [attr.aria-expanded]="picking()"><span>{{ 'Llegada' | t }}</span><b>{{ from() ? (from() | day: 'medium') : ('Indicar día' | t) }}</b></button>
        <button type="button" class="slot" (click)="picking.set(!picking())" [attr.aria-expanded]="picking()"><span>{{ 'Salida' | t }}</span><b>{{ to() ? (to() | day: 'medium') : ('Indicar día' | t) }}</b></button>
        <div class="slot people"><span>{{ 'Adultos' | t }}</span><div><button type="button" class="step" [disabled]="adults() <= 1" (click)="people(-1, 0)" [attr.aria-label]="'Quitar un adulto' | t"><app-icon name="minus" [size]="15" /></button><b class="num">{{ adults() }}</b><button type="button" class="step" [disabled]="adults() >= 20" (click)="people(1, 0)" [attr.aria-label]="'Añadir un adulto' | t"><app-icon name="plus" [size]="15" /></button></div></div>
        <div class="slot people"><span>{{ 'Niños' | t }}</span><div><button type="button" class="step" [disabled]="children() <= 0" (click)="people(0, -1)" [attr.aria-label]="'Quitar un niño' | t"><app-icon name="minus" [size]="15" /></button><b class="num">{{ children() }}</b><button type="button" class="step" [disabled]="children() >= 20" (click)="people(0, 1)" [attr.aria-label]="'Añadir un niño' | t"><app-icon name="plus" [size]="15" /></button></div></div>
        <button class="btn verify go" [disabled]="busy()">{{ 'Ver habitaciones' | t }}</button>
        @if (picking()) { <div class="calendar" #cal><app-range-calendar [min]="s.today" [from]="from()" [to]="to()" (changed)="dates($event)" /></div> }
      </form>

      <main>
        @if (failed()) { <p class="alert" role="alert">{{ failed() }}</p> }
        <h2 class="title" #results>@if (offers()) { {{ 'Del {0} al {1}, {2}' | t: (from() | day) : (to() | day) : (nights() | nights) }} } @else { {{ 'Las habitaciones' | t }} }</h2>
        <div class="rooms">
          @for (x of shown(); track x.type.id) {
            <article [class.off]="x.offer && !x.offer.sellable">
              @if (x.type.photoUrl) { <img [src]="x.type.photoUrl" [alt]="x.type.name" loading="lazy" /> }
              <div class="about"><h3>{{ x.type.name }}</h3><p>{{ x.type.description }}</p>
                <ul class="facts"><li><app-icon name="users" [size]="17" />{{ 'Para {0}' | t: (x.type.capacity | people) }}</li>@if (x.type.beds) { <li><app-icon name="bed" [size]="17" />{{ x.type.beds }}</li> }@if (x.type.sizeSqm) { <li>{{ x.type.sizeSqm }} m²</li> }</ul>
                <p class="amen">{{ x.type.amenities.join(', ') }}</p></div>
              <div class="price">
                @if (x.offer; as o) {
                  @if (o.sellable) { <b class="num">{{ o.total | money: s.currency }}</b><span>{{ '{0} por noche, impuestos incluidos' | t: (o.perNight | money: s.currency) }}</span>@if (o.roomsLeft <= 3) { <span class="few">{{ (o.roomsLeft === 1 ? 'Queda la última' : 'Quedan {0}') | t: o.roomsLeft }}</span> }<button class="btn primary" (click)="choose(x.type, o)">{{ 'Reservar' | t }}</button> }
                  @else if (o.roomsLeft && o.minNights > nights()) { <span>{{ 'En estas fechas, mínimo {0}.' | t: (o.minNights | nights) }}</span><button class="btn" (click)="change()">{{ 'Cambiar fechas' | t }}</button> }
                  @else { <span>{{ 'Completo en estas fechas.' | t }}</span><button class="btn" (click)="change()">{{ 'Cambiar fechas' | t }}</button> }
                } @else if (offers()) { <span>{{ 'No admite tantas personas.' | t }}</span> }
                @else { <span>{{ 'Desde' | t }}</span><b class="num">{{ x.type.basePrice | money: s.currency }}</b><span>{{ 'por noche' | t }}</span><button class="btn" (click)="change()">{{ 'Elegir fechas' | t }}</button> }
              </div>
            </article>
          }
        </div>
        @if (s.coverUrl) { <img class="cover" [src]="s.coverUrl" [alt]="s.name" loading="lazy" /> }
        <section class="house">
          <div><h2>{{ s.name }}</h2><p class="desc">{{ s.description }}</p></div>
          <dl><dt>{{ 'Entrada' | t }}</dt><dd>{{ 'desde las {0}' | t: s.checkInTime.slice(0, 5) }}</dd><dt>{{ 'Salida' | t }}</dt><dd>{{ 'hasta las {0}' | t: s.checkOutTime.slice(0, 5) }}</dd><dt>{{ 'Cancelación' | t }}</dt><dd>{{ 'gratis hasta {0} horas antes' | t: s.freeCancelHours }}</dd><dt>{{ 'Dónde' | t }}</dt><dd>{{ s.address }}, {{ s.city }}</dd>@if (s.phone) { <dt>{{ 'Teléfono' | t }}</dt><dd><a [href]="'tel:' + s.phone">{{ s.phone }}</a></dd> }@if (s.email) { <dt>{{ 'Correo' | t }}</dt><dd><a [href]="'mailto:' + s.email">{{ s.email }}</a></dd> }</dl>
        </section>
      </main>
      <footer>{{ s.name }}, {{ s.city }}<a routerLink="/app">{{ 'Acceso del personal' | t }}</a></footer>
    }

    @if (chosen(); as c) {
      <app-dialog [side]="true" [heading]="(done() ? 'Reserva registrada' : 'Reserva') | t" (closed)="close()">
        @if (done(); as b) {
          <div class="dialog-body"><p>{{ (b.status === 'PENDING' ? 'El hotel confirmará la reserva en breve. Guarde este código para consultarla.' : 'La reserva está confirmada. Guarde este código para consultarla o cancelarla.') | t }}</p><app-booking-ticket [b]="b" [site]="site()!" /><a class="btn" [routerLink]="['/h', site()!.slug, 'reserva']">{{ 'Ver mi reserva' | t }}</a></div>
        } @else {
          <form (ngSubmit)="book()" #f="ngForm">
            <div class="dialog-body">
              <p class="pick"><b>{{ c.type.name }}</b><br />{{ from() | day: 'medium' }} – {{ to() | day: 'medium' }}, {{ nights() | nights }}</p>
              @if (site()!.extras.length) { <fieldset><legend>{{ 'Servicios adicionales' | t }}</legend>@for (x of site()!.extras; track x.id) { <label class="extra"><input type="checkbox" [name]="'x' + x.id" [ngModel]="picked().has(x.id)" (ngModelChange)="toggle(x.id)" /><span class="grow"><b>{{ x.name }}</b><br /><span class="small muted">{{ x.description }}</span></span><span class="right num"><b>{{ cost(x) | money: site()!.currency }}</b><br /><span class="small muted">{{ x.price | money: site()!.currency }} {{ x.chargeMode | label: 'mode' }}</span></span></label> }</fieldset> }
              <fieldset><legend>{{ 'Datos del huésped' | t }}</legend><div class="form">
                <label class="field half">{{ 'Nombre' | t }}<input name="fn" [(ngModel)]="me.firstName" required maxlength="80" autocomplete="given-name" /></label>
                <label class="field half">{{ 'Apellidos' | t }}<input name="ln" [(ngModel)]="me.lastName" required maxlength="120" autocomplete="family-name" /></label>
                <label class="field">{{ 'Correo' | t }}<input name="em" type="email" email [(ngModel)]="me.email" required maxlength="160" autocomplete="email" /></label>
                <label class="field">{{ 'Teléfono' | t }}<input name="ph" type="tel" [(ngModel)]="me.phone" required maxlength="40" autocomplete="tel" /></label>
                <label class="field full">{{ 'Observaciones para el hotel' | t }}<textarea name="rq" [(ngModel)]="me.specialRequests" maxlength="1000" [placeholder]="'Hora de llegada, alergias, una cuna…' | t"></textarea></label>
                <label class="check full"><input type="checkbox" name="pr" [(ngModel)]="me.acceptsPrivacy" required />{{ 'Acepto que el hotel use estos datos para gestionar mi reserva.' | t }}</label>
              </div></fieldset>
              @if (bookError()) { <p class="alert" role="alert">{{ bookError() }}</p> }
            </div>
            <div class="dialog-foot sum"><span class="grow"><b class="num">{{ total() | money: site()!.currency }}</b><br /><span class="small muted">{{ 'Se paga en el hotel' | t }}</span></span><button class="btn verify" [disabled]="busy() || f.invalid">{{ (busy() ? 'Reservando…' : 'Confirmar reserva') | t }}</button></div>
          </form>
        }
      </app-dialog>
    }
  `,
  styles: `
    .lost { padding: 20dvh 24px; display: grid; gap: 20px; justify-items: start; }
    .intro, .search, main:not(.lost) { width: min(1080px, calc(100% - 32px)); margin: 0 auto; }
    .intro { padding: 48px 0 28px; display: grid; gap: 10px; } .intro h1 { font-size: clamp(2rem, 4.4vw, 3.2rem); max-width: 22ch; text-wrap: balance; }
    form { display: flex; flex-direction: column; flex: 1; }
    .search { position: relative; z-index: 4; display: grid; grid-template-columns: 1.3fr 1.3fr 1fr 1fr auto; border: 1px solid var(--ink); background: var(--bone); }
    .slot { text-align: left; border: 0; background: none; color: inherit; padding: 12px 16px; border-right: 1px solid var(--rule); font: inherit; display: grid; gap: 4px; align-content: center; } button.slot:hover { background: var(--stone); } .slot span { font-size: 0.8rem; color: var(--ink-2); } .slot b { font: 400 0.9rem var(--mono); }
    .people div { display: flex; align-items: center; gap: 10px; } .people b { min-width: 18px; text-align: center; } .step { width: 26px; height: 26px; display: grid; place-items: center; border: 1px solid var(--ink-3); background: none; color: var(--ink); } .step:disabled { border-color: var(--rule); color: var(--rule); }
    .go { min-height: 64px; padding: 0 24px; margin: -1px; }
    .calendar { scroll-margin-bottom: 20px; position: absolute; top: 100%; left: -1px; width: min(700px, calc(100% + 2px)); background: var(--bone); border: 1px solid var(--ink); padding: 20px 24px; }
    main:not(.lost) { padding: 48px 0 64px; } .title { font-size: 1.6rem; margin-bottom: 16px; scroll-margin-top: 20px; }
    .rooms { border-top: 1px solid var(--ink); } article { display: flex; gap: 24px; padding: 20px 0; border-bottom: 1px solid var(--rule); } article > img { width: 260px; aspect-ratio: 3 / 2; object-fit: cover; flex: none; align-self: start; } .off .about { color: var(--ink-2); }
    .about { flex: 1; min-width: 0; display: grid; gap: 8px; align-content: start; max-width: 62ch; } .about h3 { font: 400 1.3rem/1.2 var(--display); } .facts { list-style: none; display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 0; padding: 0; font-weight: 550; } .facts li { display: flex; gap: 7px; align-items: center; } .amen { color: var(--ink-2); font-size: 0.82rem; }
    .price { width: 200px; margin-left: auto; display: grid; gap: 4px; align-content: start; text-align: right; } .price b { font-size: 1.35rem; line-height: 1.1; } .price span { color: var(--ink-2); font-size: 0.82rem; } .price .few { color: var(--terra); font-weight: 600; } .price .btn { margin-top: 10px; }
    .cover { width: 100%; aspect-ratio: 21 / 9; object-fit: cover; margin-top: 48px; display: block; } .house { margin-top: 48px; border-top: 1px solid var(--ink); padding-top: 20px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 48px; } .house h2 { font-size: 1.6rem; margin-bottom: 10px; } .desc { max-width: 60ch; white-space: pre-line; } dl { display: grid; grid-template-columns: auto 1fr; gap: 8px 24px; margin: 0; align-content: start; } dt { color: var(--ink-2); } dd { margin: 0; font-weight: 550; }
    footer { border-top: 1px solid var(--ink); padding: 20px clamp(16px, 5vw, 72px); display: flex; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
    .pick { background: var(--stone); border: 1px solid var(--rule); padding: 12px 16px; } .extra { display: flex; gap: 14px; align-items: center; border-bottom: 1px solid var(--rule); padding: 10px 0; cursor: pointer; } .extra input { width: 16px; height: 16px; flex: none; } .sum b { font-size: 1.2rem; }
    @media (max-width: 940px) { article { flex-wrap: wrap; } .price { width: 100%; margin: 0; text-align: left; } .price .btn { justify-self: start; } .search { grid-template-columns: 1fr 1fr; } .slot { border-bottom: 1px solid var(--rule); } .slot:nth-child(2n) { border-right: 0; } .go { grid-column: 1 / -1; min-height: 48px; } }
    @media (max-width: 700px) { .intro { padding: 28px 0 20px; } .calendar { padding: 16px 12px; } .house { grid-template-columns: minmax(0, 1fr); gap: 24px; } article > img { width: 100%; } .about { flex-basis: 100%; } .slot { padding: 12px; } }
  `,
})
export class Hotel implements OnInit {
  private api = inject(Api);
  private title = inject(Title);
  private results = viewChild<ElementRef<HTMLElement>>('results');
  private cal = viewChild<ElementRef<HTMLElement>>('cal');
  private bar = viewChild<ElementRef<HTMLElement>>('bar');
  slug = input.required<string>();

  site = signal<Site | null>(null);
  error = signal<string | null>(null);
  failed = signal<string | null>(null);
  from = signal<Day | null>(null);
  to = signal<Day | null>(null);
  adults = signal(2);
  children = signal(0);
  picking = signal(false);
  busy = signal(false);
  offers = signal<SiteOffer[] | null>(null);
  chosen = signal<{ type: SiteType; offer: SiteOffer } | null>(null);
  picked = signal(new Set<number>());
  done = signal<SiteBooking | null>(null);
  bookError = signal<string | null>(null);
  me = { firstName: '', lastName: '', email: '', phone: '', specialRequests: '', acceptsPrivacy: false };

  nights = computed(() => (this.from() && this.to() ? daysBetween(this.from()!, this.to()!) : 0));
  free = computed(() => this.offers()?.reduce((n, o) => n + (o.sellable ? o.roomsLeft : 0), 0) ?? null);

  freeText = computed(() => {
    const free = this.free();
    if (free === null) return t('Indique las fechas para ver las habitaciones libres.');
    if (free === 0) return t('No quedan habitaciones libres en esas fechas.');
    return free === 1 ? t('Queda una habitación libre en esas fechas.') : t('{0} habitaciones libres en esas fechas.', free);
  });
  shown = computed(() => {
    const list = (this.site()?.roomTypes ?? []).map((type) => ({ type, offer: this.offers()?.find((o) => o.roomTypeId === type.id) ?? null }));
    return this.offers() ? [...list].sort((a, b) => Number(b.offer?.sellable ?? false) - Number(a.offer?.sellable ?? false)) : list;
  });
  total = computed(() => {
    const c = this.chosen();
    return c ? c.offer.total + (this.site()?.extras ?? []).filter((x) => this.picked().has(x.id)).reduce((s, x) => s + this.cost(x), 0) : 0;
  });

  constructor() {
    effect(() => this.cal()?.nativeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }

  async ngOnInit() {
    try {
      const s = await this.api.get<Site>(`~/public/properties/${this.slug()}`);
      this.title.setTitle(s.name);
      this.site.set(s);
    } catch (e) {
      this.error.set(errorCode(e) === 'not_found' ? t('Este hotel no acepta reservas en línea.') : errorText(e));
    }
  }

  cost = (x: SiteExtra) => x.price * units(x.chargeMode, this.nights(), this.adults() + this.children());

  dates(r: { from: Day; to: Day | null }) {
    this.from.set(r.from);
    this.to.set(r.to);
    this.offers.set(null);
    if (r.to) {
      this.picking.set(false);
      this.search(false);
    }
  }
  people(a: number, c: number) {
    this.adults.update((n) => n + a);
    this.children.update((n) => n + c);
    if (this.offers()) this.search(false);
  }
  change() {
    this.picking.set(true);
    this.bar()?.nativeElement.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  private run = 0;
  async search(scroll = true) {
    if (!this.from() || !this.to()) return this.picking.set(true);
    const mine = ++this.run;
    this.failed.set(null);
    this.picking.set(false);
    try {
      const offers = await this.api.get<SiteOffer[]>(`~/public/properties/${this.slug()}/availability`, { checkIn: this.from(), checkOut: this.to(), people: this.adults() + this.children() });
      if (mine !== this.run) return;
      this.offers.set(offers);
      if (scroll) this.results()?.nativeElement.scrollIntoView({ behavior: 'smooth' });
    } catch (e) {
      if (mine === this.run) (this.offers.set(null), this.failed.set(errorText(e)));
    }
  }

  choose(type: SiteType, offer: SiteOffer) {
    this.bookError.set(null);
    this.done.set(null);
    this.chosen.set({ type, offer });
  }
  toggle(id: number) {
    this.picked.update((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }
  close() {
    this.chosen.set(null);
    if (this.done()) {
      this.done.set(null);
      this.search(false);
    }
  }

  async book() {
    this.busy.set(true);
    this.bookError.set(null);
    try {
      this.done.set(
        await this.api.post<SiteBooking>(`~/public/properties/${this.slug()}/bookings`, {
          ...this.me, specialRequests: this.me.specialRequests || null, roomTypeId: this.chosen()!.type.id, checkIn: this.from(), checkOut: this.to(),
          adults: this.adults(), children: this.children(), extraIds: [...this.picked()], language: lang,
        }),
      );
    } catch (e) {
      this.bookError.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
