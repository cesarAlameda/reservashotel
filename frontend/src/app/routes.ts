import { Routes } from '@angular/router';
import { roleGuard, signedInGuard } from './core/auth';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./site/home').then((m) => m.Home) },
  { path: 'h/:slug', loadComponent: () => import('./site/hotel').then((m) => m.Hotel) },
  { path: 'h/:slug/reserva', loadComponent: () => import('./site/manage').then((m) => m.Manage) },
  { path: 'login', loadComponent: () => import('./staff/login').then((m) => m.Login) },
  {
    path: 'app',
    canActivate: [signedInGuard],
    loadComponent: () => import('./staff/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', canActivate: [roleGuard('desk')], loadComponent: () => import('./staff/dashboard').then((m) => m.DashboardPage) },
      { path: 'planning', canActivate: [roleGuard('desk')], loadComponent: () => import('./staff/planning').then((m) => m.PlanningPage) },
      { path: 'reservas', canActivate: [roleGuard('desk')], loadComponent: () => import('./staff/bookings').then((m) => m.BookingsPage) },
      { path: 'huespedes', canActivate: [roleGuard('desk')], loadComponent: () => import('./staff/guests').then((m) => m.GuestsPage) },
      { path: 'limpieza', loadComponent: () => import('./staff/housekeeping').then((m) => m.HousekeepingPage) },
      { path: 'facturas', canActivate: [roleGuard('desk')], loadComponent: () => import('./staff/invoices').then((m) => m.InvoicesPage) },
      { path: 'entradas', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/intake').then((m) => m.IntakePage) },
      { path: 'tarifas', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/rates').then((m) => m.RatesPage) },
      { path: 'informes', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/reports').then((m) => m.ReportsPage) },
      { path: 'habitaciones', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/rooms').then((m) => m.RoomsPage) },
      { path: 'extras', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/extras').then((m) => m.ExtrasPage) },
      { path: 'ajustes', canActivate: [roleGuard('manager')], loadComponent: () => import('./staff/settings').then((m) => m.SettingsPage) },
      { path: 'usuarios', canActivate: [roleGuard('admin')], loadComponent: () => import('./staff/users').then((m) => m.UsersPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
