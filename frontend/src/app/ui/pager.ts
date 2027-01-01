import { Component, input, model } from '@angular/core';
import { T } from '../core/i18n';
import { Icon } from './icon';

@Component({
  selector: 'app-pager',
  imports: [Icon, T],
  template: `
    <div class="pager">
      <span>{{ 'Resultados: {0}' | t: total() }}</span>
      @if (pages() > 1) {
        <span class="row"><button class="icon-btn" [disabled]="page() === 0" (click)="page.set(page() - 1)" [attr.aria-label]="'Página anterior' | t"><app-icon name="left" /></button>
          <span class="num">{{ page() + 1 }} / {{ pages() }}</span>
          <button class="icon-btn" [disabled]="page() + 1 >= pages()" (click)="page.set(page() + 1)" [attr.aria-label]="'Página siguiente' | t"><app-icon name="right" /></button></span>
      }
    </div>
  `,
})
export class Pager {
  total = input.required<number>();
  pages = input.required<number>();
  page = model.required<number>();
}
