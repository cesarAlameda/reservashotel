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
import { Facade, FacadeWindow } from '../ui/facade';
import { Icon } from '../ui/icon';
import { RangeCalendar } from '../ui/range-calendar';
import { RoomArt } from '../ui/room-art';
import { BookingTicket } from './booking-ticket';
import { SiteHeader } from './site-header';

@Component({
  selector: 'app-hotel',
  imports: [FormsModule, RouterLink, T, DayPipe, NightsPipe, PeoplePipe, MoneyPipe, LabelPipe, Facade, Icon, RangeCalendar, RoomArt, Dialog, SiteHeader, BookingTicket],
  template: `
    @if (error()) { <main class="lost"><h1>{{ error() }}</h1><a class="btn" routerLink="/">{{ 'Volver al inicio' | t }}</a></main> }
    @if (site(); as s) {
      <div class="scene">
        <app-site-header [site]="s" />
        <div class="stage">
          <div class="pitch">
            <h1>{{ s.tagline || s.name }}</h1>
            <p class="lit-text" aria-live="polite">{{ litText() }}</p>
          </div>
          <div class="building"><app-facade [floors]="windows()" [name]="s.name" /></div>
        </div>
        <div class="sea" aria-hidden="true"></div>
      </div>

      <form class="search" (ngSubmit)="search()" #bar>
        <button type="button" class="slot" (click)="picking.set(!picking())" [attr.aria-expanded]="picking()"><span>{{ 'Llegada' | t }}</span><b>{{ from() ? (from() | day: 'medium') : ('Elige el día' | t) }}</b></button>
        <button type="button" class="slot" (click)="picking.set(!picking())" [attr.aria-expanded]="picking()"><span>{{ 'Salida' | t }}</span><b>{{ to() ? (to() | day: 'medium') : ('Elige el día' | t) }}</b></button>
        <div class="slot people"><span>{{ 'Adultos' | t }}</span><div><button type="button" class="step" [disabled]="adults() <= 1" (click)="people(-1, 0)" [attr.aria-label]="'Quitar un adulto' | t"><app-icon name="minus" [size]="15" /></button><b class="num">{{ adults() }}</b><button type="button" class="step" [disabled]="adults() >= 20" (click)="people(1, 0)" [attr.aria-label]="'Añadir un adulto' | t"><app-icon name="plus" [size]="15" /></button></div></div>
        <div class="slot people"><span>{{ 'Niños' | t }}</span><div><button type="button" class="step" [disabled]="children() <= 0" (click)="people(0, -1)" [attr.aria-label]="'Quitar un niño' | t"><app-icon name="minus" [size]="15" /></button><b class="num">{{ children() }}</b><button type="button" class="step" [disabled]="children() >= 20" (click)="people(0, 1)" [attr.aria-label]="'Añadir un niño' | t"><app-icon name="plus" [size]="15" /></button></div></div>
        <button class="btn lamp go" [disabled]="busy()">{{ 'Ver habitaciones' | t }}</button>
        @if (picking()) { <div class="calendar" #cal><app-range-calendar [min]="s.today" [from]="from()" [to]="to()" (changed)="dates($event)" /></div> }
      </form>

      <main>
        @if (failed()) { <p class="alert" role="alert">{{ failed() }}</p> }
        <h2 class="title" #results>@if (offers()) { {{ 'Del {0} al {1}, {2}' | t: (from() | day) : (to() | day) : (nights() | nights) }} } @else { {{ 'Las habitaciones' | t }} }</h2>
        <div class="rooms">
          @for (x of shown(); track x.type.id) {
            <article [class.off]="x.offer && !x.offer.sellable">
              <div class="art">@if (x.type.photoUrl) { <img [src]="x.type.photoUrl" [alt]="x.type.name" loading="lazy" /> } @else { <app-room-art [position]="x.position" /> }</div>
              <div class="about"><h3>{{ x.type.name }}</h3><p>{{ x.type.description }}</p>
                <ul class="facts"><li><app-icon name="users" [size]="17" />{{ 'Para {0}' | t: (x.type.capacity | people) }}</li>@if (x.type.beds) { <li><app-icon name="bed" [size]="17" />{{ x.type.beds }}</li> }@if (x.type.sizeSqm) { <li>{{ x.type.sizeSqm }} m²</li> }</ul>
                <p class="amen">{{ x.type.amenities.join(', ') }}</p></div>
              <div class="price">
                @if (x.offer; as o) {
                  @if (o.sellable) { <b class="num">{{ o.total | money: s.currency }}</b><span>{{ '{0} por noche, impuestos incluidos' | t: (o.perNight | money: s.currency) }}</span>@if (o.roomsLeft <= 3) { <span class="few">{{ (o.roomsLeft === 1 ? 'Queda la última' : 'Quedan {0}') | t: o.roomsLeft }}</span> }<button class="btn primary" (click)="choose(x.type, o)">{{ 'Reservar' | t }}</button> }
                  @else if (o.roomsLeft && o.minNights > nights()) { <span>{{ 'En estas fechas, mínimo {0}.' | t: (o.minNights | nights) }}</span><button class="btn" (click)="change()">{{ 'Cambiar fechas' | t }}</button> }
                  @else { <span>{{ 'Completo en estas fechas.' | t }}</span><button class="btn" (click)="change()">{{ 'Cambiar fechas' | t }}</button> }
                } @else if (offers()) { <span>{{ 'Demasiado pequeña para vuestro grupo.' | t }}</span> }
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
      <app-dialog [side]="true" [heading]="(done() ? '¡Te esperamos!' : 'Tu reserva') | t" (closed)="close()">
        @if (done(); as b) {
          <div class="dialog-body"><p>{{ (b.status === 'PENDING' ? 'El hotel confirmará tu reserva en breve. Guarda este código para consultarla.' : 'Tu reserva está confirmada. Guarda este código para consultarla o cancelarla.') | t }}</p><app-booking-ticket [b]="b" [site]="site()!" /><a class="btn" [routerLink]="['/h', site()!.slug, 'reserva']">{{ 'Ver mi reserva' | t }}</a></div>
        } @else {
          <form (ngSubmit)="book()" #f="ngForm">
            <div class="dialog-body">
              <p class="pick"><b>{{ c.type.name }}</b><br />{{ from() | day: 'medium' }} – {{ to() | day: 'medium' }}, {{ nights() | nights }}</p>
              @if (site()!.extras.length) { <fieldset><legend>{{ '¿Añadimos algo?' | t }}</legend>@for (x of site()!.extras; track x.id) { <label class="extra"><input type="checkbox" [name]="'x' + x.id" [ngModel]="picked().has(x.id)" (ngModelChange)="toggle(x.id)" /><span class="grow"><b>{{ x.name }}</b><br /><span class="small muted">{{ x.description }}</span></span><span class="right num"><b>{{ cost(x) | money: site()!.currency }}</b><br /><span class="small muted">{{ x.price | money: site()!.currency }} {{ x.chargeMode | label: 'mode' }}</span></span></label> }</fieldset> }
              <fieldset><legend>{{ 'Tus datos' | t }}</legend><div class="form">
                <label class="field half">{{ 'Nombre' | t }}<input name="fn" [(ngModel)]="me.firstName" required maxlength="80" autocomplete="given-name" /></label>
                <label class="field half">{{ 'Apellidos' | t }}<input name="ln" [(ngModel)]="me.lastName" required maxlength="120" autocomplete="family-name" /></label>
                <label class="field">{{ 'Correo' | t }}<input name="em" type="email" email [(ngModel)]="me.email" required maxlength="160" autocomplete="email" /></label>
                <label class="field">{{ 'Teléfono' | t }}<input name="ph" type="tel" [(ngModel)]="me.phone" required maxlength="40" autocomplete="tel" /></label>
                <label class="field full">{{ '¿Algo que debamos saber?' | t }}<textarea name="rq" [(ngModel)]="me.specialRequests" maxlength="1000" [placeholder]="'Hora de llegada, alergias, una cuna…' | t"></textarea></label>
                <label class="check full"><input type="checkbox" name="pr" [(ngModel)]="me.acceptsPrivacy" required />{{ 'Acepto que el hotel use estos datos para gestionar mi reserva.' | t }}</label>
              </div></fieldset>
              @if (bookError()) { <p class="alert" role="alert">{{ bookError() }}</p> }
            </div>
            <div class="dialog-foot sum"><span class="grow"><b class="num">{{ total() | money: site()!.currency }}</b><br /><span class="small muted">{{ 'Se paga en el hotel' | t }}</span></span><button class="btn lamp" [disabled]="busy() || f.invalid">{{ (busy() ? 'Reservando…' : 'Confirmar reserva') | t }}</button></div>
          </form>
        }
      </app-dialog>
    }
  `,
  styles: `
    .lost { padding: 20dvh 24px; display: grid; gap: 20px; justify-items: center; text-align: center; }
    .scene { background: var(--night); color: #fff; position: relative; overflow: hidden; }
    .stage { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 32px; padding: 10px clamp(18px, 5vw, 72px) 0; min-height: min(70dvh, 640px); }
    .pitch { align-self: center; padding-bottom: 90px; display: grid; gap: 20px; } .pitch h1 { font-size: clamp(2.5rem, 5.4vw, 4.9rem); line-height: 1.04; text-wrap: balance; } .lit-text { font-size: 1.15rem; color: #c9dce1; max-width: 42ch; padding-left: 16px; border-left: 5px solid var(--lamp); }
    .building { align-self: end; justify-self: center; width: min(100%, 560px); height: min(66dvh, 600px); position: relative; z-index: 1; }
    .building app-facade { height: 100%; } .sea { height: 74px; background: #0c2730; margin-top: -2px; position: relative; } .sea::before { content: ''; position: absolute; inset: 14px 0 0; background: repeating-linear-gradient(90deg, transparent 0 60px, rgb(247 191 69 / 0.28) 60px 96px, transparent 96px 170px) 0 0 / 100% 3px no-repeat, repeating-linear-gradient(90deg, transparent 0 20px, rgb(247 191 69 / 0.16) 20px 44px, transparent 44px 130px) 0 14px / 100% 3px no-repeat; }
    .search { position: relative; z-index: 4; width: min(1080px, calc(100% - 32px)); margin: -38px auto 0; display: grid; grid-template-columns: 1.3fr 1.3fr 1fr 1fr auto; background: var(--surface); border-radius: 18px; box-shadow: 0 18px 44px rgb(6 24 31 / 0.22); }
    .slot { text-align: left; border: 0; background: none; color: inherit; padding: 15px 20px; border-right: 1px solid var(--line); font: inherit; display: grid; gap: 3px; align-content: center; } .slot:first-child { border-radius: 18px 0 0 18px; } button.slot:hover { background: var(--sunken); } .slot span { font-size: 0.875rem; color: var(--ink-2); } .slot b { font-size: 1.05rem; font-weight: 650; }
    .people div { display: flex; align-items: center; gap: 10px; } .people b { min-width: 18px; text-align: center; } .step { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; border: 1.5px solid var(--line); background: none; color: var(--ink); } .step:disabled { opacity: 0.35; }
    .go { margin: 14px; min-height: 52px; padding: 0 24px; font-size: 1rem; }
    .calendar { scroll-margin-bottom: 20px; position: absolute; top: calc(100% + 10px); left: 0; width: min(700px, 100%); background: var(--surface); border-radius: 18px; padding: 22px 24px; box-shadow: 0 24px 60px rgb(6 24 31 / 0.3); }
    main:not(.lost) { max-width: 1080px; margin: auto; padding: 60px 16px 70px; } .title { font-size: 2.1rem; margin-bottom: 22px; scroll-margin-top: 20px; }
    .rooms { display: grid; gap: 20px; } article { display: grid; grid-template-columns: 340px minmax(0, 1fr) 220px; background: var(--surface); border-radius: 20px; overflow: hidden; border: 1px solid var(--line); } .art { min-height: 226px; } .art img, .art app-room-art { width: 100%; height: 100%; object-fit: cover; display: block; } .off .art { filter: saturate(0.25) brightness(0.9); }
    .about { padding: 22px 24px; display: grid; gap: 10px; align-content: start; } .about h3 { font: 400 1.6rem/1.2 var(--display); } .facts { list-style: none; display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 0; padding: 0; font-weight: 550; font-size: 0.95rem; } .facts li { display: flex; gap: 7px; align-items: center; } .amen { color: var(--ink-2); font-size: 0.925rem; }
    .price { padding: 22px; display: grid; gap: 4px; align-content: center; text-align: right; border-left: 2px dashed var(--line); } .price b { font-size: 1.9rem; font-weight: 650; line-height: 1.1; } .price span { color: var(--ink-2); font-size: 0.9rem; } .price .few { color: var(--danger); font-weight: 650; } .price .btn { margin-top: 10px; }
    .cover { width: 100%; aspect-ratio: 21 / 9; object-fit: cover; border-radius: 20px; margin-top: 70px; display: block; } .house { margin-top: 56px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 48px; } .house h2 { font-size: 2.1rem; margin-bottom: 12px; } .desc { font-size: 1.1rem; max-width: 52ch; white-space: pre-line; } dl { display: grid; grid-template-columns: auto 1fr; gap: 9px 24px; margin: 0; align-content: start; } dt { color: var(--ink-2); } dd { margin: 0; font-weight: 550; }
    footer { background: var(--night); color: #c9dce1; padding: 28px clamp(18px, 5vw, 72px); display: flex; justify-content: space-between; gap: 20px; flex-wrap: wrap; } footer a { color: #9db9c1; }
    form { display: flex; flex-direction: column; flex: 1; } .search { display: grid; flex-direction: unset; }
    .pick { background: var(--sunken); border: 1px solid var(--line); padding: 14px 18px; border-radius: 14px; } fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: 10px; min-width: 0; } legend { font: 400 1.35rem var(--display); padding: 6px 0 10px; } .extra { display: flex; gap: 14px; align-items: center; border: 1.5px solid var(--line); border-radius: 13px; padding: 11px 15px; cursor: pointer; } .extra:has(:checked) { border-color: var(--sea); background: var(--sunken); } .extra input { width: 19px; height: 19px; accent-color: var(--sea); flex: none; } .sum b { font-size: 1.5rem; line-height: 1.2; }
    @media (max-width: 940px) { article { grid-template-columns: 240px 1fr; } .price { grid-column: 1 / -1; border-left: 0; border-top: 2px dashed var(--line); text-align: left; } .price .btn { justify-self: start; } .search { grid-template-columns: 1fr 1fr; } .slot { border-bottom: 1px solid var(--line); } .slot:nth-child(2n) { border-right: 0; } .go { grid-column: 1 / -1; } }
    @media (max-width: 700px) { .stage { grid-template-columns: 1fr; gap: 8px; min-height: 0; } .pitch { padding: 22px 0 8px; } .building { height: 340px; } .search { margin-top: -30px; } .calendar { padding: 16px 12px; } article, .house { grid-template-columns: minmax(0, 1fr); } .art { height: 190px; min-height: 0; } .slot { padding: 13px 14px; } .house { gap: 24px; } }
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

  /** The public API says how many rooms are free, never which, so the lit windows are spread evenly. */
  windows = computed<FacadeWindow[][]>(() => {
    const floors = this.site()?.floors ?? [];
    const total = floors.reduce((a, b) => a + b, 0);
    const free = this.free();
    let i = 0;
    return floors.map((count) =>
      Array.from({ length: count }, () => {
        const k = (i++ * 7) % Math.max(1, total);
        return { id: i, lit: free === null ? k % 3 !== 0 : Math.floor(((k + 1) * free) / total) > Math.floor((k * free) / total), dim: free !== null };
      }),
    );
  });
  litText = computed(() => {
    const free = this.free();
    if (free === null) return t('Elige tus fechas y se encenderán las habitaciones libres.');
    if (free === 0) return t('No queda ninguna luz encendida para esas fechas. Prueba con otras.');
    return free === 1 ? t('Queda una luz encendida: una habitación libre para tus fechas.') : t('{0} luces encendidas: las habitaciones libres para tus fechas.', free);
  });
  shown = computed(() => {
    const list = (this.site()?.roomTypes ?? []).map((type, position) => ({ type, position, offer: this.offers()?.find((o) => o.roomTypeId === type.id) ?? null }));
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
