import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { T, lang, switchLang } from '../core/i18n';
import { Site } from '../core/models';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, T],
  template: `
    <a class="name" [routerLink]="['/h', site().slug]">{{ site().name }}</a>
    <nav><a [routerLink]="['/h', site().slug, 'reserva']">{{ 'Mi reserva' | t }}</a><button (click)="switchLang()" [attr.aria-label]="'Cambiar idioma' | t">{{ lang === 'es' ? 'English' : 'Español' }}</button></nav>
  `,
  styles: `
    :host { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 16px clamp(16px, 5vw, 72px); border-bottom: 1px solid var(--ink); } .name { font: 400 1.3rem var(--display); text-decoration: none; } nav { display: flex; gap: 20px; align-items: center; } nav a, nav button { color: inherit; background: none; border: 0; padding: 6px 0; font: 500 0.875rem var(--body); text-decoration: underline; text-decoration-color: var(--ink-3); text-underline-offset: 3px; }
  `,
})
export class SiteHeader {
  site = input.required<Site>();
  lang = lang;
  switchLang = switchLang;
}
