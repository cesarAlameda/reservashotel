import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Session } from '../core/auth';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { Property } from '../core/models';
import { PhotoField } from '../ui/photo-field';
import { clean } from './guests';

const fresh = (): Property => ({
  id: 0, slug: '', name: '', tagline: '', description: '', address: '', city: '', country: 'ES', phone: '', email: '', currency: 'EUR',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, checkInTime: '15:00', checkOutTime: '12:00', taxName: 'IVA', taxRate: 10, legalName: '', taxId: '',
  invoicePrefix: 'F', freeCancelHours: 48, onlineBooking: false, autoConfirmOnline: true, coverUrl: null,
});

@Component({
  selector: 'app-settings',
  imports: [FormsModule, T, PhotoField],
  template: `
    @if (p(); as p) {
      <form class="page" (ngSubmit)="save()" #f="ngForm">
        <header class="page-head"><h1>{{ (p.id ? 'Ajustes del hotel' : 'Nuevo hotel') | t }}</h1>
          <div class="row wrap">@if (p.id) { @if (live()) { <a class="btn" [href]="'/h/' + p.slug" target="_blank" rel="noopener">{{ 'Ver la web' | t }}</a> }@if (session.isAdmin()) { <button type="button" class="btn" (click)="p$.set(blank())">{{ 'Añadir otro hotel' | t }}</button> } }<button class="btn primary" [disabled]="f.invalid">{{ (p.id ? 'Guardar cambios' : 'Crear hotel') | t }}</button></div></header>
        <section class="panel pad"><h2>{{ 'El hotel' | t }}</h2><div class="form">
          <label class="field">{{ 'Nombre' | t }}<input name="name" [(ngModel)]="p.name" (ngModelChange)="!p.id && (p.slug = slug($event))" required maxlength="120" /></label>
          <label class="field">{{ 'Dirección' | t }}<input name="addr" [(ngModel)]="p.address" maxlength="200" /></label>
          <label class="field half">{{ 'Ciudad' | t }}<input name="city" [(ngModel)]="p.city" maxlength="100" /></label>
          <label class="field third half">{{ 'País' | t }}<input name="country" [(ngModel)]="p.country" required pattern="[A-Z]{2}" maxlength="2" /></label>
          <label class="field third half">{{ 'Teléfono' | t }}<input name="phone" [(ngModel)]="p.phone" maxlength="40" /></label>
          <label class="field third">{{ 'Correo' | t }}<input name="email" type="email" email [(ngModel)]="p.email" maxlength="160" /></label>
        </div></section>
        <section class="panel pad"><h2>{{ 'Horarios y moneda' | t }}</h2><div class="form">
          <label class="field third half">{{ 'Entrada desde' | t }}<input type="time" name="ci" [(ngModel)]="p.checkInTime" required /></label>
          <label class="field third half">{{ 'Salida hasta' | t }}<input type="time" name="co" [(ngModel)]="p.checkOutTime" required /></label>
          <label class="field half">{{ 'Zona horaria' | t }}<input name="tz" [(ngModel)]="p.timezone" required /></label>
          <label class="field half">{{ 'Moneda' | t }}<input name="cur" [(ngModel)]="p.currency" required pattern="[A-Z]{3}" maxlength="3" /></label>
        </div></section>
        <section class="panel pad"><h2>{{ 'Facturación' | t }}</h2><p class="muted">{{ 'Todos los precios incluyen el impuesto. En la factura se desglosa.' | t }}</p><div class="form">
          <label class="field">{{ 'Razón social' | t }}<input name="ln" [(ngModel)]="p.legalName" maxlength="160" /></label>
          <label class="field">{{ 'NIF' | t }}<input name="ti" [(ngModel)]="p.taxId" maxlength="40" /></label>
          <label class="field third half">{{ 'Impuesto' | t }}<input name="tn" [(ngModel)]="p.taxName" required maxlength="30" /></label>
          <label class="field third half">{{ 'Porcentaje' | t }}<input type="number" name="tr" min="0" max="99.99" step="0.01" [(ngModel)]="p.taxRate" required /></label>
          <label class="field third">{{ 'Serie de las facturas' | t }}<input name="ip" [(ngModel)]="p.invoicePrefix" required pattern="[A-Za-z0-9\\-]{1,10}" maxlength="10" /></label>
        </div></section>
        <section class="panel pad"><h2>{{ 'Web de reservas, opcional' | t }}</h2><p class="muted">{{ 'Una página pública donde el huésped reserva directamente con el hotel. Apagada, nadie de fuera lo ve.' | t }}</p><div class="form">
          <label class="check full"><input type="checkbox" name="ob" [(ngModel)]="p.onlineBooking" />{{ 'Publicar la web y aceptar reservas' | t }}</label>
          @if (p.onlineBooking) {
            <label class="check full"><input type="checkbox" name="ac" [(ngModel)]="p.autoConfirmOnline" />{{ 'Confirmarlas automáticamente' | t }}</label>
            <label class="field">{{ 'Dirección web' | t }}<input name="slug" [(ngModel)]="p.slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="80" /><small>{{ origin }}/h/{{ p.slug }}</small></label>
            <label class="field">{{ 'Cancelación gratis, horas antes de la entrada' | t }}<input type="number" name="fc" min="0" max="8760" [(ngModel)]="p.freeCancelHours" required /></label>
            <label class="field full">{{ 'Frase de presentación' | t }}<input name="tag" [(ngModel)]="p.tagline" maxlength="200" /></label>
            <label class="field full">{{ 'Descripción' | t }}<textarea name="desc" [(ngModel)]="p.description" maxlength="4000"></textarea></label>
            @if (p.id) { <div class="field">{{ 'Foto de portada' | t }}<app-photo-field [(url)]="p.coverUrl" /></div> }
          }
        </div></section>
      </form>
    }
  `,
  styles: `
    section { display: grid; grid-template: auto 1fr / 220px minmax(0, 720px); gap: 8px 32px; } section .form { grid-column: 2; grid-row: 1 / span 2; } section p { font-size: 0.82rem; }
    @media (max-width: 1000px) { section { grid-template: none / minmax(0, 1fr); } section .form { grid-column: 1; grid-row: auto; margin-top: 8px; } }
  `,
})
export class SettingsPage {
  private api = inject(Api);
  private desk = inject(Desk);
  session = inject(Session);
  p$ = signal<Property | null>(null);
  p = this.p$;
  blank = fresh;
  /** As saved, not as being edited. */
  live = computed(() => !!this.session.property()?.onlineBooking);
  origin = location.origin;

  constructor() {
    effect(() => {
      const id = this.session.propertyId();
      untracked(() => {
        const current = this.session.properties().find((x) => x.id === id);
        this.p$.set(current ? { ...current } : fresh());
      });
    });
  }

  slug = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  async save() {
    const p = this.p$()!;
    let saved!: Property;
    const ok = await this.desk.attempt(async () => {
      saved = p.id ? await this.api.put<Property>('', clean(p)) : await this.api.post<Property>('~/properties', clean(p));
      await this.session.loadProperties();
    }, p.id ? t('Cambios guardados') : t('Hotel creado. Ahora añade las habitaciones'));
    if (ok) {
      this.session.select(saved.id);
      this.p$.set({ ...saved });
    }
  }
}
