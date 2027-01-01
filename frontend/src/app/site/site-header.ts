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
  styles: `:host { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 22px clamp(18px, 5vw, 72px); color: #fff; } .name { font: 400 1.35rem var(--display); color: inherit; text-decoration: none; } nav { display: flex; gap: 22px; align-items: center; } nav a, nav button { color: #dbe8eb; background: none; border: 0; padding: 6px 0; font: 550 0.95rem var(--body); text-decoration: none; } nav a:hover, nav button:hover { color: var(--lamp); }`,
})
export class SiteHeader {
  site = input.required<Site>();
  lang = lang;
  switchLang = switchLang;
}
