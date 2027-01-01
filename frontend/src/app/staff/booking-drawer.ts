import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorText } from '../core/api';
import { Day, DayPipe, MomentPipe, NightsPipe, localToday } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe, options } from '../core/labels';
import { BookingDetail, Extra, Method, Room, Source } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { BookingActions } from './booking-actions';

@Component({
  selector: 'app-booking-drawer',
  imports: [RouterLink, Dialog, FormsModule, Icon, T, DayPipe, NightsPipe, MoneyPipe, MomentPipe, LabelPipe],
  template: `
    <app-dialog [side]="true" [heading]="b()?.summary?.guestName ?? ('Reserva' | t)" (closed)="desk.bookingId.set(null)">
      @if (error()) { <div class="dialog-body"><p class="alert">{{ error() }}</p></div> }
      @if (b(); as b) {
        @let s = b.summary;
        <div class="dialog-body">
          <div class="row wrap"><span class="status {{ s.status }}">{{ s.status | label: 'status' }}</span><span class="code">{{ s.code }}</span><span class="muted">{{ s.source | label: 'source' }}@if (s.externalRef) { <span class="code"> {{ s.externalRef }}</span> }</span>@if (s.vip) { <span class="vip">VIP</span> }</div>

          <div class="stay">
            <div><span>{{ 'Llegada' | t }}</span><b>{{ s.checkIn | day: 'medium' }}</b></div>
            <div><span>{{ 'Salida' | t }}</span><b>{{ s.checkOut | day: 'medium' }}</b></div>
            <div><span class="tag">{{ s.roomNumber }}</span><b>{{ s.nights | nights }}</b></div>
            <p>{{ s.roomTypeName }}. {{ 'Adultos: {0}' | t: s.adults }}@if (s.children) {, {{ 'niños: {0}' | t: s.children }}}</p>
          </div>

          <div class="row wrap">
            @if (s.status === 'PENDING') { <button class="btn verify" (click)="actions.confirm(s)">{{ 'Confirmar reserva' | t }}</button> }
            @if (s.status === 'CONFIRMED' || s.status === 'PENDING') {
              @if (s.checkIn <= today && s.checkOut > today) { <button class="btn verify" (click)="actions.checkIn(s)"><app-icon name="key" />{{ 'Check-in' | t }}</button> }
              <button class="btn" (click)="startEdit()"><app-icon name="edit" [size]="16" />{{ 'Modificar' | t }}</button>
              @if (s.checkIn <= today) { <button class="btn" (click)="actions.cancel(s, true)">{{ 'No se ha presentado' | t }}</button> }
              <button class="link danger" (click)="actions.cancel(s)">{{ 'Cancelar reserva' | t }}</button>
            }
            @if (s.status === 'CHECKED_IN') {
              <button class="btn verify" (click)="actions.checkOut(s)"><app-icon name="logout" />{{ 'Check-out' | t }}</button>
              <button class="btn" (click)="startEdit()"><app-icon name="edit" [size]="16" />{{ 'Modificar' | t }}</button>
            }
          </div>
          @if (arrivesDirty()) { <p class="note">{{ 'La habitación {0} aún no está limpia.' | t: s.roomNumber }}</p> }

          @if (s.incomplete && s.status !== 'CANCELLED' && s.status !== 'NO_SHOW') {
            <form class="box" (ngSubmit)="saveMissing()" #f="ngForm">
              <h3>{{ 'Faltan datos' | t }}</h3>
              <p class="small muted">{{ 'Los calendarios solo traen las fechas. Copie el resto de la página del canal.' | t }}</p>
              @if (missing(); as m) {
                <div class="form">
                  <label class="field half">{{ 'Nombre' | t }}<input name="fn" [(ngModel)]="m.firstName" required maxlength="80" /></label>
                  <label class="field half">{{ 'Apellidos' | t }}<input name="ln" [(ngModel)]="m.lastName" required maxlength="120" /></label>
                  <label class="field half">{{ 'Correo' | t }}<input name="em" type="email" email [(ngModel)]="m.email" maxlength="160" /></label>
                  <label class="field half">{{ 'Teléfono' | t }}<input name="ph" type="tel" [(ngModel)]="m.phone" maxlength="40" /></label>
                  <label class="field half">{{ 'Adultos' | t }}<input type="number" name="ad" min="1" [(ngModel)]="m.adults" required /></label>
                  <label class="field half">{{ 'Niños' | t }}<input type="number" name="ch" min="0" [(ngModel)]="m.children" required /></label>
                  <label class="field half">{{ 'Precio de la estancia' | t }}<input type="number" name="tot" min="0" step="0.01" [(ngModel)]="m.roomTotal" required /></label>
                  <label class="field half">{{ 'Referencia en el canal' | t }}<input name="ref" [(ngModel)]="m.externalRef" maxlength="80" /></label>
                </div>
                <div class="row"><button class="btn primary" [disabled]="f.invalid">{{ 'Guardar datos' | t }}</button><button type="button" class="btn" (click)="missing.set(null)">{{ 'Descartar' | t }}</button></div>
              } @else { <div><button type="button" class="btn primary" (click)="startMissing()">{{ 'Completar datos' | t }}</button></div> }
            </form>
          }

          @if (edit(); as e) {
            <form class="box" (ngSubmit)="saveEdit()" #f="ngForm">
              <h3>{{ 'Modificar la reserva' | t }}</h3>
              <div class="form">
                <label class="field half">{{ 'Llegada' | t }}<input type="date" name="in" [(ngModel)]="e.checkIn" required [disabled]="s.status === 'CHECKED_IN'" /></label>
                <label class="field half">{{ 'Salida' | t }}<input type="date" name="out" [(ngModel)]="e.checkOut" required [min]="e.checkIn" /></label>
                <label class="field full">{{ 'Habitación' | t }}<select name="room" [(ngModel)]="e.roomId">@for (r of rooms(); track r.id) { <option [ngValue]="r.id">{{ r.number }}, {{ r.roomTypeName }}</option> }</select></label>
                <label class="field half">{{ 'Adultos' | t }}<input type="number" name="ad" min="1" [(ngModel)]="e.adults" required /></label>
                <label class="field half">{{ 'Niños' | t }}<input type="number" name="ch" min="0" [(ngModel)]="e.children" required /></label>
                <label class="field half">{{ 'Precio por noche' | t }}<input type="number" name="price" min="0" step="0.01" [(ngModel)]="e.nightlyPrice" [placeholder]="'El acordado' | t" /></label>
                <label class="field half">{{ 'Canal' | t }}<select name="src" [(ngModel)]="e.source">@for (o of sources; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
                <label class="field full">{{ 'Referencia en el canal' | t }}<input name="ref" [(ngModel)]="e.externalRef" maxlength="80" /></label>
                <label class="field full">{{ 'Peticiones del huésped' | t }}<textarea name="req" [(ngModel)]="e.specialRequests" maxlength="1000"></textarea></label>
                <label class="field full">{{ 'Notas internas' | t }}<textarea name="notes" [(ngModel)]="e.notes" maxlength="1000"></textarea></label>
                <label class="check full"><input type="checkbox" name="rep" [(ngModel)]="e.reprice" />{{ 'Volver a calcular todas las noches con las tarifas actuales' | t }}</label>
              </div>
              <div class="row"><button class="btn primary" [disabled]="f.invalid">{{ 'Guardar cambios' | t }}</button><button type="button" class="btn" (click)="edit.set(null)">{{ 'Descartar' | t }}</button></div>
            </form>
          }

          @if (b.specialRequests) { <p class="note"><b>{{ 'Petición:' | t }}</b> {{ b.specialRequests }}</p> }
          @if (b.notes) { <p class="box">{{ b.notes }}</p> }

          <section>
            <div class="between"><h2>{{ 'Cuenta' | t }}</h2></div>
            <table class="folio">
              @if (s.status !== 'CANCELLED' && s.status !== 'NO_SHOW') {
                <tr><td><details><summary>{{ 'Alojamiento, {0}' | t: (s.nights | nights) }}</summary>@for (n of b.nightPrices; track n.night) { <div class="between small muted"><span>{{ n.night | day: 'medium' }}</span><span>{{ n.price | money }}</span></div> }</details></td><td>{{ b.roomTotal | money }}</td><td></td></tr>
              }
              @for (c of b.charges; track c.id) {
                <tr><td>{{ c.description }}@if (c.quantity > 1) { <span class="muted small"> {{ c.quantity }} × {{ c.unitPrice | money }}</span> }</td><td>{{ c.amount | money }}</td>
                  <td>@if (open()) { <button class="icon-btn" (click)="removeCharge(c.id)" [attr.aria-label]="'Quitar {0}' | t: c.description"><app-icon name="trash" [size]="16" /></button> }</td></tr>
              }
              <tr class="sum"><td>Total</td><td>{{ s.total | money }}</td><td></td></tr>
              @for (p of b.payments; track p.id) {
                <tr class="paid"><td>{{ (p.amount > 0 ? 'Cobro' : 'Devolución') | t }}, {{ p.method | label: 'method' }}<span class="muted small"> {{ p.createdAt | moment }}@if (p.reference) {, {{ p.reference }}}</span></td><td>{{ -p.amount | money }}</td><td></td></tr>
              }
              <tr class="sum"><td>{{ (s.balance < 0 ? 'A favor del huésped' : 'Pendiente') | t }}</td><td [class.due]="s.balance > 0">{{ (s.balance < 0 ? -s.balance : s.balance) | money }}</td><td></td></tr>
            </table>
            <div class="row wrap add">
              <button class="btn small" [class.primary]="s.balance > 0" (click)="startPay()">{{ (s.balance < 0 ? 'Devolver' : 'Cobrar') | t }}</button>
              @if (open()) { <button class="btn small" (click)="startCharge()">{{ 'Añadir cargo' | t }}</button> }
              @if (!invoiced() && s.total > 0) { <button class="btn small" (click)="invoicing.set({ customerName: '', customerTaxId: '', customerAddress: '' })">{{ 'Emitir factura' | t }}</button> }
              @for (i of b.invoices; track i.id) { <button class="btn small" (click)="pdf(i.id)"><app-icon name="receipt" [size]="15" />{{ i.number }}</button> }
            </div>

            @if (pay(); as p) {
              <form class="box" (ngSubmit)="savePay()" #f="ngForm">
                <div class="form">
                  <label class="field half">{{ 'Importe' | t }}<input type="number" name="amount" min="0.01" step="0.01" [(ngModel)]="p.amount" required /></label>
                  <label class="field half">{{ 'Forma de pago' | t }}<select name="method" [(ngModel)]="p.method">@for (o of methods; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
                  <label class="field full">{{ 'Referencia' | t }}<input name="ref" [(ngModel)]="p.reference" maxlength="120" [placeholder]="'Opcional, por ejemplo el número de operación' | t" /></label>
                  @if (b.paid > 0) { <label class="check full"><input type="checkbox" name="refund" [(ngModel)]="p.refund" />{{ 'Es una devolución al huésped' | t }}</label> }
                </div>
                <div class="row"><button class="btn primary" [disabled]="f.invalid">{{ (p.refund ? 'Registrar devolución' : 'Registrar cobro') | t }}</button><button type="button" class="btn" (click)="pay.set(null)">{{ 'Descartar' | t }}</button></div>
              </form>
            }
            @if (adding(); as c) {
              <form class="box" (ngSubmit)="saveCharge()" #f="ngForm">
                <div class="form">
                  <label class="field full">{{ 'Concepto' | t }}<select name="extra" [(ngModel)]="c.extraId">@for (x of extras(); track x.id) { <option [ngValue]="x.id">{{ x.name }}, {{ x.price | money }} {{ x.chargeMode | label: 'mode' }}</option> }<option [ngValue]="null">{{ 'Otro concepto' | t }}</option></select></label>
                  @if (c.extraId === null) {
                    <label class="field full">{{ 'Descripción' | t }}<input name="desc" [(ngModel)]="c.description" required maxlength="160" /></label>
                    <label class="field half">{{ 'Precio' | t }}<input type="number" name="unit" step="0.01" [(ngModel)]="c.unitPrice" required /></label>
                  }
                  <label class="field half">{{ 'Cantidad' | t }}<input type="number" name="qty" min="1" [(ngModel)]="c.quantity" [placeholder]="(c.extraId === null ? '1' : 'Según la estancia') | t" /></label>
                </div>
                <div class="row"><button class="btn primary" [disabled]="f.invalid">{{ 'Añadir cargo' | t }}</button><button type="button" class="btn" (click)="adding.set(null)">{{ 'Descartar' | t }}</button></div>
              </form>
            }
            @if (invoicing(); as v) {
              <form class="box" (ngSubmit)="saveInvoice()">
                <p class="small muted">{{ 'En blanco, se factura al huésped con los datos de su ficha.' | t }}</p>
                <div class="form">
                  <label class="field full">{{ 'Nombre o razón social' | t }}<input name="n" [(ngModel)]="v.customerName" [placeholder]="s.guestName" maxlength="200" /></label>
                  <label class="field half">{{ 'NIF' | t }}<input name="tax" [(ngModel)]="v.customerTaxId" [placeholder]="b.guest.taxId ?? b.guest.documentNumber ?? ''" maxlength="40" /></label>
                  <label class="field half">{{ 'Dirección' | t }}<input name="addr" [(ngModel)]="v.customerAddress" [placeholder]="b.guest.address ?? ''" maxlength="400" /></label>
                </div>
                <div class="row"><button class="btn primary">{{ 'Emitir factura de {0}' | t: (s.total | money) }}</button><button type="button" class="btn" (click)="invoicing.set(null)">{{ 'Descartar' | t }}</button></div>
              </form>
            }
          </section>

          <section>
            <div class="between"><h2>{{ 'Huésped' | t }}</h2><a routerLink="/app/huespedes" [queryParams]="{ ficha: b.guest.id }" (click)="desk.bookingId.set(null)">{{ 'Abrir ficha' | t }}</a></div>
            <dl>
              @if (b.guest.email) { <dt>{{ 'Correo' | t }}</dt><dd><a [href]="'mailto:' + b.guest.email">{{ b.guest.email }}</a></dd> }
              @if (b.guest.phone) { <dt>{{ 'Teléfono' | t }}</dt><dd><a [href]="'tel:' + b.guest.phone">{{ b.guest.phone }}</a></dd> }
              <dt>{{ 'Documento' | t }}</dt><dd>@if (b.guest.documentNumber) { {{ b.guest.documentType }} {{ b.guest.documentNumber }} } @else { <span class="muted">{{ 'Sin registrar' | t }}</span> }</dd>
              @if (b.guest.notes) { <dt>{{ 'Notas' | t }}</dt><dd>{{ b.guest.notes }}</dd> }
            </dl>
          </section>

          <details class="history"><summary>{{ 'Historial' | t }}</summary>
            <ul>@for (h of b.history; track $index) { <li><b>{{ h.action | label: 'history' }}</b><span class="muted small">{{ h.createdAt | moment }}, {{ h.actor }}</span>@if (h.detail) { <span class="small">{{ h.detail }}</span> }</li> }</ul>
          </details>
        </div>
      }
    </app-dialog>
  `,
  styles: `
    .stay { display: grid; grid-template-columns: 1fr 1fr auto; border: 1px solid var(--ink); }
    .stay > div { padding: 10px 14px; display: grid; gap: 4px; align-content: start; } .stay > div + div { border-left: 1px solid var(--rule); } .stay div > span:not(.tag) { color: var(--ink-2); font-size: 0.8rem; } .stay b { font: 400 0.95rem var(--mono); } .stay p { grid-column: 1 / -1; padding: 8px 14px; border-top: 1px solid var(--rule); background: var(--stone); }
    section { display: grid; gap: 10px; }
    .folio { width: 100%; border-collapse: collapse; border-top: 1px solid var(--ink); font-family: var(--body); font-size: 0.875rem; } .folio td { padding: 8px 0; border-bottom: 1px solid var(--rule); vertical-align: top; } .folio td:nth-child(2) { text-align: right; white-space: nowrap; padding-left: 12px; font-family: var(--mono); font-size: 0.82rem; } .folio td:last-child { width: 1px; } .folio .icon-btn { margin: -9px -8px -8px 4px; }
    .folio .sum td { border-bottom-color: var(--ink); } .sum td:first-child { font-weight: 650; } .folio .due { font-size: 1.05rem !important; font-weight: 400; }
    summary { cursor: pointer; } details .between { padding: 3px 0 0 16px; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 20px; margin: 0; border-top: 1px solid var(--ink); padding-top: 10px; } dt { color: var(--ink-2); } dd { margin: 0; overflow-wrap: anywhere; }
    .history summary { font: 400 1.3rem var(--display); } .history ul { list-style: none; margin: 10px 0 0; padding: 0; border-top: 1px solid var(--ink); } .history li { display: grid; padding: 8px 0; border-bottom: 1px solid var(--rule); }
  `,
})
export class BookingDrawer {
  private api = inject(Api);
  desk = inject(Desk);
  actions = inject(BookingActions);
  id = input.required<number>();
  b = signal<BookingDetail | null>(null);
  error = signal<string | null>(null);
  rooms = signal<Room[]>([]);
  extras = signal<Extra[]>([]);
  today = localToday();
  sources = options('source');
  methods = options('method');

  edit = signal<{ checkIn: Day; checkOut: Day; roomId: number; adults: number; children: number; nightlyPrice: number | null; source: Source; externalRef: string; specialRequests: string | null; notes: string | null; reprice: boolean } | null>(null);
  missing = signal<{ firstName: string; lastName: string; email: string; phone: string; adults: number; children: number; roomTotal: number | null; externalRef: string } | null>(null);
  pay = signal<{ amount: number | null; method: Method; reference: string; refund: boolean } | null>(null);
  adding = signal<{ extraId: number | null; description: string; unitPrice: number | null; quantity: number | null } | null>(null);
  invoicing = signal<{ customerName: string; customerTaxId: string; customerAddress: string } | null>(null);

  invoiced = computed(() => {
    const i = this.b()?.invoices ?? [];
    return i.filter((x) => x.kind === 'INVOICE').length > i.filter((x) => x.kind === 'CREDIT_NOTE').length;
  });
  open = computed(() => !this.invoiced() && !['CANCELLED', 'NO_SHOW'].includes(this.b()?.summary.status ?? 'CANCELLED'));
  arrivesDirty = computed(() => {
    const b = this.b();
    return !!b && b.housekeeping !== 'CLEAN' && b.summary.checkIn <= this.today && ['PENDING', 'CONFIRMED'].includes(b.summary.status);
  });

  constructor() {
    effect(() => {
      const id = this.id();
      this.desk.version();
      untracked(() => this.load(id));
    });
  }

  private async load(id: number) {
    try {
      this.b.set(await this.api.get<BookingDetail>(`/bookings/${id}`));
    } catch (e) {
      this.error.set(errorText(e));
    }
  }

  async startEdit() {
    const { summary: s, notes, specialRequests } = this.b()!;
    this.rooms.set((await this.api.get<Room[]>('/rooms')).filter((r) => r.active || r.id === s.roomId));
    this.edit.set({ checkIn: s.checkIn, checkOut: s.checkOut, roomId: s.roomId, adults: s.adults, children: s.children, nightlyPrice: null, source: s.source, externalRef: s.externalRef ?? '', specialRequests, notes, reprice: false });
  }

  async saveEdit() {
    if (await this.desk.attempt(() => this.api.put(`/bookings/${this.id()}`, this.edit()), t('Reserva modificada'))) this.edit.set(null);
  }

  /** The guest of a calendar booking is a placeholder, so the form starts empty. */
  startMissing() {
    const s = this.b()!.summary;
    this.missing.set({ firstName: '', lastName: '', email: '', phone: '', adults: s.adults, children: s.children, roomTotal: null, externalRef: s.externalRef ?? '' });
  }

  async saveMissing() {
    const m = this.missing()!;
    if (await this.desk.attempt(() => this.api.post(`/bookings/${this.id()}/complete`, { ...m, email: m.email || null }), t('Datos guardados'))) this.missing.set(null);
  }

  startPay() {
    const balance = this.b()!.summary.balance;
    this.pay.set({ amount: Math.abs(balance) || null, method: 'CARD', reference: '', refund: balance < 0 });
  }

  async savePay() {
    const p = this.pay()!;
    const body = { amount: p.refund ? -p.amount! : p.amount, method: p.method, reference: p.reference || null };
    if (await this.desk.attempt(() => this.api.post(`/bookings/${this.id()}/payments`, body), p.refund ? t('Devolución registrada') : t('Cobro registrado'))) this.pay.set(null);
  }

  async startCharge() {
    if (this.adding()) return this.adding.set(null);
    try {
      this.extras.set((await this.api.get<Extra[]>('/extras')).filter((x) => x.active));
      this.adding.set({ extraId: this.extras()[0]?.id ?? null, description: '', unitPrice: null, quantity: null });
    } catch (e) {
      this.desk.say(errorText(e), 'error');
    }
  }

  async saveCharge() {
    if (await this.desk.attempt(() => this.api.post(`/bookings/${this.id()}/charges`, this.adding()), t('Cargo añadido'))) this.adding.set(null);
  }

  removeCharge(id: number) {
    return this.desk.attempt(() => this.api.delete(`/bookings/${this.id()}/charges/${id}`), t('Cargo eliminado'));
  }

  async saveInvoice() {
    if (await this.desk.attempt(() => this.api.post(`/bookings/${this.id()}/invoice`, this.invoicing()), t('Factura emitida'))) this.invoicing.set(null);
  }

  pdf(id: number) {
    this.api.open(`/invoices/${id}/pdf`).catch((e) => this.desk.say(errorText(e), 'error'));
  }
}
