import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from './auth';
import { t } from './i18n';

type Query = Record<string, string | number | boolean | string[] | null | undefined>;

@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  private session = inject(Session);

  /** Paths starting with '/' belong to the open hotel; '~/' is the root of the API. */
  private url(path: string) {
    return path.startsWith('~') ? '/api/v1' + path.slice(1) : `/api/v1/properties/${this.session.propertyId()}${path}`;
  }

  get<T>(path: string, query: Query = {}): Promise<T> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) if (v !== null && v !== undefined && v !== '') params = params.set(k, Array.isArray(v) ? v.join(',') : v);
    return firstValueFrom(this.http.get<T>(this.url(path), { params }));
  }
  post<T>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url(path), body));
  }
  put<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(this.url(path), body));
  }
  patch<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(this.url(path), body));
  }
  delete<T>(path: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(this.url(path)));
  }
  /** Saves when the record has an id, creates it otherwise. */
  save<T>(path: string, id: number | null | undefined, body: unknown): Promise<T> {
    return id ? this.put<T>(`${path}/${id}`, body) : this.post<T>(path, body);
  }
  async upload(file: File): Promise<string> {
    const form = new FormData();
    form.append('file', file);
    return (await this.post<{ url: string }>('/media', form)).url;
  }
  /** Files need the bearer token, so they cannot be plain links. */
  async open(path: string, download?: string) {
    const tab = download ? null : window.open('', '_blank');
    try {
      const blob = await firstValueFrom(this.http.get(this.url(path), { responseType: 'blob' }));
      const url = URL.createObjectURL(blob);
      if (tab) tab.location.href = url;
      else {
        const a = document.createElement('a');
        a.href = url;
        a.download = download ?? 'file';
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      throw e;
    }
  }
}

const messages: Record<string, () => string> = {
  bad_credentials: () => t('El correo o la contraseña no son correctos.'),
  too_many_requests: () => t('Demasiados intentos. Espera unos minutos y vuelve a probar.'),
  forbidden: () => t('Tu usuario no tiene permiso para hacer esto.'),
  room_unavailable: () => t('No quedan habitaciones libres para esas fechas. Prueba con otras fechas u otra habitación.'),
  not_sellable: () => t('Estas fechas no cumplen la estancia mínima o están cerradas a la venta.'),
  invalid_dates: () => t('La fecha de fin debe ser posterior a la de inicio.'),
  past_date: () => t('La fecha de llegada ya ha pasado.'),
  too_far: () => t('Las reservas solo están abiertas para los próximos 18 meses.'),
  stay_too_long: () => t('La estancia es demasiado larga.'),
  over_capacity: () => t('No cabe tanta gente en ese tipo de habitación.'),
  too_early: () => t('Todavía no es la fecha de llegada. Cambia antes las fechas de la reserva.'),
  stay_over: () => t('Las fechas de la estancia ya han pasado.'),
  room_occupied: () => t('El huésped anterior aún no ha hecho la salida de esta habitación.'),
  balance_due: () => t('Queda importe pendiente. Cóbralo o permite la salida con saldo.'),
  invoiced: () => t('La reserva está facturada. Emite una rectificativa antes de cambiarla.'),
  nothing_to_invoice: () => t('La reserva no tiene importe que facturar.'),
  already_credited: () => t('Esta factura ya está rectificada.'),
  refund_too_high: () => t('No puedes devolver más de lo cobrado.'),
  cancel_closed: () => t('Ya no se puede cancelar en línea. Ponte en contacto con el hotel.'),
  duplicate: () => t('Ya existe otro registro con ese valor.'),
  in_use: () => t('Está en uso y no se puede eliminar. Puedes desactivarlo.'),
  stale: () => t('Otra persona ha cambiado este registro. Vuelve a abrirlo.'),
  active_bookings: () => t('El huésped todavía tiene reservas activas.'),
  last_admin: () => t('Debe quedar al menos un administrador activo.'),
  wrong_password: () => t('La contraseña actual no es correcta.'),
  password_required: () => t('Un usuario nuevo necesita una contraseña.'),
  invalid_image: () => t('Sube una imagen JPEG, PNG o WebP de hasta 5 MB.'),
  already_arrived: () => t('La fecha de llegada no se puede cambiar después del check-in.'),
  closed: () => t('La reserva está cerrada y no se puede cambiar.'),
  invalid_locale: () => t('La zona horaria o la moneda no existen.'),
  validation: () => t('Revisa los campos del formulario: hay datos que no son válidos.'),
  not_found: () => t('No se ha encontrado.'),
};

export function errorCode(e: unknown): string | undefined {
  return e instanceof HttpErrorResponse ? e.error?.code : undefined;
}

export function errorText(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return t('No hay conexión con el servidor. Comprueba la red y vuelve a intentarlo.');
    const known = messages[e.error?.code];
    if (known) return known();
    if (e.status === 413) return messages['invalid_image']();
    if (e.error?.detail && e.status < 500) return e.error.detail;
  }
  return t('El servidor no ha podido completar la operación. Vuelve a intentarlo.');
}
