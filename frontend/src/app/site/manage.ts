import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorCode, errorText } from '../core/api';
import { T, t } from '../core/i18n';
import { Site, SiteBooking } from '../core/models';
import { Dialog } from '../ui/dialog';
import { BookingTicket } from './booking-ticket';
import { SiteHeader } from './site-header';

@Component({
  selector: 'app-manage',
  imports: [FormsModule, T, SiteHeader, BookingTicket, Dialog],
  template: `
    @if (site(); as s) {
      <div class="top"><app-site-header [site]="s" /></div>
      <main>
        @if (b(); as b) {
          <h1>{{ (b.status === 'CANCELLED' ? 'Reserva cancelada' : 'Tu reserva') | t }}</h1>
          <div class="panel pad"><app-booking-ticket [b]="b" [site]="s" /></div>
          <div class="row wrap">@if (b.cancellable) { <button class="btn" (click)="asking.set(true)">{{ 'Cancelar reserva' | t }}</button> } @else if (b.status !== 'CANCELLED') { <p class="muted">{{ 'Para cualquier cambio, llama al {0}.' | t: (s.phone ?? s.email ?? s.name) }}</p> }<button class="link" (click)="b$.set(null)">{{ 'Consultar otra reserva' | t }}</button></div>
        } @else {
          <h1>{{ 'Consulta tu reserva' | t }}</h1>
          <form class="panel pad stack" (ngSubmit)="find()" #f="ngForm">
            <label class="field">{{ 'Código de reserva' | t }}<input name="c" [(ngModel)]="code" required maxlength="12" autocomplete="off" autocapitalize="characters" /></label>
            <label class="field">{{ 'Correo con el que reservaste' | t }}<input name="e" type="email" [(ngModel)]="email" required maxlength="160" autocomplete="email" /></label>
            <button class="btn primary" [disabled]="f.invalid">{{ 'Ver mi reserva' | t }}</button>
          </form>
        }
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
      </main>
    } @else if (error()) { <main><p class="alert">{{ error() }}</p></main> }
    @if (asking()) {
      <app-dialog [heading]="'¿Cancelar la reserva?' | t" (closed)="asking.set(false)"><div class="dialog-body"><p>{{ 'La cancelación es gratuita y no se puede deshacer.' | t }}</p></div><div class="dialog-foot"><button class="btn" (click)="asking.set(false)">{{ 'Conservar la reserva' | t }}</button><button class="btn danger" (click)="cancel()">{{ 'Cancelar reserva' | t }}</button></div></app-dialog>
    }
  `,
  styles: `.top { background: var(--night); } main { width: min(560px, 100%); margin: auto; padding: 48px 16px; display: grid; gap: 22px; } h1 { font-size: 2.5rem; } .row { gap: 20px; }`,
})
export class Manage implements OnInit {
  private api = inject(Api);
  slug = input.required<string>();
  site = signal<Site | null>(null);
  b$ = signal<SiteBooking | null>(null);
  b = this.b$;
  error = signal<string | null>(null);
  asking = signal(false);
  code = '';
  email = '';

  async ngOnInit() {
    await this.run(async () => this.site.set(await this.api.get<Site>(`~/public/properties/${this.slug()}`)));
  }
  find() {
    return this.run(async () => this.b$.set(await this.send('lookup')));
  }
  cancel() {
    this.asking.set(false);
    return this.run(async () => this.b$.set(await this.send('cancel')));
  }
  private send(action: string) {
    return this.api.post<SiteBooking>(`~/public/properties/${this.slug()}/bookings/${action}`, { code: this.code.trim(), email: this.email.trim() });
  }
  private async run(action: () => Promise<void>) {
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      this.error.set(errorCode(e) === 'not_found' && this.site() ? t('No hay ninguna reserva con ese código y ese correo. Revisa los dos.') : errorText(e));
    }
  }
}
