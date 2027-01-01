import { Component, computed, input, output } from '@angular/core';

export interface FacadeWindow { id: number; label?: string; title?: string; lit?: boolean; dim?: boolean; mark?: 'arrive' | 'leave' | 'blocked' | null }

const W = 46; // distance between windows
const H = 66; // height of a storey
const MARGIN = 26;

/**
 * The hotel, drawn from its real floors and rooms. A lit window is the one thing the viewer should notice:
 * a free room for a visitor, a sleeping guest for reception.
 */
@Component({
  selector: 'app-facade',
  template: `
    <svg [attr.viewBox]="'0 0 ' + width() + ' ' + height()" role="group" [attr.aria-label]="name()" preserveAspectRatio="xMidYMax meet">
      <!-- roof -->
      <path class="roof" [attr.d]="'M14 52 L34 26 H' + (width() - 34) + ' L' + (width() - 14) + ' 52 Z'" />
      <rect class="trim" x="8" y="50" [attr.width]="width() - 16" height="8" rx="2" />
      <line class="mast" [attr.x1]="width() / 2" y1="2" [attr.x2]="width() / 2" y2="26" />
      <path class="flag" [attr.d]="'M' + width() / 2 + ' 3 l20 5 l-20 6 z'" />
      <!-- wall -->
      <rect class="wall" x="14" y="58" [attr.width]="width() - 28" [attr.height]="height() - 58" />
      <rect class="base" x="14" [attr.y]="height() - 74" [attr.width]="width() - 28" height="74" />
      @for (f of rows(); track f.y) {
        <rect class="ledge" x="14" [attr.y]="f.y + H - 7" [attr.width]="width() - 28" height="3" />
        @for (w of f.windows; track w.id) {
          <g class="window" [class.lit]="w.lit" [class.dim]="w.dim" [class.blocked]="w.mark === 'blocked'" [class.pick]="pickable()" [style.--i]="w.order"
            [attr.transform]="'translate(' + w.x + ' ' + (f.y + 7) + ')'" [attr.tabindex]="pickable() ? 0 : null" [attr.role]="pickable() ? 'button' : null" [attr.aria-label]="w.title"
            (click)="pickable() && pick.emit(w.id)" (keydown.enter)="pickable() && pick.emit(w.id)">
            @if (w.title) { <title>{{ w.title }}</title> }
            <rect class="hit" x="-9" y="-5" [attr.width]="W" height="62" />
            <rect class="shutter" x="-7" y="0" width="6" height="38" rx="1" />
            <rect class="shutter" x="27" y="0" width="6" height="38" rx="1" />
            <path class="pane" d="M0 38 V9 a13 9 0 0 1 26 0 V38 z" />
            <path class="bars" d="M13 1 V38 M0 19 H26" />
            <path class="rail" d="M-4 32 H30 M-4 42 H30 M-2 32 V42 M4 32 V42 M10 32 V42 M16 32 V42 M22 32 V42 M28 32 V42" />
            @if (w.mark === 'arrive') { <path class="mark in" d="M13 10 v12 M8 17 l5 5 l5 -5" /> }
            @if (w.mark === 'leave') { <path class="mark out" d="M13 22 v-12 M8 15 l5 -5 l5 5" /> }
            @if (w.label) { <text x="13" y="54" text-anchor="middle">{{ w.label }}</text> }
          </g>
        }
      }
      <!-- street level -->
      <g [attr.transform]="'translate(' + width() / 2 + ' ' + (height() - 62) + ')'">
        <rect class="sign" [attr.x]="-signWidth() / 2" y="-14" [attr.width]="signWidth()" height="21" rx="3" />
        <text class="name" y="1" text-anchor="middle" [attr.textLength]="signWidth() - 20" lengthAdjust="spacingAndGlyphs">{{ sign() }}</text>
        <path class="awning" d="M-34 9 H34 L40 25 H-40 Z" />
        <path class="stripes" d="M-20 9 L-24 25 H-12 L-10 9 Z M0 9 V25 H12 L10 9 Z M20 9 L24 25 H37 L31 9 Z" />
        <rect class="door" x="-15" y="25" width="30" height="37" />
        <path class="door-line" d="M0 25 V62" />
      </g>
      @for (x of shopWindows(); track x) {
        <rect class="shop" [attr.x]="x" [attr.y]="height() - 50" width="34" height="32" rx="2" />
        <path class="planter" [attr.d]="'M' + (x - 2) + ' ' + (height() - 12) + ' h38 v12 h-38 z'" />
        <path class="bush" [attr.d]="'M' + x + ' ' + (height() - 12) + ' a6 7 0 0 1 11 -2 a6 7 0 0 1 12 0 a6 7 0 0 1 11 2 z'" />
      }
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: 100%; }
    .roof { fill: var(--roof); } .trim { fill: var(--trim); } .wall { fill: var(--plaster); } .base { fill: var(--plaster-deep); } .ledge { fill: var(--trim); opacity: 0.75; }
    .mast { stroke: var(--trim); stroke-width: 2; } .flag { fill: var(--carmine); }
    .hit { fill: transparent; }
    .shutter { fill: var(--shutter); }
    .pane { fill: var(--glass); transition: fill 0.5s ease calc(var(--i) * 28ms); }
    .dim .pane { fill: var(--glass-off); }
    .lit .pane { fill: var(--lamp); }
    .blocked .pane { fill: var(--plaster-deep); }
    .bars { stroke: var(--trim); stroke-width: 1.6; fill: none; }
    .rail { stroke: var(--roof); stroke-width: 1.2; fill: none; opacity: 0.8; }
    .mark { stroke-width: 3; fill: none; stroke-linecap: round; stroke-linejoin: round; stroke: #fff; }
    .lit .mark { stroke: var(--night); }
    .window text { font: 600 9.5px var(--body); fill: var(--on-plaster); }
    .pick { cursor: pointer; outline: none; }
    .pick:hover .shutter, .pick:focus-visible .shutter { fill: var(--carmine); }
    .pick:focus-visible .hit { stroke: var(--night); stroke-width: 2; }
    .sign { fill: var(--night); } .name { font: 400 13px var(--display); fill: var(--lamp); }
    .awning { fill: #fff; } .stripes { fill: var(--carmine); }
    .door { fill: var(--roof); } .door-line { stroke: var(--lamp); stroke-width: 1; }
    .shop { fill: var(--lamp); opacity: 0.85; stroke: var(--trim); stroke-width: 2; }
    .planter { fill: var(--roof); } .bush { fill: #4d8060; }
    @media (prefers-reduced-motion: reduce) { .pane { transition: none; } }
  `,
})
export class Facade {
  /** Floors from bottom to top. */
  floors = input.required<FacadeWindow[][]>();
  name = input('Hotel');
  pickable = input(false);
  pick = output<number>();
  readonly W = W;
  readonly H = H;

  private columns = computed(() => Math.max(5, ...this.floors().map((f) => f.length)));
  width = computed(() => this.columns() * W + MARGIN * 2);
  height = computed(() => 62 + this.floors().length * H + 84);
  sign = computed(() => (this.name().length > 24 ? this.name().slice(0, 23) + '…' : this.name()));
  signWidth = computed(() => Math.min(this.width() - 60, this.sign().length * 7.4 + 24));
  shopWindows = computed(() => {
    const side = this.width() / 2 - 56;
    const count = Math.floor((side - 14) / 46);
    return Array.from({ length: Math.max(0, count) }, (_, i) => [30 + i * 46, this.width() - 64 - i * 46]).flat();
  });
  rows = computed(() => {
    const floors = this.floors();
    let order = 0;
    return floors.map((f, i) => {
      const left = (this.width() - f.length * W) / 2 + (W - 26) / 2;
      return { y: 62 + (floors.length - 1 - i) * H, windows: f.map((w, j) => ({ ...w, x: left + j * W, order: order++ })) };
    });
  });
}
