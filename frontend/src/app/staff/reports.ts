import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorText } from '../core/api';
import { Session } from '../core/auth';
import { Day, DayPipe, addDays, addMonths, daysInMonth, localToday, monthStart } from '../core/dates';
import { Desk } from '../core/desk';
import { T, locale, t } from '../core/i18n';
import { label } from '../core/labels';
import { live } from '../core/live';
import { Report, Slice } from '../core/models';
import { MoneyPipe } from '../core/money';
import { Icon } from '../ui/icon';

const H = 200;

@Component({
  selector: 'app-reports',
  imports: [FormsModule, T, DayPipe, MoneyPipe, Icon],
  template: `
    <div class="page">
      <header class="page-head">
        <h1>{{ 'Informes' | t }}</h1>
        <div class="row wrap">
          <select [ngModel]="preset()" (ngModelChange)="apply($event)" [attr.aria-label]="'Periodo' | t"><option value="this">{{ 'Este mes' | t }}</option><option value="last">{{ 'Mes pasado' | t }}</option><option value="next">{{ 'Próximo mes' | t }}</option><option value="30">{{ 'Últimos 30 días' | t }}</option><option value="custom">{{ 'Otras fechas' | t }}</option></select>
          <input type="date" [ngModel]="from()" (ngModelChange)="set($event, to())" [attr.aria-label]="'Desde' | t" /><input type="date" [ngModel]="to()" (ngModelChange)="set(from(), $event)" [attr.aria-label]="'Hasta' | t" />
          <button class="btn" (click)="csv()"><app-icon name="download" [size]="16" />CSV</button>
        </div>
      </header>
      @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
      @if (live.data(); as r) {
        <dl class="panel figures">
          <div class="lead"><dt>{{ 'Ocupación' | t }}</dt><dd>{{ n(r.occupancy) }} %</dd><p>{{ '{0} de {1} noches vendidas' | t: n(r.soldNights) : n(r.roomNights) }}</p></div>
          <div><dt>{{ 'Ingresos por alojamiento' | t }}</dt><dd>{{ r.roomRevenue | money }}</dd><p>{{ 'Más {0} en extras' | t: (r.extrasRevenue | money) }}</p></div>
          <div><dt>{{ 'Precio medio por noche' | t }} <abbr title="Average daily rate">ADR</abbr></dt><dd>{{ r.adr | money }}</dd><p>{{ 'De las noches vendidas' | t }}</p></div>
          <div><dt>{{ 'Ingreso por habitación' | t }} <abbr title="Revenue per available room">RevPAR</abbr></dt><dd>{{ r.revpar | money }}</dd><p>{{ 'Contando las vacías' | t }}</p></div>
          <div><dt>{{ 'Reservas con llegada' | t }}</dt><dd>{{ n(r.bookings) }}</dd><p>{{ 'Canceladas o no presentadas: {0}' | t: r.cancelled }}</p></div>
        </dl>
        <section class="panel pad chart">
          <h2>{{ 'Ingresos por alojamiento de cada noche' | t }}</h2>
          <div class="plot" (pointerleave)="over.set(null)">
            <div class="axis num">@for (v of ticks(); track v) { <span [style.bottom.px]="(v / top()) * H">{{ v | money }}</span> }</div>
            <div class="area">
              @for (v of ticks(); track v) { <i class="grid" [style.bottom.px]="(v / top()) * H"></i> }
              <div class="cols">@for (d of r.days; track d.date; let i = $index) { <div class="col" [class.on]="over() === i" (pointerenter)="over.set(i)"><span [style.height.px]="(d.revenue / top()) * H"></span></div> }</div>
              @if (over() !== null && r.days[over()!]; as d) { <div class="tip" [style.left.%]="((over()! + 0.5) / r.days.length) * 100" [class.flip]="over()! > r.days.length / 2"><b>{{ d.revenue | money }}</b><span>{{ d.date | day: 'long' }}</span><span>{{ 'Habitaciones vendidas: {0}' | t: d.sold }}</span></div> }
            </div>
          </div>
          <div class="x num"><span>{{ r.days[0].date | day }}</span><span>{{ r.days[middle(r)].date | day }}</span><span>{{ r.days[r.days.length - 1].date | day }}</span></div>
          <details><summary>{{ 'Ver como tabla' | t }}</summary><div class="table-wrap tall"><table class="list num"><thead><tr><th>{{ 'Noche' | t }}</th><th class="right">{{ 'Vendidas' | t }}</th><th class="right">{{ 'Ingresos' | t }}</th></tr></thead><tbody>@for (d of r.days; track d.date) { <tr><td>{{ d.date | day: 'medium' }}</td><td class="right">{{ d.sold }}</td><td class="right">{{ d.revenue | money }}</td></tr> }</tbody></table></div></details>
        </section>
        <div class="two">
          @for (g of groups(); track g.title) {
            <section class="panel pad"><h2>{{ g.title }}</h2>
              @for (s of g.slices; track s.key) { <div class="slice"><div class="between"><span>{{ g.named ? name(s.key) : s.key }}</span><b class="num">{{ s.revenue | money }}</b></div><div class="bar"><span [style.width.%]="(s.revenue / g.max) * 100"></span></div><p class="small muted">{{ 'Noches: {0}' | t: s.nights }}</p></div> } @empty { <p class="muted">{{ 'Sin ventas en este periodo.' | t }}</p> }
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .page-head input, .page-head select { width: auto; }
    .figures { margin: 0 0 18px; display: grid; grid-template-columns: 1.2fr repeat(4, 1fr); } .figures > div { padding: 20px 22px; border-left: 1px solid var(--line); display: grid; grid-template-rows: subgrid; grid-row: span 3; row-gap: 4px; align-items: start; } .figures dd { align-self: end; } .figures > div:first-child { border: 0; }
    dt { font-weight: 550; font-size: 0.925rem; } abbr { color: var(--ink-2); text-decoration: none; } dd { margin: 0; font-size: 1.7rem; font-weight: 600; letter-spacing: -0.01em; } .lead dd { font: 400 2.9rem/1.1 var(--display); } .figures p { color: var(--ink-2); font-size: 0.875rem; }
    .plot { display: grid; grid-template-columns: auto 1fr; gap: 10px; margin-top: 26px; } .axis { position: relative; width: 62px; height: 200px; font-size: 0.8rem; color: var(--ink-2); } .axis span { position: absolute; right: 0; transform: translateY(50%); } .area { position: relative; height: 200px; }
    .grid { position: absolute; left: 0; right: 0; border-top: 1px solid var(--line); } .cols { position: absolute; inset: 0; display: flex; } .col { flex: 1; display: flex; align-items: flex-end; justify-content: center; padding: 0 1px; } .col span { width: 100%; max-width: 24px; background: var(--sea); border-radius: 4px 4px 0 0; } .col.on span { filter: brightness(1.25); } .col.on { background: color-mix(in srgb, var(--sea) 9%, transparent); }
    .tip { position: absolute; top: -12px; transform: translateX(12px); background: var(--night); color: #fff; padding: 9px 13px; border-radius: 10px; display: grid; font-size: 0.85rem; white-space: nowrap; pointer-events: none; z-index: 2; } .tip.flip { transform: translateX(calc(-100% - 12px)); } .tip b { font-size: 1rem; }
    .x { display: flex; justify-content: space-between; margin: 8px 0 14px 72px; color: var(--ink-2); font-size: 0.8rem; } summary { cursor: pointer; color: var(--sea); font-weight: 600; } .tall { max-height: 320px; overflow: auto; margin-top: 10px; }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-top: 18px; align-items: start; } .slice { margin-top: 14px; } .bar { height: 10px; margin: 5px 0 3px; } .bar span { display: block; height: 100%; background: var(--sea); border-radius: 0 4px 4px 0; min-width: 2px; }
    @media (max-width: 1100px) { .figures { grid-template-columns: 1fr 1fr; } .figures > div { border-left: 0; border-bottom: 1px solid var(--line); } .lead { grid-column: 1 / -1; } .two { grid-template-columns: 1fr; } }
  `,
})
export class ReportsPage {
  private api = inject(Api);
  private desk = inject(Desk);
  private session = inject(Session);
  readonly H = H;
  preset = signal('this');
  from = signal<Day>(monthStart(localToday()));
  to = signal<Day>(addDays(addMonths(localToday(), 1), -1));
  over = signal<number | null>(null);
  live = live(() => this.api.get<Report>('/reports', { from: this.from(), to: this.to() }));

  n = (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v);
  name = (k: string) => label(k, 'source');
  middle = (r: Report) => Math.floor(r.days.length / 2);
  private step = computed(() => {
    const max = Math.max(1, ...(this.live.data()?.days ?? []).map((d) => d.revenue));
    const raw = max / 4;
    const unit = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s >= raw)!;
  });
  ticks = computed(() => [0, 1, 2, 3, 4].map((i) => i * this.step()));
  top = computed(() => this.step() * 4);
  groups = computed(() => {
    const r = this.live.data();
    const group = (title: string, slices: Slice[], named: boolean) => ({ title, slices, named, max: Math.max(1, ...slices.map((s) => s.revenue)) });
    return r ? [group(t('Por canal'), r.bySource, true), group(t('Por tipo de habitación'), r.byRoomType, false)] : [];
  });

  apply(p: string) {
    this.preset.set(p);
    const today = localToday();
    if (p === '30') this.range(addDays(today, -30), addDays(today, -1));
    else if (p !== 'custom') {
      const start = addMonths(today, p === 'last' ? -1 : p === 'next' ? 1 : 0);
      this.range(start, addDays(start, daysInMonth(start) - 1));
    }
  }
  set(from: Day, to: Day) {
    this.preset.set('custom');
    if (from && to) this.range(from, to);
  }
  private range(from: Day, to: Day) {
    this.over.set(null);
    this.from.set(from);
    this.to.set(to);
  }
  csv() {
    this.api.open(`/reports/bookings.csv?from=${this.from()}&to=${this.to()}`, `${this.session.property()!.slug}-${this.from()}-${this.to()}.csv`).catch((e) => this.desk.say(errorText(e), 'error'));
  }
}
