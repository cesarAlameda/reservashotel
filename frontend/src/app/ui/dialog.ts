import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';
import { T } from '../core/i18n';
import { Icon } from './icon';

/** Native modal: the browser traps the focus and closes with Escape. Render it inside an @if. */
@Component({
  selector: 'app-dialog',
  imports: [Icon, T],
  template: `
    <dialog #d [class.side]="side()" [class.wide]="wide()" (cancel)="$event.preventDefault(); closed.emit()" (pointerdown)="outside($event)" aria-labelledby="dialog-title">
      <div class="sheet">
        <header>
          <h2 id="dialog-title">{{ heading() }}</h2>
          <button type="button" class="icon-btn" (click)="closed.emit()" [attr.aria-label]="'Cerrar' | t"><app-icon name="x" /></button>
        </header>
        <ng-content />
      </div>
    </dialog>
  `,
  styles: `
    dialog { border: 1px solid var(--ink); padding: 0; margin: auto; width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); background: var(--bone); color: var(--ink); overflow: auto; }
    dialog.wide { width: min(840px, calc(100vw - 24px)); }
    dialog.side { margin: 0 0 0 auto; width: min(620px, 100vw); height: 100dvh; max-height: none; border-width: 0 0 0 1px; animation: slide 0.16s ease-out; }
    dialog::backdrop { background: rgb(28 26 23 / 0.45); }
    .sheet { min-height: 100%; display: flex; flex-direction: column; }
    header { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 12px 12px 24px; background: var(--bone); border-bottom: 1px solid var(--ink); }
    h2 { font-size: 1.45rem; line-height: 1.2; }
    @keyframes slide { from { transform: translateX(40px); } }
    @media (max-width: 760px) { header { padding-left: 16px; } }
  `,
})
export class Dialog {
  heading = input.required<string>();
  side = input(false);
  wide = input(false);
  closed = output<void>();
  private dialog = viewChild.required<ElementRef<HTMLDialogElement>>('d');

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  outside(e: PointerEvent) {
    if (e.target === this.dialog().nativeElement && this.side()) this.closed.emit();
  }
}
