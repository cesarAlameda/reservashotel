import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorText } from '../core/api';
import { Session } from '../core/auth';
import { T } from '../core/i18n';
import { Facade, FacadeWindow } from '../ui/facade';

@Component({
  selector: 'app-login',
  imports: [FormsModule, Facade, T, RouterLink],
  template: `
    <main>
      <section class="scene" aria-hidden="true">
        <div class="moon"></div>
        <app-facade [floors]="floors" name="ReservaHotel" />
      </section>
      <section class="side">
        <form (ngSubmit)="enter()" #f="ngForm">
          <h1>{{ 'Buenas, recepción' | t }}</h1>
          <p class="muted">{{ 'Entra con la cuenta que te dio la dirección del hotel.' | t }}</p>
          <label class="field">{{ 'Correo' | t }}<input name="email" type="email" [(ngModel)]="email" required autocomplete="username" autofocus /></label>
          <label class="field">{{ 'Contraseña' | t }}<input name="password" type="password" [(ngModel)]="password" required autocomplete="current-password" /></label>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          <button class="btn primary" [disabled]="busy() || f.invalid">{{ (busy() ? 'Entrando…' : 'Entrar') | t }}</button>
          <a routerLink="/" class="small">{{ 'Ir a la web del hotel' | t }}</a>
        </form>
      </section>
    </main>
  `,
  styles: `
    main { min-height: 100dvh; display: grid; grid-template-columns: 1.15fr 1fr; }
    .scene { position: relative; background: var(--night); display: flex; align-items: flex-end; justify-content: center; overflow: hidden; }
    .scene::after { content: ''; position: absolute; inset: auto 0 0; height: 16px; background: #0a1e25; }
    .scene app-facade { width: min(78%, 520px); height: min(84dvh, 640px); margin-bottom: 14px; }
    .moon { position: absolute; top: 9%; left: 11%; width: 74px; height: 74px; border-radius: 50%; box-shadow: inset -18px -8px 0 0 #fdf0cb; }
    .side { display: grid; place-items: center; padding: 32px; background: var(--surface); }
    form { display: grid; gap: 18px; width: min(360px, 100%); }
    h1 { font-size: 2.3rem; }
    @media (max-width: 820px) { main { grid-template-columns: 1fr; grid-template-rows: 34dvh 1fr; } .scene app-facade { height: 31dvh; } .moon { width: 46px; height: 46px; box-shadow: inset -12px -5px 0 0 #fdf0cb; } .side { place-items: start center; } }
  `,
})
export class Login {
  private session = inject(Session);
  private router = inject(Router);
  next = input<string>();
  email = '';
  password = '';
  error = signal<string | null>(null);
  busy = signal(false);
  floors: FacadeWindow[][] = [[0, 1, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 1, 0, 0, 1], [0, 1, 0, 1]].map((f, i) => f.map((on, j) => ({ id: i * 10 + j, lit: !!on })));

  async enter() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.session.login(this.email, this.password);
      const next = this.next();
      await this.router.navigateByUrl(next?.startsWith('/app') ? next : '/app');
    } catch (e) {
      this.error.set(errorText(e));
    } finally {
      this.busy.set(false);
    }
  }
}
