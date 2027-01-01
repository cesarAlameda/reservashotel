import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, firstValueFrom, from, switchMap, throwError } from 'rxjs';
import { Property, User } from './models';

interface SessionResponse { accessToken: string; user: User }

/** The access token lives only in memory. The refresh token is an HttpOnly cookie this code cannot read. */
@Injectable({ providedIn: 'root' })
export class Session {
  private http = inject(HttpClient);
  private refreshing: Promise<boolean> | null = null;

  token: string | null = null;
  readonly user = signal<User | null>(null);
  readonly properties = signal<Property[]>([]);
  readonly propertyId = signal<number | null>(null);
  readonly property = computed(() => this.properties().find((p) => p.id === this.propertyId()) ?? null);
  readonly isAdmin = computed(() => this.user()?.role === 'ADMIN');
  readonly isManager = computed(() => this.isAdmin() || this.user()?.role === 'MANAGER');
  readonly isDesk = computed(() => this.isManager() || this.user()?.role === 'RECEPTIONIST');

  async login(email: string, password: string) {
    await this.open(await firstValueFrom(this.http.post<SessionResponse>('/api/v1/auth/login', { email, password })));
  }

  async changePassword(current: string, next: string) {
    const s = await firstValueFrom(this.http.put<SessionResponse>('/api/v1/auth/password', { current, next }));
    this.token = s.accessToken;
  }

  /** Concurrent callers share one request because each refresh token works only once. */
  refresh(): Promise<boolean> {
    return (this.refreshing ??= firstValueFrom(this.http.post<SessionResponse>('/api/v1/auth/refresh', null))
      .then(async (s) => {
        if (this.user()) this.token = s.accessToken;
        else await this.open(s);
        return true;
      })
      .catch(() => {
        this.clear();
        return false;
      })
      .finally(() => (this.refreshing = null)));
  }

  async logout() {
    await firstValueFrom(this.http.post('/api/v1/auth/logout', null)).catch(() => null);
    this.clear();
  }

  async loadProperties() {
    const list = await firstValueFrom(this.http.get<Property[]>('/api/v1/properties'));
    this.properties.set(list);
    const saved = Number(localStorage.getItem('rh.property'));
    if (!list.some((p) => p.id === this.propertyId())) {
      this.propertyId.set((list.find((p) => p.id === saved) ?? list[0])?.id ?? null);
    }
  }

  select(id: number) {
    localStorage.setItem('rh.property', String(id));
    this.propertyId.set(id);
  }

  private async open(s: SessionResponse) {
    this.token = s.accessToken;
    await this.loadProperties();
    this.user.set(s.user);
  }

  private clear() {
    this.token = null;
    this.user.set(null);
    this.properties.set([]);
    this.propertyId.set(null);
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/') || req.url.startsWith('/api/v1/public/') || /\/auth\/(login|refresh|logout)$/.test(req.url)) return next(req);
  const session = inject(Session);
  const router = inject(Router);
  const send = () => next(session.token ? req.clone({ setHeaders: { Authorization: `Bearer ${session.token}` } }) : req);
  return send().pipe(
    catchError((e: HttpErrorResponse) => {
      // Without a session open() is still running inside refresh(); waiting for it here would never end.
      if (e.status !== 401 || !session.user()) return throwError(() => e);
      return from(session.refresh()).pipe(
        switchMap((ok) => {
          if (ok) return send();
          router.navigate(['/login']);
          return throwError(() => e);
        }),
      );
    }),
  );
};

export const signedInGuard: CanActivateFn = async (_, state) => {
  const session = inject(Session);
  const router = inject(Router);
  return session.user() || (await session.refresh()) ? true : router.createUrlTree(['/login'], { queryParams: { next: state.url } });
};

export const roleGuard =
  (level: 'desk' | 'manager' | 'admin'): CanActivateFn =>
  () => {
    const s = inject(Session);
    const allowed = level === 'admin' ? s.isAdmin() : level === 'manager' ? s.isManager() : s.isDesk();
    return allowed || inject(Router).createUrlTree([s.isDesk() ? '/app' : '/app/limpieza']);
  };
