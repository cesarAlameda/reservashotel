import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api } from '../core/api';
import { Day, DayPipe, addDays, daysBetween, dayRange, formatDay, isWeekend, localToday, nightsText } from '../core/dates';
import { Desk } from '../core/desk';
import { T, t } from '../core/i18n';
import { LabelPipe, label } from '../core/labels';
import { live } from '../core/live';
import { Block, Booking, BookingDetail, Planning, PlanningRoom } from '../core/models';
import { Dialog } from '../ui/dialog';
import { Icon } from '../ui/icon';

const ROW = 42;
const HEAD = 30;

interface Bar { key: string; left: number; width: number; top: number; booking?: Booking; block?: Block; cutLeft: boolean; cutRight: boolean }
interface Drag { kind: 'move' | 'select'; booking?: Booking; startRow: number; startCol: number; row: number; col: number; moved: boolean }

@Component({
  selector: 'app-planning',
  imports: [Icon, T, DayPipe, LabelPipe, FormsModule, Dialog],
  template: `
    <div class="page">
      <header class="page-head">
        <div><h1>Planning</h1><p>{{ 'Arrastra una reserva para cambiarla de día o de habitación. Arrastra sobre días libres para crear una nueva.' | t }}</p></div>
        <div class="row wrap">
          <button class="btn" (click)="blocking.set({ roomId: null, startDate: from(), endDate: '', reason: '' })"><app-icon name="lock" [size]="16" />{{ 'Bloquear habitación' | t }}</button>
          <div class="row nav">
            <button class="icon-btn" (click)="from.set(add(from(), -7))" [attr.aria-label]="'Semana anterior' | t"><app-icon name="left" /></button>
            <button class="btn small" (click)="goToday()">{{ 'Hoy' | t }}</button>
            <button class="icon-btn" (click)="from.set(add(from(), 7))" [attr.aria-label]="'Semana siguiente' | t"><app-icon name="right" /></button>
          </div>
          <input type="date" [ngModel]="from()" (ngModelChange)="$event && from.set($event)" [attr.aria-label]="'Ver desde' | t" class="date" />
          <select [ngModel]="days()" (ngModelChange)="days.set($event)" [attr.aria-label]="'Días visibles' | t" class="span"><option [ngValue]="14">{{ '{0} días' | t: 14 }}</option><option [ngValue]="28">{{ '{0} días' | t: 28 }}</option><option [ngValue]="56">{{ '{0} días' | t: 56 }}</option></select>
        </div>
      </header>
      @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
      @if (live.data(); as p) {
        <div class="panel board" [style.--cols]="days()" [style.--cell.px]="cell()">
          <div class="head">
            <div class="corner">{{ 'Habitación' | t }}</div>
            @for (d of dates(); track d) {
              <div class="day" [class.we]="weekend(d)" [class.today]="d === p.today"><span>{{ d | day: 'weekday' }}</span><b class="num">{{ +d.slice(8) }}</b>@if ($first || d.endsWith('-01')) { <em>{{ month(d) }}</em> }</div>
            }
          </div>
          <div class="body" #body [style.height.px]="rows().height" (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="up()" (pointercancel)="drag.set(null)">
            @for (r of rows().items; track r.key) {
              @if (r.room; as room) {
                <div class="line" [style.top.px]="r.top"><div class="room"><span class="tag">{{ room.number }}</span>@if (room.housekeeping !== 'CLEAN') { <span class="dust" [title]="room.housekeeping | label: 'cleaning'"><app-icon name="broom" [size]="15" /></span> }</div></div>
              } @else { <div class="type" [style.top.px]="r.top"><span>{{ r.type }}</span></div> }
            }
            <div class="cols" aria-hidden="true">@for (d of dates(); track d) { <i [class.we]="weekend(d)" [class.today]="d === p.today"></i> }</div>
            <div class="bars">
              @for (b of bars(); track b.key) {
                @if (b.booking; as k) {
                  <button type="button" class="stay {{ k.status }}" [class.cut-left]="b.cutLeft" [class.cut-right]="b.cutRight" [class.ghosted]="drag()?.moved && drag()?.booking?.id === k.id" [attr.data-id]="k.id"
                    [style.left.px]="b.left" [style.width.px]="b.width" [style.top.px]="b.top" [title]="tip(k)" (click)="openBooking(k)" (keydown.enter)="openBooking(k)">
                    <span class="ellipsis">{{ k.guestName }}</span>@if (k.balance > 0 && b.width > 130) { <i class="owes" [title]="'Con importe pendiente' | t"></i> }
                  </button>
                } @else if (b.block; as k) {
                  <button type="button" class="stay block" [style.left.px]="b.left" [style.width.px]="b.width" [style.top.px]="b.top" [title]="k.reason" (click)="unblock(k)"><span class="ellipsis">{{ k.reason }}</span></button>
                }
              }
              @if (preview(); as v) { <div class="preview" [class.bad]="v.bad" [style.left.px]="v.left" [style.width.px]="v.width" [style.top.px]="v.top"><span>{{ v.text }}</span></div> }
            </div>
          </div>
        </div>
        <ul class="legend">
          @for (s of ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT']; track s) { <li><span class="key {{ s }}"></span>{{ s | label: 'status' }}</li> }
          <li><span class="key block"></span>{{ 'Bloqueada u otro canal' | t }}</li><li><i class="owes"></i>{{ 'Con importe pendiente' | t }}</li>
        </ul>
      }
    </div>
    @if (blocking(); as k) {
      <app-dialog [heading]="'Bloquear habitación' | t" (closed)="blocking.set(null)">
        <form (ngSubmit)="saveBlock(k)" #f="ngForm">
          <div class="dialog-body"><p class="muted">{{ 'La habitación no se podrá reservar en esas fechas.' | t }}</p>
            <div class="form">
              <label class="field full">{{ 'Habitación' | t }}<select name="room" [(ngModel)]="k.roomId" required>@for (r of live.data()?.rooms; track r.id) { <option [ngValue]="r.id">{{ r.number }}, {{ r.roomTypeName }}</option> }</select></label>
              <label class="field half">{{ 'Desde' | t }}<input type="date" name="from" [(ngModel)]="k.startDate" required /></label>
              <label class="field half">{{ 'Disponible de nuevo el' | t }}<input type="date" name="to" [(ngModel)]="k.endDate" [min]="k.startDate" required /></label>
              <label class="field full">{{ 'Motivo' | t }}<input name="reason" [(ngModel)]="k.reason" required maxlength="200" [placeholder]="'Por ejemplo, arreglo del baño' | t" /></label>
            </div></div>
          <div class="dialog-foot"><button class="btn primary" [disabled]="f.invalid">{{ 'Bloquear habitación' | t }}</button></div>
        </form>
      </app-dialog>
    }
  `,
  styles: `
    .nav { gap: 2px; } .date { width: 160px; } .span { width: 110px; }
    .board { --side: 118px; overflow: auto; max-height: calc(100dvh - 210px); min-height: 320px; position: relative; }
    .head, .body { width: calc(var(--side) + var(--cols) * var(--cell)); }
    .head { display: flex; position: sticky; top: 0; z-index: 6; background: var(--surface); border-bottom: 1px solid var(--line); height: 68px; }
    .corner { position: sticky; left: 0; z-index: 2; width: var(--side); flex: none; background: var(--surface); padding: 39px 14px 0; font-size: 0.875rem; color: var(--ink-2); border-right: 1px solid var(--line); }
    .day { width: var(--cell); flex: none; display: grid; justify-items: center; align-content: end; padding-bottom: 6px; line-height: 1.2; font-size: 0.8rem; color: var(--ink-2); position: relative; }
    .day b { font-size: 1rem; font-weight: 600; color: var(--ink); min-width: 28px; text-align: center; border-radius: 8px; padding: 1px 0; } .day.we b { color: var(--danger); } .day.today b { background: var(--lamp); color: #12343f; }
    .day em { position: absolute; top: 5px; left: 50%; margin-left: -12px; font-style: normal; white-space: nowrap; font-weight: 600; color: var(--ink); z-index: 1; }
    .body { position: relative; touch-action: pan-x pan-y; user-select: none; }
    .line { position: absolute; left: 0; right: 0; height: 42px; border-bottom: 1px solid var(--line); pointer-events: none; }
    .room { position: sticky; left: 0; z-index: 4; width: var(--side); height: 41px; display: flex; align-items: center; gap: 8px; padding: 0 14px; background: var(--surface); border-right: 1px solid var(--line); }
    .room { pointer-events: auto; } .dust { color: var(--danger); display: flex; }
    .type { position: absolute; left: 0; right: 0; height: 30px; background: var(--sunken); border-bottom: 1px solid var(--line); z-index: 3; } .type span { position: sticky; left: 0; display: inline-block; padding: 4px 14px; font-weight: 600; font-size: 0.875rem; }
    .cols { position: absolute; inset: 0 0 0 var(--side); display: flex; pointer-events: none; } .cols i { width: var(--cell); flex: none; border-right: 1px solid color-mix(in srgb, var(--line) 55%, transparent); } .cols .we { background: color-mix(in srgb, var(--sunken) 80%, transparent); } .cols .today { background: color-mix(in srgb, var(--lamp) 16%, transparent); }
    .bars { position: absolute; inset: 0 0 0 var(--side); pointer-events: none; z-index: 2; }
    .stay { position: absolute; height: 30px; margin-top: 6px; display: flex; align-items: center; gap: 7px; padding: 0 10px 0 9px; border: 0; border-radius: 15px 7px 7px 15px; font: 600 0.85rem var(--body); text-align: left; pointer-events: auto; cursor: grab; overflow: hidden; }
    .stay:not(.block)::before { content: ''; width: 7px; height: 7px; flex: none; border-radius: 50%; background: var(--surface); }
    .stay:hover { filter: brightness(1.08); z-index: 2; } .stay.cut-left { border-top-left-radius: 0; border-bottom-left-radius: 0; } .stay.cut-left::before { display: none; } .stay.cut-right { border-top-right-radius: 0; border-bottom-right-radius: 0; }
    .CONFIRMED { background: #1b6378; color: #fff; } .CHECKED_IN { background: var(--lamp); color: #12343f; } .CHECKED_OUT { background: var(--line); color: var(--ink-2); } .PENDING { background: var(--surface); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--sea); background-image: repeating-linear-gradient(135deg, transparent 0 7px, color-mix(in srgb, var(--sea) 14%, transparent) 7px 9px); } .PENDING::before { background: var(--sea) !important; }
    .block { background: repeating-linear-gradient(135deg, var(--ink-3) 0 5px, color-mix(in srgb, var(--ink-3) 60%, var(--surface)) 5px 10px); color: #12343f; border-radius: 6px; cursor: pointer; } .block span { background: var(--surface); color: var(--ink); padding: 1px 7px; border-radius: 5px; }
    .ghosted { opacity: 0.35; }
    .owes { margin-left: auto; flex: none; width: 8px; height: 8px; border-radius: 50%; background: #e2616c; box-shadow: 0 0 0 2px #fff; }
    .preview { position: absolute; height: 34px; margin-top: 4px; border-radius: 15px 8px 8px 15px; border: 2px solid var(--ink); background: color-mix(in srgb, var(--lamp) 45%, var(--surface)); z-index: 5; } .preview span { position: absolute; left: 0; bottom: calc(100% + 6px); background: var(--night); color: #fff; font: 600 0.85rem/1.3 var(--body); padding: 6px 11px; border-radius: 9px; white-space: nowrap; } .preview.bad span { background: var(--carmine); }
    .preview.bad { border-color: var(--danger); background: var(--rose-soft); }
    .legend { display: flex; flex-wrap: wrap; gap: 8px 20px; list-style: none; padding: 0; margin: 14px 2px 0; font-size: 0.9rem; color: var(--ink-2); } .legend li { display: flex; gap: 8px; align-items: center; } .legend .owes { margin: 0 2px; } .key { width: 26px; height: 14px; border-radius: 7px 4px 4px 7px; }
    @media (max-width: 760px) { .board { --side: 84px; } .room, .corner { padding-left: 8px; } .dust { display: none; } .type span { padding-left: 8px; } }
  `,
})
export class PlanningPage {
  private api = inject(Api);
  private desk = inject(Desk);
  private body = viewChild<ElementRef<HTMLElement>>('body');
  private wide = signal(innerWidth);

  from = signal<Day>(addDays(localToday(), -3));
  days = signal(28);
  drag = signal<Drag | null>(null);
  blocking = signal<{ roomId: number | null; startDate: Day; endDate: Day; reason: string } | null>(null);
  live = live(() => this.api.get<Planning>('/planning', { from: this.from(), days: this.days() }));
  add = addDays;
  weekend = isWeekend;

  constructor() {
    addEventListener('resize', () => this.wide.set(innerWidth));
  }

  cell = computed(() => {
    const available = this.wide() - (this.wide() > 980 ? 246 + 64 : 28) - 120;
    return Math.max(this.days() > 28 ? 30 : 42, Math.floor(available / this.days()));
  });
  dates = computed(() => dayRange(this.from(), this.days()));
  month = (d: Day) => formatDay(d, 'month').split(' ')[0];

  rows = computed(() => {
    const items: { key: string; top: number; room?: PlanningRoom; type?: string }[] = [];
    let top = 0;
    const types = new Map<number, PlanningRoom[]>();
    for (const r of this.live.data()?.rooms ?? []) types.set(r.roomTypeId, [...(types.get(r.roomTypeId) ?? []), r]);
    for (const [id, rooms] of types) {
      items.push({ key: 't' + id, top, type: rooms[0].roomTypeName });
      top += HEAD;
      for (const room of rooms) {
        items.push({ key: 'r' + room.id, top, room });
        top += ROW;
      }
    }
    return { items, height: top };
  });
  private roomRows = computed(() => this.rows().items.filter((i) => i.room));
  private topOf = computed(() => new Map(this.roomRows().map((i) => [i.room!.id, i.top])));

  bars = computed<Bar[]>(() => {
    const p = this.live.data();
    if (!p) return [];
    const place = (roomId: number, start: Day, end: Day) => {
      const a = daysBetween(this.from(), start);
      const b = daysBetween(this.from(), end);
      // Stays run from the afternoon of arrival to the morning of departure.
      const left = Math.max(0, a + 0.55) * this.cell();
      const right = Math.min(this.days(), b + 0.45) * this.cell();
      return { left: left + 1, width: Math.max(8, right - left - 2), top: this.topOf().get(roomId) ?? -100, cutLeft: a < 0, cutRight: b >= this.days() };
    };
    return [
      ...p.blocks.filter((b) => this.topOf().has(b.roomId)).map((b) => ({ key: 'k' + b.id, block: b, ...place(b.roomId, b.startDate, b.endDate) })),
      ...p.bookings.filter((b) => this.topOf().has(b.roomId)).map((b) => ({ key: 'b' + b.id, booking: b, ...place(b.roomId, b.checkIn, b.checkOut) })),
    ];
  });

  tip = (b: Booking) => `${b.guestName}\n${formatDay(b.checkIn)} – ${formatDay(b.checkOut)}, ${nightsText(b.nights)}\n${label(b.status, 'status')}, ${label(b.source, 'source')}`;

  goToday() {
    this.from.set(addDays(this.live.data()?.today ?? localToday(), -3));
  }

  private cellAt(e: PointerEvent) {
    const box = this.body()!.nativeElement.getBoundingClientRect();
    const side = parseFloat(getComputedStyle(this.body()!.nativeElement).getPropertyValue('--side')) || 118;
    const y = e.clientY - box.top;
    const rows = this.roomRows();
    const found = rows.findIndex((r) => y >= r.top && y < r.top + ROW);
    return { col: Math.floor((e.clientX - box.left - side) / this.cell()), row: found >= 0 ? found : rows.findIndex((r) => r.top > y) };
  }

  down(e: PointerEvent) {
    // Fingers scroll the board; on touch screens bookings are changed from their card.
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const el = (e.target as HTMLElement).closest('.stay, .room, .type');
    const id = Number(el?.getAttribute('data-id'));
    if (el && !id) return;
    const { col, row } = this.cellAt(e);
    if (col < 0 || row < 0) return;
    const booking = id ? this.live.data()!.bookings.find((b) => b.id === id) : undefined;
    if (booking?.status === 'CHECKED_OUT') return;
    this.drag.set({ kind: booking ? 'move' : 'select', booking, startRow: row, startCol: col, row, col, moved: !booking });
    if (!booking) this.body()!.nativeElement.setPointerCapture(e.pointerId);
  }

  move(e: PointerEvent) {
    const d = this.drag();
    if (!d) return;
    const { col, row } = this.cellAt(e);
    if (row < 0 || (col === d.col && row === d.row)) return;
    if (d.kind === 'move' && !d.moved) this.body()!.nativeElement.setPointerCapture(e.pointerId);
    this.drag.set({ ...d, col, row: d.kind === 'move' ? row : d.startRow, moved: true });
  }

  private target(d: Drag) {
    const room = this.roomRows()[d.row].room!;
    if (d.kind === 'select') {
      const a = Math.min(d.startCol, d.col);
      const b = Math.max(d.startCol, d.col);
      return { room, checkIn: addDays(this.from(), a), checkOut: addDays(this.from(), b === a ? a + 1 : b) };
    }
    const shift = d.booking!.status === 'CHECKED_IN' ? 0 : d.col - d.startCol;
    return { room, checkIn: addDays(d.booking!.checkIn, shift), checkOut: addDays(d.booking!.checkOut, shift) };
  }

  preview = computed(() => {
    const d = this.drag();
    if (!d?.moved) return null;
    const x = this.target(d);
    const p = this.live.data()!;
    const bad =
      p.bookings.some((b) => b.id !== d.booking?.id && b.roomId === x.room.id && b.checkIn < x.checkOut && b.checkOut > x.checkIn) ||
      p.blocks.some((b) => b.roomId === x.room.id && b.startDate < x.checkOut && b.endDate > x.checkIn);
    const a = daysBetween(this.from(), x.checkIn) + 0.55;
    const b = daysBetween(this.from(), x.checkOut) + 0.45;
    const text = bad ? t('Ocupada') : `${x.room.number}, ${formatDay(x.checkIn)} – ${formatDay(x.checkOut)}`;
    return { ...x, bad, text, left: a * this.cell(), width: (b - a) * this.cell(), top: this.topOf().get(x.room.id)! };
  });

  async up() {
    const d = this.drag();
    const v = this.preview();
    if (!d) return;
    if (d.kind === 'select' && v && !v.bad) {
      this.drag.set(null);
      this.desk.seed.set({ roomId: v.room.id, checkIn: v.checkIn, checkOut: v.checkOut });
      return;
    }
    const b = d.booking;
    if (b && v && !v.bad && (v.room.id !== b.roomId || v.checkIn !== b.checkIn)) {
      this.justDragged = true;
      const a = await this.desk.ask({
        title: t('Mover la reserva de {0}', b.guestName),
        text: t('Pasará a la habitación {0}, del {1} al {2}.', v.room.number, formatDay(v.checkIn), formatDay(v.checkOut)) + (v.room.roomTypeName !== b.roomTypeName ? ' ' + t('Cambia a {0}, así que el precio se recalcula.', v.room.roomTypeName) : ''),
        action: t('Mover la reserva'),
      });
      if (a) await this.desk.attempt(() => this.relocate(b, v.room.id, v.checkIn, v.checkOut), t('Reserva movida'));
    } else if (d.moved && b) this.justDragged = true;
    this.drag.set(null);
    setTimeout(() => (this.justDragged = false));
  }

  private justDragged = false;

  private async relocate(b: Booking, roomId: number, checkIn: Day, checkOut: Day) {
    const full = await this.api.get<BookingDetail>(`/bookings/${b.id}`);
    await this.api.put(`/bookings/${b.id}`, { roomId, checkIn, checkOut, adults: b.adults, children: b.children, source: b.source, reprice: false, notes: full.notes, specialRequests: full.specialRequests });
  }

  openBooking(b: Booking) {
    if (!this.justDragged) this.desk.bookingId.set(b.id);
  }

  async saveBlock(k: NonNullable<ReturnType<typeof this.blocking>>) {
    if (await this.desk.attempt(() => this.api.post('/blocks', k), t('Habitación bloqueada'))) this.blocking.set(null);
  }

  async unblock(k: Block) {
    if (k.source === 'ICAL') {
      await this.desk.ask({ title: t('Vendida en otro canal'), text: t('Este bloqueo viene del calendario importado ({0}). Se quitará solo cuando desaparezca de ese canal.', k.reason), action: t('Entendido') });
      return;
    }
    const a = await this.desk.ask({ title: t('Quitar el bloqueo'), text: t('{0}, del {1} al {2}. La habitación volverá a estar a la venta.', k.reason, formatDay(k.startDate), formatDay(k.endDate)), action: t('Quitar el bloqueo') });
    if (a) await this.desk.attempt(() => this.api.delete(`/blocks/${k.id}`), t('Bloqueo quitado'));
  }
}
