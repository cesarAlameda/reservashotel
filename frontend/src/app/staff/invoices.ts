import { Component, computed, inject, signal } from '@angular/core';
import { Api, errorText } from '../core/api';
import { Session } from '../core/auth';
import { DayPipe } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { live } from '../core/live';
import { Invoice, Page } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Icon } from '../ui/icon';
import { Pager } from '../ui/pager';

@Component({
  selector: 'app-invoices',
  imports: [T, DayPipe, MoneyPipe, Icon, Pager],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Facturas' | t }}</h1><p>{{ 'Se emiten desde la cuenta de cada reserva. Una factura no se edita: si hay un error, se rectifica y se emite otra.' | t }}</p></div></header>
      <div class="panel">
        @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
        @if (live.data(); as p) {
          <div class="table-wrap"><table class="list"><thead><tr><th>{{ 'Número' | t }}</th><th>{{ 'Fecha' | t }}</th><th>{{ 'Cliente' | t }}</th><th class="right">{{ 'Base' | t }}</th><th class="right">{{ session.property()?.taxName }}</th><th class="right">Total</th><th></th></tr></thead><tbody>
            @for (i of p.items; track i.id) {
              <tr><td><b>{{ i.number }}</b>@if (i.kind === 'CREDIT_NOTE') { <div class="small muted">{{ 'Rectificativa' | t }}</div> }</td><td>{{ i.issuedOn | day: 'full' }}</td><td>{{ i.customerName }}</td><td class="right num">{{ i.netAmount | money }}</td><td class="right num">{{ i.taxAmount | money }}</td><td class="right num"><b>{{ i.total | money }}</b></td>
                <td class="right"><div class="row end"><button class="btn small" (click)="pdf(i)"><app-icon name="external" [size]="15" />PDF</button><button class="btn small" (click)="desk.bookingId.set(i.bookingId)">{{ 'Ver reserva' | t }}</button>@if (session.isManager() && i.kind === 'INVOICE' && !credited().has(i.id)) { <button class="link danger" (click)="credit(i)">{{ 'Rectificar' | t }}</button> }</div></td></tr>
            }
          </tbody></table></div>
          @if (!p.items.length) { <p class="empty">{{ 'Todavía no has emitido ninguna factura.' | t }}</p> }
          <app-pager [total]="p.total" [pages]="p.pages" [(page)]="page" />
        }
      </div>
    </div>
  `,
  styles: `.end { justify-content: flex-end; }`,
})
export class InvoicesPage {
  private api = inject(Api);
  desk = inject(Desk);
  session = inject(Session);
  page = signal(0);
  live = live(() => this.api.get<Page<Invoice>>('/invoices', { page: this.page() }));
  /** A credit note is always newer than its invoice, and each booking has at most one open invoice. */
  credited = computed(() => {
    const items = this.live.data()?.items ?? [];
    return new Set(items.filter((i) => i.kind === 'INVOICE' && items.some((c) => c.kind === 'CREDIT_NOTE' && c.bookingId === i.bookingId && c.id > i.id && c.total === -i.total)).map((i) => i.id));
  });

  pdf(i: Invoice) {
    this.api.open(`/invoices/${i.id}/pdf`).catch((e) => this.desk.say(errorText(e), 'error'));
  }
  async credit(i: Invoice) {
    const a = await this.desk.ask({ title: t('Rectificar la factura {0}', i.number), text: t('Se emitirá una factura rectificativa por el importe total. Después podrás modificar la reserva y volver a facturarla.'), action: t('Emitir rectificativa'), danger: true });
    if (a) await this.desk.attempt(() => this.api.post(`/invoices/${i.id}/credit`), t('Rectificativa emitida'));
  }
}
