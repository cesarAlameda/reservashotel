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
    .box { position: fixed; inset: auto 0 24px 0; margin: 0 auto; border: 0; padding: 8px; background: none; overflow: visible; width: fit-content; max-width: min(480px, 94vw); }
    .box:popover-open { display: grid; gap: 8px; justify-items: center; }
    button { display: flex; gap: 10px; align-items: center; text-align: left; border: 1px solid var(--bone); padding: 11px 16px; font: 500 0.875rem/1.35 var(--body); background: var(--head); color: var(--on-fill); }
    button.error { background: var(--terra-fill); }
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
