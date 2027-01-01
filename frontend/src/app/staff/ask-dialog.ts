import { Component, OnInit, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Session } from '../core/auth';
import { Desk, Question } from '../core/desk';
import { T } from '../core/i18n';
import { Dialog } from '../ui/dialog';

@Component({
  selector: 'app-ask-dialog',
  imports: [Dialog, FormsModule, T],
  template: `
    <app-dialog [heading]="q().title" (closed)="desk.reply(null)">
      <form (ngSubmit)="desk.reply({ amount, checked })" #f="ngForm">
        <div class="dialog-body">
          @if (q().text) { <p>{{ q().text }}</p> }
          @if (q().amountLabel) {
            <label class="field">{{ q().amountLabel }} ({{ session.property()?.currency }})<input name="amount" type="number" min="0" step="0.01" [max]="q().amountMax ?? 99999999" [(ngModel)]="amount" autofocus /></label>
          }
          @if (q().checkLabel) { <label class="check"><input name="check" type="checkbox" [(ngModel)]="checked" />{{ q().checkLabel }}</label> }
        </div>
        <div class="dialog-foot">
          <button type="button" class="btn" (click)="desk.reply(null)">{{ 'Volver' | t }}</button>
          <button class="btn" [class.danger]="q().danger" [class.primary]="!q().danger" [disabled]="f.invalid">{{ q().action }}</button>
        </div>
      </form>
    </app-dialog>
  `,
})
export class AskDialog implements OnInit {
  desk = inject(Desk);
  session = inject(Session);
  q = input.required<Question>();
  amount: number | null = null;
  checked = false;

  ngOnInit() {
    this.amount = this.q().amount ?? null;
    this.checked = this.q().checked ?? false;
  }
}
