import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { errorText } from '../core/api';
import { Session } from '../core/auth';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { Dialog } from '../ui/dialog';

@Component({
  selector: 'app-password-dialog',
  imports: [Dialog, FormsModule, T],
  template: `
    <app-dialog [heading]="'Cambiar contraseña' | t" (closed)="closed.emit()">
      <form (ngSubmit)="save()" #f="ngForm">
        <div class="dialog-body">
          <label class="field">{{ 'Contraseña actual' | t }}<input name="current" type="password" [(ngModel)]="current" required autocomplete="current-password" /></label>
          <label class="field">{{ 'Contraseña nueva' | t }}<input name="next" type="password" [(ngModel)]="next" required minlength="10" maxlength="72" autocomplete="new-password" /><small>{{ 'Al menos 10 caracteres. Se cerrará la sesión en los demás dispositivos.' | t }}</small></label>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
        </div>
        <div class="dialog-foot"><button class="btn primary" [disabled]="f.invalid">{{ 'Cambiar contraseña' | t }}</button></div>
      </form>
    </app-dialog>
  `,
})
export class PasswordDialog {
  private session = inject(Session);
  private desk = inject(Desk);
  closed = output<void>();
  error = signal<string | null>(null);
  current = '';
  next = '';

  async save() {
    try {
      await this.session.changePassword(this.current, this.next);
      this.desk.say(t('Contraseña cambiada'));
      this.closed.emit();
    } catch (e) {
      this.error.set(errorText(e));
    }
  }
}
