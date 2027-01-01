import { Component, computed, input } from '@angular/core';

const walls = [
  ['#bcd3cf', '#a5c1bc', '#b5323e'],
  ['#ecc3b8', '#dfaea1', '#1d6f86'],
  ['#9fc3cf', '#88b1bf', '#e0a22e'],
  ['#e9d3a0', '#dbc187', '#12343f'],
];

/** Stands in for the photo of a room until the hotel uploads one. */
@Component({
  selector: 'app-room-art',
  template: `
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="200" [attr.fill]="c()[0]" />
      <rect y="150" width="320" height="50" fill="#8a5b45" />
      <path d="M0 162 H320 M0 177 H320" stroke="#774c39" stroke-width="1.5" />
      <rect y="145" width="320" height="6" fill="#fff" opacity=".75" />
      <g transform="translate(200 22)">
        <rect width="92" height="98" rx="46" fill="#fff" />
        <clipPath [attr.id]="'v' + index()"><path d="M8 98 V46 a38 38 0 0 1 76 0 V98 z" /></clipPath>
        <g [attr.clip-path]="'url(#v' + index() + ')'">
          <rect width="92" height="98" fill="#cfe6ea" />
          @if (index() >= 2) {
            <rect y="58" width="92" height="40" fill="#2a7f95" />
            <path d="M0 70 h20 M40 78 h28 M14 88 h22" stroke="#fff" stroke-width="2" opacity=".6" />
            @if (index() === 3) { <path d="M52 58 l3 -32 h8 l3 32 z" fill="#fff" /><path d="M54 38 h10 l1 8 h-12z" fill="#b5323e" /><rect x="55" y="18" width="8" height="8" fill="#f7bf45" /> }
            @else { <path d="M30 60 l14 -26 v26 z" fill="#fff" /><path d="M24 62 h28 l-5 7 h-18 z" fill="#b5323e" /> }
          } @else if (index() === 1) {
            <path d="M0 98 V60 h22 V44 h26 v22 h18 V52 h26 V98 z" fill="#e9a6a0" /><path d="M28 54 h6 v8 h-6z M40 54 h4 v8 h-4z M8 70 h6 v8 h-6z M72 62 h6 v8 h-6z" fill="#12343f" />
          } @else {
            <circle cx="34" cy="62" r="24" fill="#5b8d68" /><circle cx="62" cy="54" r="22" fill="#4d8060" /><path d="M46 98 V60" stroke="#774c39" stroke-width="5" /><g fill="#f7bf45"><circle cx="28" cy="56" r="4" /><circle cx="44" cy="70" r="4" /><circle cx="64" cy="48" r="4" /><circle cx="70" cy="66" r="4" /></g>
          }
        </g>
        <path d="M46 8 V98 M8 58 H84" stroke="#fff" stroke-width="3" />
        <rect x="-6" y="96" width="104" height="7" rx="2" fill="#fff" />
      </g>
      <rect x="22" y="66" [attr.width]="bed() + 12" height="70" rx="12" [attr.fill]="c()[2]" />
      <rect x="28" y="100" [attr.width]="bed()" height="56" rx="8" fill="#fff" />
      <rect x="28" y="122" [attr.width]="bed()" height="38" rx="4" [attr.fill]="c()[1]" />
      <rect x="28" y="118" [attr.width]="bed()" height="10" fill="#f6faf9" />
      <rect x="36" y="92" [attr.width]="wide() ? 46 : bed() - 16" height="20" rx="8" fill="#f6faf9" stroke="#d9e4e7" />
      @if (wide()) { <rect [attr.x]="bed() - 26" y="92" width="46" height="20" rx="8" fill="#f6faf9" stroke="#d9e4e7" /> }
      <path [attr.d]="'M32 160 v12 M' + (bed() + 22) + ' 160 v12'" stroke="#573526" stroke-width="5" stroke-linecap="round" />
      <g [attr.transform]="'translate(' + (bed() + 42) + ' 0)'">
        <rect y="128" width="26" height="30" rx="2" fill="#573526" /><path d="M13 128 v-14" stroke="#12343f" stroke-width="2.5" /><path d="M5 114 l4 -16 h8 l4 16 z" fill="#f7bf45" /><circle cx="13" cy="112" r="24" fill="#f7bf45" opacity=".22" />
      </g>
    </svg>
  `,
  styles: `:host { display: block; overflow: hidden; } svg { width: 100%; height: 100%; display: block; }`,
})
export class RoomArt {
  position = input(0);
  index = computed(() => this.position() % 4);
  c = computed(() => walls[this.index()]);
  wide = computed(() => this.index() > 0);
  bed = computed(() => [72, 112, 118, 122][this.index()]);
}
