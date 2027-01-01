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
    dialog { border: 0; padding: 0; margin: auto; width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); background: var(--surface); color: var(--ink); border-radius: 18px; overflow: auto; box-shadow: 0 30px 80px rgb(6 24 31 / 0.35); animation: pop 0.18s ease-out; }
    dialog.wide { width: min(820px, calc(100vw - 24px)); }
    dialog.side { margin: 0 0 0 auto; width: min(600px, 100vw); height: 100dvh; max-height: none; border-radius: 22px 0 0 22px; animation: slide 0.24s cubic-bezier(0.2, 0.8, 0.3, 1); }
    dialog::backdrop { background: rgb(8 30 38 / 0.5); }
    .sheet { min-height: 100%; display: flex; flex-direction: column; }
    header { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 20px 24px 14px; background: var(--surface); }
    h2 { font: 400 1.5rem/1.2 var(--display); margin: 0; }
    @keyframes pop { from { transform: scale(0.97); opacity: 0; } }
    @keyframes slide { from { transform: translateX(60px); opacity: 0; } }
    @media (max-width: 640px) { dialog.side { border-radius: 0; } }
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
