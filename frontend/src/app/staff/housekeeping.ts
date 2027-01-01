import { Component, computed, inject } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { T } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { live } from '../core/live';
import { Cleaning, CleaningRoom } from '../core/models';
import { Icon } from '../ui/icon';

/** Priority: a guest is arriving, then a room that empties today, then the rest. */
const rank = (r: CleaningRoom) => (r.arrivesToday ? 0 : r.leavesToday ? 1 : r.occupied ? 2 : 3);

@Component({
  selector: 'app-housekeeping',
  imports: [T, LabelPipe, Icon],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Limpieza' | t }}</h1><p>{{ 'Primero las habitaciones a las que llega alguien hoy.' | t }}</p></div></header>
      @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
      @if (live.data()) {
        <div class="board">
          @for (c of columns(); track c.status) {
            <section class="{{ c.status }}">
              <h2>{{ c.status | label: 'cleaning' }} <span class="num">{{ c.rooms.length }}</span></h2>
              @for (r of c.rooms; track r.id) {
                <article>
                  <div class="between"><span class="tag">{{ r.number }}</span><span class="small muted ellipsis">{{ r.roomTypeName }}</span></div>
                  <p class="why">@if (r.arrivesToday) { <b>{{ 'Llega alguien hoy' | t }}</b> } @if (r.leavesToday) { <span>{{ 'Sale hoy' | t }}</span> } @else if (r.occupied) { <span>{{ 'Ocupada' | t }}</span> } @else if (!r.arrivesToday) { <span class="muted">{{ 'Vacía' | t }}</span> }</p>
                  @if (r.notes) { <p class="small">{{ r.notes }}</p> }
                  <div class="row">
                    @switch (c.status) {
                      @case ('DIRTY') { <button class="btn small primary grow" (click)="set(r, 'CLEANING')">{{ 'Empezar' | t }}</button><button class="btn small" (click)="set(r, 'CLEAN')">{{ 'Ya está limpia' | t }}</button> }
                      @case ('CLEANING') { <button class="btn small primary grow" (click)="set(r, 'CLEAN')"><app-icon name="check" [size]="16" />{{ 'Terminada' | t }}</button> }
                      @default { <button class="btn small" (click)="set(r, 'DIRTY')">{{ 'Marcar como sucia' | t }}</button> }
                    }
                  </div>
                </article>
              } @empty { <p class="muted none">{{ 'Ninguna' | t }}</p> }
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .board { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.7fr); gap: 18px; align-items: start; }
    section { display: grid; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 16px; padding: 16px; } section h2 { display: flex; justify-content: space-between; padding-bottom: 4px; } section h2 span { color: var(--ink-2); }
    .DIRTY { border-top: 5px solid var(--carmine); } .CLEANING { border-top: 5px solid var(--lamp); } .CLEAN { border-top: 5px solid var(--good); }
    article { background: var(--sunken); border-radius: 12px; padding: 12px 14px; display: grid; gap: 10px; } .why { display: flex; gap: 12px; flex-wrap: wrap; } .none { padding: 8px 2px; }
    .CLEAN { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); } .CLEAN h2, .CLEAN .none { grid-column: 1 / -1; }
    @media (max-width: 900px) { .board { grid-template-columns: 1fr; } .btn.small { min-height: 46px; } }
  `,
})
export class HousekeepingPage {
  private api = inject(Api);
  private desk = inject(Desk);
  live = live(() => this.api.get<CleaningRoom[]>('/housekeeping'));
  columns = computed(() =>
    (['DIRTY', 'CLEANING', 'CLEAN'] as Cleaning[]).map((status) => ({ status, rooms: (this.live.data() ?? []).filter((r) => r.housekeeping === status).sort((a, b) => rank(a) - rank(b) || a.number.localeCompare(b.number, undefined, { numeric: true })) })),
  );
  set(r: CleaningRoom, status: Cleaning) {
    return this.desk.attempt(() => this.api.patch(`/rooms/${r.id}/housekeeping`, { status }));
  }
}
