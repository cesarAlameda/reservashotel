import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Session } from '../core/auth';
import { Desk } from '../core/desk';
import { T, lang, switchLang, t } from '../core/i18n';
import { LabelPipe } from '../core/labels';
import { theme, toggleTheme } from '../core/theme';
import { Icon } from '../ui/icon';
import { AskDialog } from './ask-dialog';
import { BookingDrawer } from './booking-drawer';
import { BookingForm } from './booking-form';
import { PasswordDialog } from './password-dialog';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, Icon, T, LabelPipe, AskDialog, BookingDrawer, BookingForm, PasswordDialog],
  template: `
    <div class="bar">
      <button class="icon-btn" (click)="menu.set(!menu())" [attr.aria-label]="'Menú' | t" [attr.aria-expanded]="menu()"><app-icon name="menu" /></button>
      <span class="brand">{{ session.property()?.name }}</span>
      @if (session.isDesk() && session.propertyId()) { <button class="icon-btn" (click)="desk.seed.set({})" [attr.aria-label]="'Nueva reserva' | t"><app-icon name="plus" /></button> }
    </div>
    @if (menu()) { <div class="veil" (click)="menu.set(false)"></div> }
    <aside [class.open]="menu()">
      <div class="brand">{{ session.property()?.name ?? 'ReservaHotel' }}</div>
      @if (session.properties().length > 1) {
        <select [ngModel]="session.propertyId()" (ngModelChange)="session.select($event)" [attr.aria-label]="'Hotel' | t">
          @for (p of session.properties(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
        </select>
      }
      @if (session.isDesk() && session.propertyId()) { <button class="btn primary" (click)="desk.seed.set({})">{{ 'Nueva reserva' | t }}</button> }
      <nav>
        @for (group of nav(); track $index) {
          <div>
            @for (i of group; track i.path) {
              <a [routerLink]="i.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: i.path === '/app' }">{{ i.label }}</a>
            }
          </div>
        }
      </nav>
      <footer>
        <div class="who"><strong class="ellipsis">{{ session.user()?.fullName }}</strong><span>{{ session.user()!.role | label: 'role' }}</span></div>
        <div class="tools">
          <button class="link" (click)="password.set(true)">{{ 'Cambiar contraseña' | t }}</button>
          <button class="link" (click)="switchLang()">{{ lang === 'es' ? 'English' : 'Español' }}</button>
          <button class="link" (click)="toggleTheme()">{{ (theme() === 'dark' ? 'Turno de día' : 'Turno de noche') | t }}</button>
          <button class="link" (click)="logout()">{{ 'Cerrar sesión' | t }}</button>
        </div>
      </footer>
    </aside>
    <main>
      @if (session.propertyId()) { <router-outlet /> }
      @else if (session.isAdmin()) {
        <div class="empty"><h1>{{ 'Registrar el primer hotel' | t }}</h1><p>{{ 'Indique los datos del hotel. Después podrá añadir las habitaciones y las tarifas.' | t }}</p><router-outlet /></div>
      } @else {
        <div class="empty"><h1>{{ 'Sin hotel asignado' | t }}</h1><p>{{ 'Solicite a administración el acceso a un hotel.' | t }}</p></div>
      }
    </main>
    @if (desk.bookingId(); as id) { <app-booking-drawer [id]="id" /> }
    @if (desk.seed(); as seed) { <app-booking-form [seed]="seed" /> }
    @if (password()) { <app-password-dialog (closed)="password.set(false)" /> }
    @if (desk.question(); as q) { <app-ask-dialog [q]="q" /> }
  `,
  styles: `
    :host { display: grid; grid-template-columns: 212px minmax(0, 1fr); min-height: 100dvh; }
    aside { position: sticky; top: 0; height: 100dvh; display: flex; flex-direction: column; gap: 16px; padding: 28px 0 16px; border-right: 1px solid var(--ink); background: var(--bone); overflow-y: auto; }
    .brand { font: 400 1.3rem/1.2 var(--display); }
    aside > :is(.brand, select, .btn) { margin: 0 20px; } aside > select { width: auto; }
    nav { flex: 1; } nav div { border-top: 1px solid var(--rule); padding: 8px 0; } nav div:first-child { border-top-color: var(--ink); }
    nav a { display: block; padding: 6px 20px; text-decoration: none; font-weight: 500; }
    nav a:hover { background: var(--stone); } nav a.on { background: var(--ink); color: var(--bone); }
    footer { border-top: 1px solid var(--ink); padding: 12px 20px 0; display: grid; gap: 12px; font-size: 0.8rem; }
    .who { display: grid; } .who span { color: var(--ink-2); }
    .tools { display: grid; gap: 6px; justify-items: start; } .tools .link { font-size: 0.8rem; font-weight: 450; }
    .bar { display: none; }
    main { min-width: 0; }
    main > .empty { padding: 28px 32px; } main > .empty h1 { color: var(--ink); }
    @media (max-width: 980px) {
      :host { display: block; }
      .bar { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; padding: 4px 8px; background: var(--bone); border-bottom: 1px solid var(--ink); } .bar .icon-btn { color: var(--ink); } .bar .brand { font-size: 1.1rem; }
      aside { position: fixed; z-index: 31; inset: 0 auto 0 0; width: 264px; transform: translateX(-102%); transition: transform 0.16s ease-out; visibility: hidden; } nav a { padding: 10px 20px; } .tools { gap: 14px; }
      aside.open { transform: none; visibility: visible; }
      .veil { position: fixed; inset: 0; z-index: 30; background: rgb(28 26 23 / 0.45); }
    }
  `,
})
export class Shell {
  session = inject(Session);
  desk = inject(Desk);
  private router = inject(Router);
  menu = signal(false);
  password = signal(false);
  theme = theme;
  toggleTheme = toggleTheme;
  lang = lang;
  switchLang = switchLang;

  nav = computed(() => {
    const s = this.session;
    const cleaning = { path: '/app/limpieza', label: t('Limpieza') };
    if (!s.isDesk()) return [[cleaning]];
    const groups = [
      [
        { path: '/app', label: t('Hoy') },
        { path: '/app/planning', label: t('Planning') },
        { path: '/app/reservas', label: t('Reservas') },
        { path: '/app/huespedes', label: t('Huéspedes') },
        cleaning,
        { path: '/app/facturas', label: t('Facturas') },
      ],
    ];
    if (s.isManager())
      groups.push(
        [
          { path: '/app/tarifas', label: t('Tarifas') },
          { path: '/app/informes', label: t('Informes') },
        ],
        [
          { path: '/app/habitaciones', label: t('Habitaciones') },
          { path: '/app/entradas', label: t('Entrada de reservas') },
          { path: '/app/extras', label: t('Extras') },
          { path: '/app/ajustes', label: t('Ajustes') },
          ...(s.isAdmin() ? [{ path: '/app/usuarios', label: t('Usuarios') }] : []),
        ],
      );
    return groups;
  });

  constructor() {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.menu.set(false));
    if (!this.session.propertyId() && this.session.isAdmin()) this.router.navigateByUrl('/app/ajustes');
  }

  async logout() {
    await this.session.logout();
    this.router.navigateByUrl('/login');
  }
}
