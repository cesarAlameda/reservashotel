import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, calendarText } from '../core/api';
import { copyText } from '../core/clipboard';
import { MomentPipe, PeoplePipe } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { live } from '../core/live';
import { Room, RoomType } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { PhotoField } from '../ui/photo-field';
import { clean } from './guests';

@Component({
  selector: 'app-rooms',
  imports: [FormsModule, T, MoneyPipe, MomentPipe, PeoplePipe, Icon, Dialog, PhotoField],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Habitaciones' | t }}</h1><p>{{ 'Primero los tipos, que fijan el precio y la capacidad. Después, cada habitación con su número.' | t }}</p></div>
        <div class="row wrap"><button class="btn" (click)="newType()">{{ 'Añadir tipo' | t }}</button><button class="btn primary" [disabled]="!types.data()?.length" (click)="newRoom()">{{ 'Añadir habitación' | t }}</button></div></header>
      @if (types.error()) { <p class="alert">{{ types.error() }}</p> }
      <div class="types">
        @for (x of types.data(); track x.id) {
          <section [class.off]="!x.active">
            @if (x.photoUrl) { <img [src]="x.photoUrl" alt="" /> }
            <div class="info">
              <div class="between"><h2>{{ x.name }}</h2><button class="icon-btn" (click)="type.set({ ...x })" [attr.aria-label]="'Editar {0}' | t: x.name"><app-icon name="edit" /></button></div>
              <p class="muted"><span class="num">{{ x.basePrice | money }}</span> {{ 'por noche' | t }}, {{ 'para {0}' | t: (x.capacity | people) }}@if (!x.active) { <b> {{ 'Desactivado' | t }}</b> }</p>
              <div class="keys">
                @for (r of byType().get(x.id); track r.id) { <button class="tag" [class.out]="!r.active" (click)="room.set({ ...r })" [attr.aria-label]="'Editar la habitación {0}' | t: r.number">{{ r.number }}@if (r.icalImportUrl) { <app-icon name="sync" [size]="13" [class.bad]="r.icalError" /> }</button> }
                <button class="add" (click)="newRoom(x.id)" [attr.aria-label]="'Añadir habitación' | t"><app-icon name="plus" [size]="15" /></button>
              </div>
            </div>
          </section>
        } @empty { @if (types.data()) { <div class="panel empty"><h2>{{ 'Añada primero un tipo de habitación' | t }}</h2><p>{{ 'Por ejemplo, Doble, a 90 € la noche y para 2 personas.' | t }}</p><button class="btn primary" (click)="newType()">{{ 'Añadir tipo' | t }}</button></div> } }
      </div>
    </div>
    @if (type(); as x) {
      <app-dialog [wide]="true" [heading]="(x.id ? 'Editar tipo de habitación' : 'Añadir tipo') | t" (closed)="type.set(null)">
        <form (ngSubmit)="saveType(x)" #f="ngForm">
          <div class="dialog-body"><div class="form">
            <label class="field">{{ 'Nombre' | t }}<input name="n" [(ngModel)]="x.name" required maxlength="80" /></label>
            <label class="field half">{{ 'Precio base por noche' | t }}<input type="number" name="p" min="0" step="0.01" [(ngModel)]="x.basePrice" required /></label>
            <label class="field third">{{ 'Personas' | t }}<input type="number" name="c" min="1" max="50" [(ngModel)]="x.capacity" required /></label>
            <label class="field third">{{ 'Camas' | t }}<input name="b" [(ngModel)]="x.beds" maxlength="80" /></label>
            <label class="field third">{{ 'Superficie en m²' | t }}<input type="number" name="s" min="1" [(ngModel)]="x.sizeSqm" /></label>
            <label class="field full">{{ 'Descripción para la web' | t }}<textarea name="d" [(ngModel)]="x.description" maxlength="2000"></textarea></label>
            <label class="field full">{{ 'Servicios de la habitación' | t }}<input name="a" [(ngModel)]="x.amenities" maxlength="500" /><small>{{ 'Separados por comas: Wifi, Balcón, Bañera' | t }}</small></label>
            <div class="field">{{ 'Foto' | t }}<app-photo-field [(url)]="x.photoUrl" /></div>
            <label class="check"><input type="checkbox" name="ac" [(ngModel)]="x.active" />{{ 'A la venta' | t }}</label>
          </div></div>
          <div class="dialog-foot">@if (x.id) { <button type="button" class="link danger grow left" (click)="remove('/room-types/' + x.id, x.name)">{{ 'Eliminar' | t }}</button> }<button class="btn primary" [disabled]="f.invalid">{{ 'Guardar tipo' | t }}</button></div>
        </form>
      </app-dialog>
    }
    @if (room(); as r) {
      <app-dialog [heading]="r.id ? ('Habitación {0}' | t: r.number) : ('Añadir habitación' | t)" (closed)="room.set(null)">
        <form (ngSubmit)="saveRoom(r)" #f="ngForm">
          <div class="dialog-body">
            <div class="form">
              <label class="field half">{{ 'Número' | t }}<input name="n" [(ngModel)]="r.number" required maxlength="20" /></label>
              <label class="field half">{{ 'Planta' | t }}<input type="number" name="f" [(ngModel)]="r.floor" required /></label>
              <label class="field full">{{ 'Tipo' | t }}<select name="t" [(ngModel)]="r.roomTypeId" required>@for (x of types.data(); track x.id) { <option [ngValue]="x.id">{{ x.name }}</option> }</select></label>
              <label class="field full">{{ 'Notas para el equipo' | t }}<input name="no" [(ngModel)]="r.notes" maxlength="500" /></label>
              <label class="check full"><input type="checkbox" name="ac" [(ngModel)]="r.active" />{{ 'En servicio' | t }}</label>
            </div>
            <section class="sync">
              <h2>{{ 'Booking.com, Airbnb y otros canales' | t }}</h2>
              @if (r.id) { <div class="field">{{ 'Calendario para dar al canal' | t }}<div class="row"><input readonly [value]="feed(r)" (focus)="$any($event.target).select()" [attr.aria-label]="'Calendario para dar al canal' | t" /><button type="button" class="btn" (click)="copy(feed(r))" [attr.aria-label]="'Copiar' | t"><app-icon name="copy" /></button></div><small>{{ 'Contiene las fechas ocupadas, sin datos de huéspedes. El canal solo puede leerlo si el servidor está en internet.' | t }}</small></div> }
              <label class="field">{{ 'Calendario iCal que facilita el canal' | t }}<input name="ic" type="url" pattern="https://.*" [(ngModel)]="r.icalImportUrl" maxlength="500" placeholder="https://" /><small>{{ 'Sus reservas se registran en esta habitación. Se lee cada 15 minutos.' | t }}</small></label>
              @if (r.icalImportUrl && r.id) { <div class="between"><span class="small muted">@if (r.icalSyncedAt) { {{ 'Última lectura: {0}' | t: (r.icalSyncedAt | moment) }} } @else { {{ 'Aún no se ha leído' | t }} }</span><button type="button" class="btn small" (click)="sync(r)"><app-icon name="sync" [size]="15" />{{ 'Guardar y leer ahora' | t }}</button></div> }
              @if (r.icalError) { <p class="alert small">{{ calendarText(r.icalError) }}</p> }
            </section>
          </div>
          <div class="dialog-foot">@if (r.id) { <button type="button" class="link danger grow left" (click)="remove('/rooms/' + r.id, r.number)">{{ 'Eliminar' | t }}</button> }<button class="btn primary" [disabled]="f.invalid">{{ 'Guardar habitación' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `
    .types { border-top: 1px solid var(--ink); } .types section { display: flex; gap: 20px; padding: 16px 0; border-bottom: 1px solid var(--rule); } .types img { width: 132px; height: 96px; object-fit: cover; flex: none; } .types section.off h2 { color: var(--ink-2); }
    .info { flex: 1; min-width: 0; display: grid; gap: 4px; align-content: start; } .info .between { justify-content: flex-start; } .keys { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; } .keys .tag:hover { background: var(--stone); } .keys .out { border-color: var(--rule); color: var(--ink-2); text-decoration: line-through; } .bad { color: var(--terra); } .add { width: 32px; height: 24px; display: grid; place-items: center; border: 1px dashed var(--ink-3); background: none; color: var(--ink-2); }
    .sync { border-top: 1px solid var(--ink); padding-top: 16px; display: grid; gap: 16px; } .left { text-align: left; }
    @media (max-width: 760px) { .types img { width: 84px; height: 84px; } .keys .tag, .add { height: 36px; } }
  `,
})
export class RoomsPage {
  private api = inject(Api);
  private desk = inject(Desk);
  types = live(() => this.api.get<RoomType[]>('/room-types'));
  rooms = live(() => this.api.get<Room[]>('/rooms'));
  type = signal<RoomType | null>(null);
  room = signal<Room | null>(null);
  /** Opened from another screen. */
  ficha = input<string>();
  byType = computed(() => {
    const m = new Map<number, Room[]>();
    for (const r of this.rooms.data() ?? []) m.set(r.roomTypeId, [...(m.get(r.roomTypeId) ?? []), r]);
    return m;
  });
  calendarText = calendarText;
  feed = (r: Room) => `${location.origin}/api/v1/public/ical/${r.icalToken}.ics`;

  constructor() {
    let opened: string | undefined;
    effect(() => {
      const r = this.rooms.data()?.find((x) => String(x.id) === this.ficha());
      if (r && opened !== this.ficha()) (opened = this.ficha()), this.room.set({ ...r });
    });
  }

  newType() {
    this.type.set({ id: 0, name: '', description: '', basePrice: 90, capacity: 2, beds: '', sizeSqm: null, amenities: 'Wifi', photoUrl: null, active: true });
  }
  newRoom(typeId?: number) {
    const last = this.rooms.data()?.at(-1);
    this.room.set({ id: 0, number: '', floor: last?.floor ?? 1, roomTypeId: typeId ?? this.types.data()![0].id, roomTypeName: '', housekeeping: 'CLEAN', active: true, notes: '', icalToken: null, icalImportUrl: null, icalSyncedAt: null, icalError: null });
  }
  async saveType(x: RoomType) {
    if (await this.desk.attempt(() => this.api.save('/room-types', x.id, { ...clean(x), amenities: x.amenities ?? '' }), t('Tipo de habitación guardado'))) this.type.set(null);
  }
  async saveRoom(r: Room) {
    if (await this.desk.attempt(() => this.api.save('/rooms', r.id, clean(r)), t('Habitación guardada'))) this.room.set(null);
  }
  async sync(r: Room) {
    const ok = await this.desk.attempt(async () => {
      await this.api.put(`/rooms/${r.id}`, clean(r));
      await this.api.post(`/rooms/${r.id}/sync`);
    });
    if (!ok) return;
    const fresh = (await this.api.get<Room[]>('/rooms')).find((x) => x.id === r.id)!;
    this.room.set({ ...fresh });
    if (!fresh.icalError) this.desk.say(t('Calendario leído'));
  }
  async remove(path: string, name: string) {
    const a = await this.desk.ask({ title: t('Eliminar {0}', name), text: t('Si ya tiene reservas no se podrá eliminar, pero sí desactivar.'), action: t('Eliminar'), danger: true });
    if (a && (await this.desk.attempt(() => this.api.delete(path), t('Eliminado')))) (this.type.set(null), this.room.set(null));
  }
  async copy(text: string) {
    await copyText(text);
    this.desk.say(t('Copiado'));
  }
}
