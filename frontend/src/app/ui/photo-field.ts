import { Component, inject, model, signal } from '@angular/core';
import { Api, errorText } from '../core/api';
import { T } from '../core/i18n';
import { Icon } from './icon';

@Component({
  selector: 'app-photo-field',
  imports: [Icon, T],
  template: `
    <div class="photo">
      @if (url()) { <img [src]="url()" alt="" /> } @else { <span class="blank"><app-icon name="image" [size]="26" /></span> }
      <div class="row wrap">
        <label class="btn small">{{ (busy() ? 'Subiendo…' : url() ? 'Cambiar foto' : 'Subir foto') | t }}<input class="sr" type="file" accept="image/jpeg,image/png,image/webp" (change)="pick($event)" /></label>
        @if (url()) { <button type="button" class="link danger" (click)="url.set(null)">{{ 'Quitar' | t }}</button> }
      </div>
      @if (error()) { <p class="alert small">{{ error() }}</p> }
    </div>
  `,
  styles: `.photo { display: grid; gap: 10px; } img, .blank { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 12px; } .blank { display: grid; place-items: center; background: var(--sunken); border: 1.5px dashed var(--line); color: var(--ink-3); }`,
})
export class PhotoField {
  private api = inject(Api);
  url = model.required<string | null>();
  busy = signal(false);
  error = signal<string | null>(null);

  async pick(e: Event) {
    const field = e.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      this.url.set(await this.api.upload(file));
    } catch (err) {
      this.error.set(errorText(err));
    } finally {
      this.busy.set(false);
      field.value = '';
    }
  }
}
