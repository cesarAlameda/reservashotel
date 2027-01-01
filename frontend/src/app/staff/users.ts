import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Session } from '../core/auth';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { live } from '../core/live';
import { User } from '../core/models';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-users',
  imports: [FormsModule, T, LabelPipe, Dialog, Icon],
  template: `
    <div class="page">
      <header class="page-head"><h1>{{ 'Usuarios' | t }}</h1><button class="btn primary" (click)="openNew()"><app-icon name="plus" />{{ 'Añadir usuario' | t }}</button></header>
      <div class="panel">
        @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
        <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Nombre' | t }}</th><th>{{ 'Puesto' | t }}</th><th>{{ 'Hoteles' | t }}</th><th>{{ 'Estado' | t }}</th></tr></thead><tbody>
          @for (u of live.data(); track u.id) { <tr class="open" (click)="open(u)"><td><button class="link">{{ u.fullName }}</button><div class="small muted">{{ u.email }}</div></td><td>{{ u.role | label: 'role' }}</td><td>{{ hotels(u) }}</td><td>{{ (u.active ? 'Activo' : 'Desactivado') | t }}</td></tr> }
        </tbody></table></div>
      </div>
    </div>
    @if (editing(); as u) {
      <app-dialog [heading]="(u.id ? 'Editar usuario' : 'Añadir usuario') | t" (closed)="editing.set(null)">
        <form (ngSubmit)="save(u)" #f="ngForm">
          <div class="dialog-body"><div class="form">
            <label class="field full">{{ 'Nombre' | t }}<input name="n" [(ngModel)]="u.fullName" required maxlength="120" /></label>
            <label class="field full">{{ 'Correo' | t }}<input name="e" type="email" email [(ngModel)]="u.email" required maxlength="160" /></label>
            <fieldset class="full"><legend>{{ 'Puesto' | t }}</legend>@for (r of roles; track r.value) { <label class="check"><input type="radio" name="r" [value]="r.value" [(ngModel)]="u.role" /><span>{{ r.value | label: 'role' }}<br /><span class="small muted">{{ r.can }}</span></span></label> }</fieldset>
            @if (u.role !== 'ADMIN') { <fieldset class="full"><legend>{{ 'Hoteles en los que trabaja' | t }}</legend>@for (p of session.properties(); track p.id) { <label class="check"><input type="checkbox" [name]="'p' + p.id" [ngModel]="u.propertyIds.includes(p.id)" (ngModelChange)="toggle(u, p.id)" />{{ p.name }}</label> }</fieldset> }
            <label class="field full">{{ (u.id ? 'Contraseña nueva' : 'Contraseña') | t }}<input name="p" type="password" [(ngModel)]="password" [required]="!u.id" minlength="10" maxlength="72" autocomplete="new-password" /><small>{{ (u.id ? 'Déjala en blanco para no cambiarla.' : 'Al menos 10 caracteres.') | t }}</small></label>
            <label class="check full"><input type="checkbox" name="a" [(ngModel)]="u.active" />{{ 'Puede entrar' | t }}</label>
          </div></div>
          <div class="dialog-foot"><button class="btn primary" [disabled]="f.invalid">{{ 'Guardar usuario' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: 10px; } legend { font-weight: 550; font-size: 0.9rem; padding: 0 0 8px; }`,
})
export class UsersPage {
  private api = inject(Api);
  private desk = inject(Desk);
  session = inject(Session);
  editing = signal<User | null>(null);
  password = '';
  live = live(() => this.api.get<User[]>('~/users'));
  roles = [
    { value: 'RECEPTIONIST', can: t('Reservas, huéspedes, cobros y facturas') },
    { value: 'HOUSEKEEPING', can: t('Solo el estado de limpieza de las habitaciones') },
    { value: 'MANAGER', can: t('Lo anterior, más tarifas, informes y ajustes del hotel') },
    { value: 'ADMIN', can: t('Todo, en todos los hoteles, incluidos los usuarios') },
  ];
  hotels = (u: User) => (u.role === 'ADMIN' ? t('Todos') : this.session.properties().filter((p) => u.propertyIds.includes(p.id)).map((p) => p.name).join(', ') || t('Ninguno'));

  openNew() {
    this.password = '';
    this.editing.set({ id: 0, email: '', fullName: '', role: 'RECEPTIONIST', active: true, propertyIds: [this.session.propertyId()!] });
  }
  open(u: User) {
    this.password = '';
    this.editing.set({ ...u });
  }
  toggle(u: User, id: number) {
    u.propertyIds = u.propertyIds.includes(id) ? u.propertyIds.filter((x) => x !== id) : [...u.propertyIds, id];
  }
  async save(u: User) {
    if (await this.desk.attempt(() => this.api.save('~/users', u.id, { ...u, password: this.password || null }), t('Usuario guardado'))) this.editing.set(null);
  }
}
