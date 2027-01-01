import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorText } from '../core/api';
import { Session } from '../core/auth';
import { DayPipe } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { live } from '../core/live';
import { Booking, Guest, Page } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { Pager } from '../ui/pager';

const blank = { id: 0, firstName: '', lastName: '', email: null, phone: null, nationality: null, documentType: null, documentNumber: null, birthDate: null, address: null, city: null, country: null, taxId: null, notes: null, vip: false, anonymized: false } satisfies Guest;
/** Empty inputs must reach the server as null or the format checks reject them. */
export const clean = <O extends object>(o: O): O => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' ? null : v])) as O;

@Component({
  selector: 'app-guests',
  imports: [FormsModule, T, DayPipe, LabelPipe, MoneyPipe, Icon, Pager, Dialog],
  template: `
    <div class="page">
      <header class="page-head"><h1>{{ 'Huéspedes' | t }}</h1><button class="btn primary" (click)="openNew()"><app-icon name="plus" />{{ 'Añadir huésped' | t }}</button></header>
      <div class="panel">
        <div class="filters"><label class="search"><app-icon name="search" /><input type="search" [ngModel]="q()" (ngModelChange)="type($event)" [placeholder]="'Nombre, correo, teléfono o documento' | t" [attr.aria-label]="'Buscar huéspedes' | t" /></label></div>
        @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
        @if (live.data(); as p) {
          <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Nombre' | t }}</th><th>{{ 'Correo' | t }}</th><th>{{ 'Teléfono' | t }}</th><th>{{ 'Documento' | t }}</th><th>{{ 'País' | t }}</th></tr></thead><tbody>
            @for (g of p.items; track g.id) {
              <tr class="open" (click)="open(g)"><td><b>{{ g.lastName }}, {{ g.firstName }}</b> @if (g.vip) { <app-icon class="star" name="star" [size]="14" /> }</td><td>{{ g.email }}</td><td>{{ g.phone }}</td><td>{{ g.documentNumber }}</td><td>{{ g.country }}</td></tr>
            }
          </tbody></table></div>
          @if (!p.items.length) { <p class="empty">{{ 'No hay huéspedes con esos datos.' | t }}</p> }
          <app-pager [total]="p.total" [pages]="p.pages" [(page)]="page" />
        }
      </div>
    </div>
    @if (editing(); as g) {
      <app-dialog [side]="true" [heading]="g.id ? g.firstName + ' ' + g.lastName : ('Añadir huésped' | t)" (closed)="editing.set(null)">
        <form (ngSubmit)="save(g)" #f="ngForm">
          <div class="dialog-body">
            @if (stays().length) {
              <section><h2>{{ 'Estancias' | t }}</h2>
                @for (b of stays(); track b.id) { <button type="button" class="stay" (click)="editing.set(null); desk.bookingId.set(b.id)"><span class="tag">{{ b.roomNumber }}</span><span class="grow">{{ b.checkIn | day: 'full' }}</span><span class="status {{ b.status }}">{{ b.status | label: 'status' }}</span><span class="num">{{ b.total | money }}</span></button> }
              </section>
            }
            <div class="form">
              <label class="field half">{{ 'Nombre' | t }}<input name="a" [(ngModel)]="g.firstName" required maxlength="80" /></label>
              <label class="field half">{{ 'Apellidos' | t }}<input name="b" [(ngModel)]="g.lastName" required maxlength="120" /></label>
              <label class="field">{{ 'Correo' | t }}<input name="c" type="email" email [(ngModel)]="g.email" maxlength="160" /></label>
              <label class="field">{{ 'Teléfono' | t }}<input name="d" type="tel" [(ngModel)]="g.phone" maxlength="40" /></label>
              <label class="field half">{{ 'Tipo de documento' | t }}<select name="e" [(ngModel)]="g.documentType"><option [ngValue]="null">{{ 'Sin registrar' | t }}</option><option value="DNI">DNI</option><option value="NIE">NIE</option><option value="PASSPORT">{{ 'Pasaporte' | t }}</option><option value="OTHER">{{ 'Otro' | t }}</option></select></label>
              <label class="field half">{{ 'Número' | t }}<input name="f" [(ngModel)]="g.documentNumber" maxlength="40" /></label>
              <label class="field half">{{ 'Nacionalidad' | t }}<input name="g" [(ngModel)]="g.nationality" pattern="[A-Z]{2}" maxlength="2" placeholder="ES" /></label>
              <label class="field half">{{ 'Fecha de nacimiento' | t }}<input name="h" type="date" [(ngModel)]="g.birthDate" /></label>
              <label class="field full">{{ 'Dirección' | t }}<input name="i" [(ngModel)]="g.address" maxlength="200" /></label>
              <label class="field half">{{ 'Ciudad' | t }}<input name="j" [(ngModel)]="g.city" maxlength="100" /></label>
              <label class="field half">{{ 'País' | t }}<input name="k" [(ngModel)]="g.country" pattern="[A-Z]{2}" maxlength="2" placeholder="ES" /></label>
              <label class="field">{{ 'NIF para facturas' | t }}<input name="l" [(ngModel)]="g.taxId" maxlength="40" /></label>
              <label class="check full"><input name="m" type="checkbox" [(ngModel)]="g.vip" />{{ 'Cliente VIP' | t }}</label>
              <label class="field full">{{ 'Notas' | t }}<textarea name="n" [(ngModel)]="g.notes" maxlength="1000" [placeholder]="'Alergias, preferencias de habitación…' | t"></textarea></label>
            </div>
            @if (g.id) {
              <div class="privacy"><h3>{{ 'Protección de datos' | t }}</h3><div class="row wrap"><button type="button" class="link" (click)="exportData(g)">{{ 'Descargar sus datos' | t }}</button>@if (session.isManager()) { <button type="button" class="link danger" (click)="erase(g)">{{ 'Borrar sus datos personales' | t }}</button> }</div></div>
            }
          </div>
          <div class="dialog-foot">@if (g.id) { <button type="button" class="btn" (click)="book(g)">{{ 'Nueva reserva' | t }}</button> }<button class="btn primary" [disabled]="f.invalid">{{ 'Guardar huésped' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `.star { color: #c98d0c; vertical-align: -2px; margin-left: 5px; } section { display: grid; gap: 8px; } .stay { display: flex; align-items: center; gap: 12px; border: 1px solid var(--line); border-radius: 12px; background: none; color: inherit; font: inherit; padding: 9px 12px; text-align: left; } .stay:hover { background: var(--sunken); } .privacy { border-top: 1px solid var(--line); padding-top: 16px; display: grid; gap: 8px; } .privacy .row { gap: 20px; } form { display: flex; flex-direction: column; flex: 1; }`,
})
export class GuestsPage {
  private api = inject(Api);
  desk = inject(Desk);
  session = inject(Session);
  /** Guest to open on arrival, from a link. */
  ficha = input<string>();
  q = signal('');
  page = signal(0);
  editing = signal<Guest | null>(null);
  stays = signal<Booking[]>([]);
  live = live(() => this.api.get<Page<Guest>>('/guests', { q: this.q(), page: this.page() }));

  constructor() {
    effect(() => {
      const id = this.ficha();
      if (id) untracked(() => this.openById(+id));
    });
  }

  private timer?: ReturnType<typeof setTimeout>;
  type(v: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.q.set(v), this.page.set(0)), 250);
  }
  openNew() {
    this.stays.set([]);
    this.editing.set({ ...blank });
  }
  open(g: Guest) {
    this.stays.set([]);
    this.editing.set({ ...g });
    return this.openById(g.id, true);
  }
  private async openById(id: number, staysOnly = false) {
    try {
      const full = await this.api.get<{ guest: Guest; bookings: Booking[] }>(`/guests/${id}`);
      if (!staysOnly) this.editing.set(full.guest);
      if (this.editing()?.id === id) this.stays.set(full.bookings);
    } catch (e) {
      this.desk.say(errorText(e), 'error');
    }
  }
  async save(g: Guest) {
    if (await this.desk.attempt(() => this.api.save('/guests', g.id, clean(g)), t('Huésped guardado'))) this.editing.set(null);
  }
  book(g: Guest) {
    this.editing.set(null);
    this.desk.seed.set({ guestId: g.id, guestName: `${g.firstName} ${g.lastName}` });
  }
  exportData(g: Guest) {
    this.api.open(`/guests/${g.id}`, `guest-${g.id}.json`).catch((e) => this.desk.say(errorText(e), 'error'));
  }
  async erase(g: Guest) {
    const a = await this.desk.ask({ title: t('Borrar los datos personales'), text: t('Se eliminarán el nombre, el contacto y el documento de {0}. Las estancias y las facturas se conservan. No se puede deshacer.', `${g.firstName} ${g.lastName}`), action: t('Borrar los datos'), danger: true });
    if (a && (await this.desk.attempt(() => this.api.post(`/guests/${g.id}/anonymize`), t('Datos personales borrados')))) this.editing.set(null);
  }
}
