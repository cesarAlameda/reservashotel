import { signal } from '@angular/core';

type Theme = 'light' | 'dark';

const stored = localStorage.getItem('rh.theme') as Theme | null;
export const theme = signal<Theme>(stored ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

export function applyTheme() {
  document.documentElement.dataset['theme'] = theme();
}

export function toggleTheme() {
  theme.set(theme() === 'dark' ? 'light' : 'dark');
  localStorage.setItem('rh.theme', theme());
  applyTheme();
}
