import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Api, errorText } from '../core/api';
import { T } from '../core/i18n';

interface Card { slug: string; name: string; tagline: string | null; city: string | null; coverUrl: string | null }

/** Only for several hotels with the booking website on. Without it, this address opens the staff app. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, T],
  template: `
    <main>
      @if (error()) { <p class="alert">{{ error() }}</p> }
      @if (hotels(); as list) {
          <h1>{{ 'Seleccionar hotel' | t }}</h1>
          <div class="grid">@for (h of list; track h.slug) { <a [routerLink]="['/h', h.slug]">@if (h.coverUrl) { <img [src]="h.coverUrl" alt="" /> }<h2>{{ h.name }}</h2><p>{{ h.city }}</p><p class="muted">{{ h.tagline }}</p></a> }</div>
      }
    </main>
  `,
  styles: `
    main { max-width: 980px; margin: auto; padding: 48px 24px; display: grid; gap: 20px; } .grid { border-top: 1px solid var(--ink); } .grid a { display: grid; gap: 4px; padding: 16px 0; border-bottom: 1px solid var(--rule); text-decoration: none; } .grid a:hover h2 { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 4px; } img { width: 100%; max-width: 420px; aspect-ratio: 3 / 2; object-fit: cover; margin-bottom: 8px; }
  `,
})
export class Home {
  hotels = signal<Card[] | null>(null);
  error = signal<string | null>(null);
  constructor() {
    const router = inject(Router);
    inject(Api)
      .get<Card[]>('~/public/properties')
      .then((l) => {
        if (!l.length) router.navigateByUrl('/app', { replaceUrl: true });
        else if (l.length === 1) router.navigate(['/h', l[0].slug], { replaceUrl: true });
        else this.hotels.set(l);
      })
      .catch((e) => this.error.set(errorText(e)));
  }
}
