import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, errorText } from '../core/api';
import { T } from '../core/i18n';

interface Card { slug: string; name: string; tagline: string | null; city: string | null; coverUrl: string | null }

/** With a single hotel this page is never seen: it goes straight to it. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, T],
  template: `
    <main>
      @if (error()) { <p class="alert">{{ error() }}</p> }
      @if (hotels(); as list) {
        @if (list.length) {
          <h1>{{ 'Elige tu hotel' | t }}</h1>
          <div class="grid">@for (h of list; track h.slug) { <a [routerLink]="['/h', h.slug]">@if (h.coverUrl) { <img [src]="h.coverUrl" alt="" /> }<h2>{{ h.name }}</h2><p>{{ h.city }}</p><p class="muted">{{ h.tagline }}</p></a> }</div>
        } @else { <h1>ReservaHotel</h1><p>{{ 'Aquí aparecerá la web de tu hotel en cuanto lo configures.' | t }}</p><a class="btn primary" routerLink="/app">{{ 'Entrar a configurar' | t }}</a> }
      }
    </main>
  `,
  styles: `main { max-width: 980px; margin: auto; padding: 10dvh 24px; display: grid; gap: 24px; justify-items: start; } h1 { font-size: clamp(2.2rem, 6vw, 3.6rem); } .grid { width: 100%; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 20px; } .grid a { display: grid; gap: 4px; align-content: start; padding: 20px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: inherit; text-decoration: none; } .grid a:hover { border-color: var(--sea); } img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 12px; margin-bottom: 8px; }`,
})
export class Home {
  hotels = signal<Card[] | null>(null);
  error = signal<string | null>(null);
  constructor() {
    const router = inject(Router);
    inject(Api)
      .get<Card[]>('~/public/properties')
      .then((l) => {
        if (l.length === 1) router.navigate(['/h', l[0].slug], { replaceUrl: true });
        else this.hotels.set(l);
      })
      .catch((e) => this.error.set(errorText(e)));
  }
}
