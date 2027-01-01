import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { Desk } from '../core/desk';
import { Icon } from './icon';

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  template: `
    <div #box class="box" popover="manual" role="status" aria-live="polite">
      @for (m of desk.toasts(); track m.id) {
        <button type="button" [class.error]="m.kind === 'error'" (click)="desk.dismiss(m.id)"><app-icon [name]="m.kind === 'ok' ? 'check' : 'x'" [size]="16" /> {{ m.text }}</button>
      }
    </div>
  `,
  styles: `
    .box { position: fixed; inset: auto 0 24px 0; margin: 0 auto; border: 0; padding: 8px; background: none; overflow: visible; width: fit-content; max-width: min(460px, 94vw); }
    .box:popover-open { display: grid; gap: 8px; justify-items: center; }
    button { display: flex; gap: 10px; align-items: center; text-align: left; border: 0; border-radius: 12px; padding: 12px 18px; font: 500 0.95rem/1.35 var(--body); background: var(--night); color: #fff; box-shadow: 0 10px 30px rgb(6 24 31 / 0.35); animation: up 0.2s ease-out; }
    button app-icon { color: var(--lamp); }
    button.error { background: var(--carmine); }
    button.error app-icon { color: #fff; }
    @keyframes up { from { transform: translateY(12px); opacity: 0; } }
  `,
})
export class Toasts {
  desk = inject(Desk);
  private box = viewChild.required<ElementRef<HTMLElement>>('box');

  constructor() {
    // Re-opening the popover keeps messages above any modal opened in the meantime.
    effect(() => {
      const el = this.box().nativeElement;
      const some = this.desk.toasts().length > 0;
      if (el.matches(':popover-open')) el.hidePopover();
      if (some) el.showPopover();
    });
  }
}
