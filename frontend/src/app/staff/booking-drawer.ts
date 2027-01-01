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
          <div class="row wrap"><span class="status {{ s.status }}">{{ s.status | label: 'status' }}</span><span class="muted">{{ s.code }}</span><span class="muted">{{ s.source | label: 'source' }}</span>@if (s.vip) { <span class="vip"><app-icon name="star" [size]="15" />VIP</span> }</div>

          <div class="ticket">
            <div><span>{{ 'Llegada' | t }}</span><b>{{ s.checkIn | day: 'medium' }}</b></div>
            <div><span>{{ 'Salida' | t }}</span><b>{{ s.checkOut | day: 'medium' }}</b></div>
            <div class="stub"><span class="tag">{{ s.roomNumber }}</span><b>{{ s.nights | nights }}</b></div>
            <p>{{ s.roomTypeName }}. {{ 'Adultos: {0}' | t: s.adults }}@if (s.children) {, {{ 'niños: {0}' | t: s.children }}}</p>
          </div>

          <div class="row wrap">
            @if (s.status === 'PENDING') { <button class="btn primary" (click)="actions.confirm(s)">{{ 'Confirmar reserva' | t }}</button> }
            @if (s.status === 'CONFIRMED' || s.status === 'PENDING') {
              @if (s.checkIn <= today && s.checkOut > today) { <button class="btn lamp" (click)="actions.checkIn(s)"><app-icon name="key" />{{ 'Check-in' | t }}</button> }
              <button class="btn" (click)="startEdit()"><app-icon name="edit" [size]="16" />{{ 'Modificar' | t }}</button>
              @if (s.checkIn <= today) { <button class="btn" (click)="actions.cancel(s, true)">{{ 'No se ha presentado' | t }}</button> }
              <button class="link danger" (click)="actions.cancel(s)">{{ 'Cancelar reserva' | t }}</button>
            }
            @if (s.status === 'CHECKED_IN') {
              <button class="btn lamp" (click)="actions.checkOut(s)"><app-icon name="logout" />{{ 'Check-out' | t }}</button>
              <button class="btn" (click)="startEdit()"><app-icon name="edit" [size]="16" />{{ 'Modificar' | t }}</button>
            }
          </div>
          @if (arrivesDirty()) { <p class="note">{{ 'La habitación {0} aún no está limpia.' | t: s.roomNumber }}</p> }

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
                <label class="field full">{{ 'Peticiones del huésped' | t }}<textarea name="req" [(ngModel)]="e.specialRequests" maxlength="1000"></textarea></label>
                <label class="field full">{{ 'Notas internas' | t }}<textarea name="notes" [(ngModel)]="e.notes" maxlength="1000"></textarea></label>
                <label class="check full"><input type="checkbox" name="rep" [(ngModel)]="e.reprice" />{{ 'Volver a calcular todas las noches con las tarifas actuales' | t }}</label>
              </div>
              <div class="row"><button class="btn primary" [disabled]="f.invalid">{{ 'Guardar cambios' | t }}</button><button type="button" class="btn" (click)="edit.set(null)">{{ 'Descartar' | t }}</button></div>
            </form>
          }

          @if (b.specialRequests) { <p class="note"><b>{{ 'Pide:' | t }}</b> {{ b.specialRequests }}</p> }
          @if (b.notes) { <p class="box">{{ b.notes }}</p> }

          <section>
            <div class="between"><h2>{{ 'Cuenta' | t }}</h2></div>
            <table class="folio num">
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
                <p class="small muted">{{ 'Déjalo en blanco para facturar al huésped con los datos de su ficha.' | t }}</p>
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
    .vip { display: inline-flex; gap: 4px; align-items: center; font-weight: 650; font-size: 0.875rem; } .vip app-icon { color: #c98d0c; }
    .ticket { display: grid; grid-template-columns: 1fr 1fr auto; background: var(--sunken); border: 1px solid var(--line); border-radius: 16px; position: relative; }
    .ticket > div { padding: 16px 18px 12px; display: grid; gap: 2px; align-content: start; } .ticket span:not(.tag) { color: var(--ink-2); font-size: 0.875rem; } .ticket b { font-size: 1.05rem; font-weight: 650; }
    .stub { border-left: 2px dashed var(--line); justify-items: center; row-gap: 6px !important; } .ticket p { grid-column: 1 / -1; padding: 10px 18px 14px; border-top: 1px solid var(--line); color: var(--ink-2); }
    .box { background: var(--sunken); border: 1px solid var(--line); border-radius: 14px; padding: 16px; display: grid; gap: 14px; margin-top: 2px; }
    section { display: grid; gap: 10px; }
    .folio { width: 100%; border-collapse: collapse; } .folio td { padding: 9px 0; border-bottom: 1px solid var(--line); vertical-align: top; } .folio td:nth-child(2) { text-align: right; white-space: nowrap; padding-left: 12px; } .folio td:last-child { width: 1px; } .folio .icon-btn { margin: -8px -8px -8px 4px; }
    .sum td { font-weight: 650; } .paid td { color: var(--good); } .due { color: var(--danger); font-size: 1.15rem; }
    summary { cursor: pointer; } details .between { padding: 3px 0 0 16px; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 20px; margin: 0; } dt { color: var(--ink-2); } dd { margin: 0; overflow-wrap: anywhere; }
    .history summary { font: 400 1.4rem var(--display); } .history ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 12px; } .history li { display: grid; padding-left: 14px; border-left: 2px solid var(--line); }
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

  edit = signal<{ checkIn: Day; checkOut: Day; roomId: number; adults: number; children: number; nightlyPrice: number | null; source: Source; specialRequests: string | null; notes: string | null; reprice: boolean } | null>(null);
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
    this.edit.set({ checkIn: s.checkIn, checkOut: s.checkOut, roomId: s.roomId, adults: s.adults, children: s.children, nightlyPrice: null, source: s.source, specialRequests, notes, reprice: false });
  }

  async saveEdit() {
    if (await this.desk.attempt(() => this.api.put(`/bookings/${this.id()}`, this.edit()), t('Reserva modificada'))) this.edit.set(null);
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
