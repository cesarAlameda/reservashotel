import { Component, computed, inject } from '@angular/core';
import { Api } from '../core/api';
import { Desk } from '../core/desk';
import { T } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { live } from '../core/live';
import { Cleaning, CleaningRoom } from '../core/models';

/** Priority: a guest is arriving, then a room that empties today, then the rest. */
const rank = (r: CleaningRoom) => (r.arrivesToday ? 0 : r.leavesToday ? 1 : r.occupied ? 2 : 3);

@Component({
  selector: 'app-housekeeping',
  imports: [T, LabelPipe],
  template: `
    <div class="page">
      <header class="page-head"><div><h1>{{ 'Limpieza' | t }}</h1><p>{{ 'Primero, las habitaciones con llegada hoy.' | t }}</p></div></header>
      @if (live.error()) { <p class="alert">{{ live.error() }}</p> }
      @if (live.data()) {
        <div class="board">
          @for (c of columns(); track c.status) {
            <section [class]="c.status">
              <h2>{{ c.status | label: 'cleaning' }} <span class="num">{{ c.rooms.length }}</span></h2>
              @for (r of c.rooms; track r.id) {
                <article>
                  <div class="between"><span class="tag">{{ r.number }}</span><span class="small muted ellipsis">{{ r.roomTypeName }}</span></div>
                  <p class="why">@if (r.arrivesToday) { <b>{{ 'Llegada hoy' | t }}</b> } @if (r.leavesToday) { <span>{{ 'Sale hoy' | t }}</span> } @else if (r.occupied) { <span>{{ 'Ocupada' | t }}</span> } @else if (!r.arrivesToday) { <span class="muted">{{ 'Vacía' | t }}</span> }</p>
                  @if (r.notes) { <p class="small">{{ r.notes }}</p> }
                  <div class="row">
                    @switch (c.status) {
                      @case ('DIRTY') { <button class="btn small primary grow" (click)="set(r, 'CLEANING')">{{ 'Empezar' | t }}</button><button class="btn small" (click)="set(r, 'CLEAN')">{{ 'Marcar limpia' | t }}</button> }
                      @case ('CLEANING') { <button class="btn small primary grow" (click)="set(r, 'CLEAN')">{{ 'Terminada' | t }}</button> }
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
    .board { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.7fr); gap: 32px; align-items: start; }
    section { display: grid; } section h2 { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--ink); padding-bottom: 8px; }
    article { border-bottom: 1px solid var(--rule); padding: 12px 0; display: grid; gap: 8px; } .why { display: flex; gap: 12px; flex-wrap: wrap; } .why b { color: var(--terra); } .none { padding: 12px 0; }
    .CLEAN { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); column-gap: 24px; } .CLEAN h2, .CLEAN .none { grid-column: 1 / -1; }
    @media (max-width: 900px) { .board { grid-template-columns: minmax(0, 1fr); } .btn.small { min-height: 46px; } }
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
