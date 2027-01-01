import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { errorText } from '../core/api';
import { Session } from '../core/auth';
import { DayPipe, localToday } from '../core/dates';
import { T } from '../core/i18n';

@Component({
  selector: 'app-login',
  imports: [FormsModule, DayPipe, T],
  template: `
    <main>
      <section class="cover"><p>ReservaHotel</p><p class="code">{{ today | day: 'long' }}</p></section>
      <section class="side">
        <form (ngSubmit)="enter()" #f="ngForm">
          <h1>{{ 'Acceso al registro' | t }}</h1>
          <p class="muted">{{ 'Use la cuenta facilitada por la dirección del hotel.' | t }}</p>
          <label class="field">{{ 'Correo' | t }}<input name="email" type="email" [(ngModel)]="email" required autocomplete="username" autofocus /></label>
          <label class="field">{{ 'Contraseña' | t }}<input name="password" type="password" [(ngModel)]="password" required autocomplete="current-password" /></label>
          @if (error()) { <p class="alert" role="alert">{{ error() }}</p> }
          <button class="btn primary" [disabled]="busy() || f.invalid">{{ (busy() ? 'Entrando…' : 'Entrar') | t }}</button>
        </form>
      </section>
    </main>
  `,
  styles: `
    main { min-height: 100dvh; display: grid; grid-template-columns: 5fr 7fr; }
    .cover { background: var(--head); color: #f2efe9; padding: 40px; display: flex; flex-direction: column; justify-content: space-between; } .cover p:first-child { font: 400 clamp(2rem, 4vw, 3.2rem)/1.1 var(--display); } .cover .code { border-top: 1px solid #5f5a52; padding-top: 12px; }
    .side { display: grid; align-content: center; padding: 40px clamp(24px, 9vw, 140px); }
    form { display: grid; gap: 20px; width: min(360px, 100%); } form p { margin-top: -12px; } form .alert { margin: 0; } .btn { min-height: 44px; }
    @media (max-width: 820px) { main { grid-template-columns: 1fr; grid-template-rows: auto 1fr; } .cover { padding: 24px; gap: 32px; } .side { align-content: start; padding: 32px 24px; } }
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
  today = localToday();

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
