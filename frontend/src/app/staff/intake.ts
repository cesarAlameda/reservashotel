import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, calendarText, errorText, problemText } from '../core/api';
import { copyText } from '../core/clipboard';
import { MomentPipe } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe, options } from '../core/labels';
import { live } from '../core/live';
import { ApiKey, ImportReport, Room, RoomType, Source } from '../core/models';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';

const TEMPLATE =
  '\uFEFFReferencia;Huésped;Correo;Teléfono;Llegada;Salida;Adultos;Niños;Tipo de habitación;Precio;Pagado;Observaciones\r\n' +
  'R-1001;Ana García López;ana@example.com;+34 600 000 000;14/07/2027;17/07/2027;2;0;Doble;270,00;50,00;Llegan tarde\r\n';

@Component({
  selector: 'app-intake',
  imports: [FormsModule, RouterLink, T, LabelPipe, MomentPipe, Dialog, Icon],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Entrada de reservas' | t }}</h1><p>{{ 'Las reservas hechas en otros sitios llegan aquí por tres vías. Las de teléfono o mostrador se apuntan con Nueva reserva.' | t }}</p></div></header>

      <section class="panel pad file">
        <div><h2>{{ 'Archivo CSV o Excel' | t }}</h2><p class="muted">{{ 'La lista que exporta Booking.com, el programa anterior o una hoja de cálculo. Repetir un archivo no duplica reservas.' | t }}</p></div>
        <div class="row wrap end">
          <label class="field">{{ 'Canal de las reservas' | t }}<select name="src" [ngModel]="source()" (ngModelChange)="setSource($event)" [disabled]="busy()">@for (o of sources; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
          <label class="btn primary">{{ (busy() ? 'Revisando…' : report() ? 'Otro archivo' : 'Elegir archivo') | t }}<input class="sr" type="file" accept=".csv,.txt,.xls,.xlsx" [disabled]="busy()" (change)="pick($event)" /></label>
          <button type="button" class="link" (click)="template()">{{ 'Descargar plantilla' | t }}</button>
        </div>
        @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        @if (report(); as r) {
          <div class="result" aria-live="polite">
            <div class="between wrap">
              <div><h3>{{ (r.preview ? 'Así quedaría {0}' : 'Resultado de {0}') | t: file!.name }}</h3><p class="muted">{{ summary() }}</p></div>
              @if (r.preview && ready()) { <button class="btn verify" [disabled]="busy()" (click)="load(false)">{{ 'Importar {0}' | t: ready() }}</button> }
            </div>
            @if (r.unknownTypes.length || paired()) {
              <div class="pairs"><p>{{ 'Estos tipos de habitación no se llaman igual en el hotel. Indique a cuál corresponden.' | t }}</p>
                @for (name of names(); track name) {
                  <label class="field">{{ name || '—' }}<select [ngModel]="pairs()[name] ?? null" (ngModelChange)="pair(name, $event)" [disabled]="busy()"><option [ngValue]="null">{{ 'Seleccionar tipo' | t }}</option>@for (x of types.data(); track x.id) { <option [ngValue]="x.id">{{ x.name }}</option> }</select></label>
                }
              </div>
            }
            <div class="table-wrap scroll"><table class="list">
              <thead><tr><th>{{ 'Fila' | t }}</th><th>{{ 'Huésped' | t }}</th><th>{{ 'Fechas' | t }}</th><th>{{ 'Habitación' | t }}</th><th>{{ 'Estado' | t }}</th></tr></thead>
              <tbody>@for (l of r.lines; track l.row) {
                <tr><td class="num muted">{{ l.row }}</td><td>{{ l.guest }}<div class="code muted">{{ l.reference }}</div></td><td class="num">{{ l.checkIn }}<div class="muted">{{ l.checkOut }}</div></td><td>{{ l.roomType }}</td>
                  <td [class.bad]="l.problem"><b>{{ l.outcome | label: 'outcome' }}</b>@if (l.problem) { <div class="small why">{{ problemText(l.problem) }}</div> }@if (l.code) { <div class="code muted">{{ l.code }}</div> }</td></tr>
              }</tbody></table></div>
          </div>
        }
      </section>

      <div class="two">
        <section class="panel pad">
          <h2>{{ 'Otros programas' | t }}</h2><p class="muted">{{ 'La web del hotel, una agencia o un gestor de canales pueden enviar cada reserva al momento con una clave.' | t }}</p>
          <ul>
            @for (k of keys.data(); track k.id) {
              <li><div class="grow"><b>{{ k.name }}</b><div class="small muted">{{ k.source | label: 'source' }}, {{ k.hint }}…</div><div class="small muted">@if (k.lastUsedAt) { {{ 'Usada por última vez: {0}' | t: (k.lastUsedAt | moment) }} } @else { {{ 'Sin usar' | t }} }</div></div>
                <button class="icon-btn" (click)="drop(k)" [attr.aria-label]="'Borrar la clave {0}' | t: k.name"><app-icon name="trash" [size]="16" /></button></li>
            } @empty { @if (keys.data()) { <li class="muted">{{ 'Aún no hay ninguna clave.' | t }}</li> } }
          </ul>
          <div class="row wrap"><button class="btn" (click)="fresh.set({ name: '', source: 'WEBSITE' })"><app-icon name="plus" [size]="16" />{{ 'Crear clave' | t }}</button><a href="/swagger-ui.html" target="_blank" rel="noopener">{{ 'Ver cómo se usa' | t }}</a></div>
        </section>
        <section class="panel pad">
          <h2>{{ 'Calendarios' | t }}</h2><p class="muted">{{ 'Booking.com, Airbnb y otros dan un enlace iCal por habitación. Trae las fechas; el nombre y el precio se completan a mano.' | t }}</p>
          <ul>
            @for (r of connected(); track r.id) {
              <li><a class="tag" routerLink="/app/habitaciones" [queryParams]="{ ficha: r.id }">{{ r.number }}</a><div class="grow"><div class="ellipsis small">{{ host(r) }}</div>
                @if (r.icalError) { <div class="small bad">{{ calendarText(r.icalError) }}</div> } @else if (r.icalSyncedAt) { <div class="small muted">{{ 'Última lectura: {0}' | t: (r.icalSyncedAt | moment) }}</div> } @else { <div class="small muted">{{ 'Aún no se ha leído' | t }}</div> }</div></li>
            } @empty { @if (rooms.data()) { <li class="muted">{{ 'Ninguna habitación lee un calendario todavía.' | t }}</li> } }
          </ul>
          <div><a class="btn" routerLink="/app/habitaciones"><app-icon name="sync" [size]="16" />{{ 'Conectar una habitación' | t }}</a></div>
        </section>
      </div>
    </div>

    @if (fresh(); as k) {
      <app-dialog [heading]="'Nueva clave' | t" (closed)="fresh.set(null)">
        <form (ngSubmit)="create(k)" #f="ngForm">
          <div class="dialog-body"><div class="form">
            <label class="field full">{{ 'Para qué programa es' | t }}<input name="n" [(ngModel)]="k.name" required maxlength="80" /></label>
            <label class="field full">{{ 'Sus reservas se registran como' | t }}<select name="s" [(ngModel)]="k.source">@for (o of sources; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
          </div></div>
          <div class="dialog-foot"><button class="btn primary" [disabled]="f.invalid">{{ 'Crear clave' | t }}</button></div>
        </form>
      </app-dialog>
    }
    @if (secret(); as s) {
      <app-dialog [heading]="'Copie la clave ahora: no se volverá a mostrar.' | t" (closed)="secret.set(null)">
        <div class="dialog-body"><div class="row"><input readonly [value]="s" (focus)="$any($event.target).select()" [attr.aria-label]="'Nueva clave' | t" /><button type="button" class="btn" (click)="copy(s)" [attr.aria-label]="'Copiar' | t"><app-icon name="copy" /></button></div>
          <pre>POST {{ origin }}/api/v1/intake/bookings
X-Api-Key: {{ s.slice(0, 8) }}…</pre></div>
        <div class="dialog-foot"><button class="btn primary" (click)="secret.set(null)">{{ 'Clave copiada' | t }}</button></div>
      </app-dialog>
    }
  `,
  styles: `
    section { display: grid; gap: 16px; align-content: start; } section p { max-width: 72ch; }
    .end { align-items: flex-end; gap: 12px 16px; } .end .field { width: 220px; } .end .link { padding-bottom: 10px; }
    .result { display: grid; gap: 16px; } .scroll { max-height: 440px; overflow: auto; } .scroll th { position: sticky; top: 0; }
    .pairs { background: var(--stone); border: 1px solid var(--rule); padding: 16px; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px 16px; } .pairs p { grid-column: 1 / -1; }
    .bad { color: var(--terra); } .why { white-space: normal; max-width: 42ch; }
    .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(380px, 100%), 1fr)); gap: 32px; }
    ul { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--rule); } li { display: flex; gap: 14px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--rule); }
    pre { margin: 12px 0 0; padding: 12px; background: var(--stone); border: 1px solid var(--rule); font: 0.8rem/1.5 var(--mono); overflow-x: auto; }
  `,
})
export class IntakePage {
  private api = inject(Api);
  private desk = inject(Desk);
  sources = options('source');
  types = live(() => this.api.get<RoomType[]>('/room-types'));
  rooms = live(() => this.api.get<Room[]>('/rooms'));
  keys = live(() => this.api.get<ApiKey[]>('/api-keys'));
  connected = computed(() => this.rooms.data()?.filter((r) => r.icalImportUrl) ?? []);
  calendarText = calendarText;
  problemText = problemText;
  origin = location.origin;

  file: File | null = null;
  source = signal<Source>('BOOKING_COM');
  report = signal<ImportReport | null>(null);
  error = signal<string | null>(null);
  busy = signal(false);
  pairs = signal<Record<string, number>>({});
  paired = computed(() => Object.keys(this.pairs()).length > 0);
  names = computed(() => [...new Set([...Object.keys(this.pairs()), ...(this.report()?.unknownTypes ?? [])])]);
  ready = computed(() => {
    const r = this.report();
    return r ? r.created + r.updated + r.cancelled : 0;
  });
  summary = computed(() => {
    const r = this.report();
    if (!r) return '';
    const parts: [number, string][] = [
      [r.created, t('nuevas: {0}', r.created)], [r.updated, t('cambian: {0}', r.updated)], [r.cancelled, t('canceladas: {0}', r.cancelled)],
      [r.unchanged, t('sin cambios: {0}', r.unchanged)], [r.rejected, t('no entran: {0}', r.rejected)],
    ];
    return parts.filter(([n]) => n).map(([, text]) => text).join(', ');
  });

  fresh = signal<{ name: string; source: Source } | null>(null);
  secret = signal<string | null>(null);

  pick(e: Event) {
    const field = e.target as HTMLInputElement;
    this.file = field.files?.[0] ?? null;
    field.value = '';
    this.pairs.set({});
    if (this.file) this.load(true);
  }

  setSource(s: Source) {
    this.source.set(s);
    if (this.file && this.report()?.preview) this.load(true);
  }

  pair(name: string, id: number | null) {
    this.pairs.update(({ [name]: _, ...rest }) => (id === null ? rest : { ...rest, [name]: id }));
    this.load(true);
  }

  async load(preview: boolean) {
    this.busy.set(true);
    this.error.set(null);
    try {
      this.report.set(await this.api.send<ImportReport>('/imports', this.file!, { source: this.source(), preview: String(preview), pairs: JSON.stringify(this.pairs()) }));
      if (!preview) {
        this.pairs.set({});
        this.desk.touch();
        this.desk.say(t('Importación terminada'));
      }
    } catch (e) {
      this.report.set(null);
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }

  template() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
    a.download = 'reservas.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  host(r: Room) {
    try {
      return new URL(r.icalImportUrl!).host;
    } catch {
      return r.icalImportUrl;
    }
  }

  async create(k: { name: string; source: Source }) {
    await this.desk.attempt(async () => {
      this.secret.set((await this.api.post<ApiKey>('/api-keys', k)).secret);
      this.fresh.set(null);
    });
  }

  async drop(k: ApiKey) {
    const a = await this.desk.ask({ title: t('Borrar la clave {0}', k.name), text: t('El programa que la usa dejará de enviar reservas.'), action: t('Borrar'), danger: true });
    if (a) await this.desk.attempt(() => this.api.delete(`/api-keys/${k.id}`), t('Clave borrada'));
  }

  async copy(s: string) {
    await copyText(s);
    this.desk.say(t('Copiado'));
  }
}
