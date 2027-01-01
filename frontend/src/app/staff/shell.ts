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
      @if (session.isDesk()) { <button class="icon-btn" (click)="desk.seed.set({})" [attr.aria-label]="'Nueva reserva' | t"><app-icon name="plus" /></button> }
    </div>
    @if (menu()) { <div class="veil" (click)="menu.set(false)"></div> }
    <aside [class.open]="menu()">
      <div class="brand">{{ session.property()?.name ?? 'ReservaHotel' }}</div>
      @if (session.properties().length > 1) {
        <select [ngModel]="session.propertyId()" (ngModelChange)="session.select($event)" [attr.aria-label]="'Hotel' | t">
          @for (p of session.properties(); track p.id) { <option [ngValue]="p.id">{{ p.name }}</option> }
        </select>
      }
      @if (session.isDesk()) { <button class="btn lamp" (click)="desk.seed.set({})"><app-icon name="plus" />{{ 'Nueva reserva' | t }}</button> }
      <nav>
        @for (group of nav(); track $index) {
          <div>
            @for (i of group; track i.path) {
              <a [routerLink]="i.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: i.path === '/app' }"><app-icon [name]="i.icon" />{{ i.label }}</a>
            }
          </div>
        }
      </nav>
      <footer>
        <div class="who"><strong class="ellipsis">{{ session.user()?.fullName }}</strong><span>{{ session.user()!.role | label: 'role' }}</span></div>
        <div class="row tools">
          <button class="icon-btn" (click)="toggleTheme()" [attr.aria-label]="'Cambiar entre claro y oscuro' | t"><app-icon [name]="theme() === 'dark' ? 'sun' : 'moon'" /></button>
          <button class="icon-btn lang" (click)="switchLang()" [attr.aria-label]="'Cambiar idioma' | t">{{ lang === 'es' ? 'EN' : 'ES' }}</button>
          <button class="icon-btn" (click)="password.set(true)" [attr.aria-label]="'Cambiar contraseña' | t"><app-icon name="lock" /></button>
          <button class="icon-btn" (click)="logout()" [attr.aria-label]="'Cerrar sesión' | t"><app-icon name="logout" /></button>
        </div>
      </footer>
    </aside>
    <main>
      @if (session.propertyId()) { <router-outlet /> }
      @else if (session.isAdmin()) {
        <div class="empty"><h1>{{ 'Crea tu primer hotel' | t }}</h1><p>{{ 'Empieza por los datos del hotel. Después añadirás las habitaciones y las tarifas.' | t }}</p><router-outlet /></div>
      } @else {
        <div class="empty"><h1>{{ 'No tienes ningún hotel asignado' | t }}</h1><p>{{ 'Pide a administración que te dé acceso a un hotel.' | t }}</p></div>
      }
    </main>
    @if (desk.bookingId(); as id) { <app-booking-drawer [id]="id" /> }
    @if (desk.seed(); as seed) { <app-booking-form [seed]="seed" /> }
    @if (password()) { <app-password-dialog (closed)="password.set(false)" /> }
    @if (desk.question(); as q) { <app-ask-dialog [q]="q" /> }
  `,
  styles: `
    :host { display: grid; grid-template-columns: 246px minmax(0, 1fr); min-height: 100dvh; }
    aside { position: sticky; top: 0; height: 100dvh; display: flex; flex-direction: column; gap: 18px; padding: 24px 14px 14px; background: var(--night); color: #dbe8eb; overflow-y: auto; }
    .brand { font: 400 1.35rem/1.2 var(--display); color: #fff; padding: 0 10px; }
    aside select { background: #1b4553; border-color: #2b5b6a; color: #fff; }
    nav { display: grid; gap: 14px; flex: 1; align-content: start; }
    nav div { display: grid; gap: 2px; }
    nav div + div { border-top: 1px solid #24505e; padding-top: 14px; }
    nav a { display: flex; align-items: center; gap: 12px; padding: 9px 12px; border-radius: 10px; color: #c3d6db; text-decoration: none; font-weight: 550; }
    nav a:hover { background: #1b4553; color: #fff; }
    nav a.on { background: #1f4e5d; color: #fff; }
    nav a.on app-icon { color: var(--lamp); }
    footer { border-top: 1px solid #24505e; padding-top: 12px; display: grid; gap: 6px; }
    .who { display: grid; padding: 0 10px; font-size: 0.9rem; } .who span { color: #9db9c1; }
    .tools { gap: 2px; } .tools .icon-btn { color: #b9ced4; } .tools .icon-btn:hover { background: #1b4553; color: #fff; } .lang { font: 650 0.85rem var(--body); }
    .bar { display: none; }
    main { min-width: 0; }
    main > .empty { padding-top: 8dvh; }
    @media (max-width: 980px) {
      :host { display: block; }
      .bar { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; background: var(--night); } .bar .icon-btn { color: #fff; } .bar .icon-btn:hover { background: #1b4553; } .bar .brand { font-size: 1.15rem; }
      aside { position: fixed; z-index: 31; inset: 0 auto 0 0; width: 264px; transform: translateX(-102%); transition: transform 0.2s ease-out; visibility: hidden; }
      aside.open { transform: none; visibility: visible; }
      .veil { position: fixed; inset: 0; z-index: 30; background: rgb(8 30 38 / 0.5); }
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
    const cleaning = { path: '/app/limpieza', icon: 'broom', label: t('Limpieza') };
    if (!s.isDesk()) return [[cleaning]];
    const groups = [
      [
        { path: '/app', icon: 'home', label: t('Hoy') },
        { path: '/app/planning', icon: 'planning', label: t('Planning') },
        { path: '/app/reservas', icon: 'list', label: t('Reservas') },
        { path: '/app/huespedes', icon: 'users', label: t('Huéspedes') },
        cleaning,
        { path: '/app/facturas', icon: 'receipt', label: t('Facturas') },
      ],
    ];
    if (s.isManager())
      groups.push(
        [
          { path: '/app/tarifas', icon: 'tag', label: t('Tarifas') },
          { path: '/app/informes', icon: 'chart', label: t('Informes') },
        ],
        [
          { path: '/app/habitaciones', icon: 'key', label: t('Habitaciones') },
          { path: '/app/extras', icon: 'coffee', label: t('Extras') },
          { path: '/app/ajustes', icon: 'settings', label: t('Ajustes') },
          ...(s.isAdmin() ? [{ path: '/app/usuarios', icon: 'shield', label: t('Usuarios') }] : []),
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
