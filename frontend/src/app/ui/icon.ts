import { Component, input } from '@angular/core';

const paths: Record<string, string> = {
  home: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
  calendar: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5',
  planning: 'M3 5h10M7 12h12M4 19h9M3 2v20',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  broom: 'M19 3l-7 7M8 9l7 7M9.5 10.5L4 14l-1 7 7-1 3.5-5.5M7 17l-1.5 1.5',
  receipt: 'M5 2v20l3-2 2 2 2-2 2 2 2-2 3 2V2l-3 2-2-2-2 2-2-2-2 2zM9 9h6M9 14h6',
  tag: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  key: 'M8 20a5 5 0 1 0 0-10 5 5 0 0 0 0 10M11.6 11.4L20 3M16.5 6.5l3 3M8 15h.01',
  coffee: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2.5 2.5 0 0 1 0 5h-2M7 2v3M11 2v3M15 2v3',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z',
  inbox: 'M12 3v9M8 8.5l4 4 4-4M4 13v7h16v-7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  x: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5.5 5.5L20 7',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20.5 20.5L16 16',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5',
  logout: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  edit: 'M4 20h4L20 8l-4-4L4 16z',
  star: 'M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3 7.6 14 3 9.6l6.3-.8z',
  sync: 'M20 11a8 8 0 0 0-14-4.5L3 9M3 4v5h5M4 13a8 8 0 0 0 14 4.5l3-2.5M21 20v-5h-5',
  copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
  download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  menu: 'M4 7h16M4 12h16M4 17h16',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  bed: 'M3 19v-9M3 16h18v3M21 16v-2a4 4 0 0 0-4-4H3M7 7.5h.01',
  image: 'M3 4h18v16H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M21 16l-5-5L5 20',
};

@Component({
  selector: 'app-icon',
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path [attr.d]="paths[name()]" />
  </svg>`,
  styles: `:host { display: inline-flex; flex: none; }`,
})
export class Icon {
  name = input.required<string>();
  size = input(18);
  paths = paths;
}
