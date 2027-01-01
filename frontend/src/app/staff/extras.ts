import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe, options } from '../core/labels';
import { live } from '../core/live';
import { Extra } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';
import { clean } from './guests';

@Component({
  selector: 'app-extras',
  imports: [FormsModule, T, LabelPipe, MoneyPipe, Dialog, Icon],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Extras' | t }}</h1><p>{{ 'Desayuno, aparcamiento, traslados: lo que se puede añadir a una reserva.' | t }}</p></div><button class="btn primary" (click)="openNew()"><app-icon name="plus" />{{ 'Añadir extra' | t }}</button></header>
      <div class="panel">
        @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
        @if (live.data(); as list) {
          <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Nombre' | t }}</th><th>{{ 'Precio' | t }}</th><th>{{ 'En la web' | t }}</th><th>{{ 'Estado' | t }}</th></tr></thead><tbody>
            @for (x of list; track x.id) { <tr class="open" (click)="editing.set({ ...x })"><td><button class="link">{{ x.name }}</button><div class="small muted">{{ x.description }}</div></td><td class="num">{{ x.price | money }} <span class="muted">{{ x.chargeMode | label: 'mode' }}</span></td><td>{{ (x.bookable ? 'Sí' : 'No') | t }}</td><td>{{ (x.active ? 'Activo' : 'Desactivado') | t }}</td></tr> }
          </tbody></table></div>
          @if (!list.length) { <p class="empty">{{ 'Añade el primero, por ejemplo el desayuno.' | t }}</p> }
        }
      </div>
    </div>
    @if (editing(); as x) {
      <app-dialog [heading]="(x.id ? 'Editar extra' : 'Añadir extra') | t" (closed)="editing.set(null)">
        <form (ngSubmit)="save(x)" #f="ngForm">
          <div class="dialog-body"><div class="form">
            <label class="field full">{{ 'Nombre' | t }}<input name="n" [(ngModel)]="x.name" required maxlength="80" /></label>
            <label class="field full">{{ 'Descripción para la web' | t }}<input name="d" [(ngModel)]="x.description" maxlength="300" /></label>
            <label class="field half">{{ 'Precio' | t }}<input type="number" name="p" min="0" step="0.01" [(ngModel)]="x.price" required /></label>
            <label class="field half">{{ 'Se cobra' | t }}<select name="m" [(ngModel)]="x.chargeMode">@for (o of modes; track o.value) { <option [value]="o.value">{{ o.label }}</option> }</select></label>
            <label class="check full"><input type="checkbox" name="b" [(ngModel)]="x.bookable" />{{ 'Ofrecerlo al reservar en la web' | t }}</label>
            <label class="check full"><input type="checkbox" name="a" [(ngModel)]="x.active" />{{ 'Activo' | t }}</label>
          </div></div>
          <div class="dialog-foot">@if (x.id) { <button type="button" class="link danger grow left" (click)="remove(x)">{{ 'Eliminar' | t }}</button> }<button class="btn primary" [disabled]="f.invalid">{{ 'Guardar extra' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `.left { text-align: left; }`,
})
export class ExtrasPage {
  private api = inject(Api);
  private desk = inject(Desk);
  modes = options('mode');
  editing = signal<Extra | null>(null);
  live = live(() => this.api.get<Extra[]>('/extras'));
  openNew() {
    this.editing.set({ id: 0, name: '', description: '', price: 10, chargeMode: 'PER_PERSON_NIGHT', bookable: true, active: true });
  }
  async save(x: Extra) {
    if (await this.desk.attempt(() => this.api.save('/extras', x.id, clean(x)), t('Extra guardado'))) this.editing.set(null);
  }
  async remove(x: Extra) {
    const a = await this.desk.ask({ title: t('Eliminar {0}', x.name), text: t('Los cargos ya hechos en las reservas se conservan.'), action: t('Eliminar'), danger: true });
    if (a && (await this.desk.attempt(() => this.api.delete(`/extras/${x.id}`), t('Eliminado')))) this.editing.set(null);
  }
}
