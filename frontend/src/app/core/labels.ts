import { Pipe, PipeTransform } from '@angular/core';
import { t } from './i18n';

const labels: Record<string, Record<string, string>> = {
  status: {
    PENDING: t('Pendiente'), CONFIRMED: t('Confirmada'), CHECKED_IN: t('Check-in'), CHECKED_OUT: t('Finalizada'), CANCELLED: t('Cancelada'), NO_SHOW: t('No presentado'),
  },
  source: {
    DIRECT: t('Directa'), WEBSITE: t('Web propia'), PHONE: t('Teléfono'), WALK_IN: t('Sin reserva previa'), BOOKING_COM: 'Booking.com', EXPEDIA: 'Expedia', AIRBNB: 'Airbnb',
    AGENCY: t('Agencia'), OTHER: t('Otro'),
  },
  cleaning: { CLEAN: t('Limpia'), DIRTY: t('Sucia'), CLEANING: t('Limpiando') },
  mode: {
    PER_STAY: t('por estancia'), PER_NIGHT: t('por noche'), PER_PERSON: t('por persona'), PER_PERSON_NIGHT: t('por persona y noche'),
  },
  method: { CARD: t('Tarjeta'), CASH: t('Efectivo'), TRANSFER: t('Transferencia'), ONLINE: t('Pago en línea'), OTHER: t('Otro') },
  role: { ADMIN: t('Administración'), MANAGER: t('Gerencia'), RECEPTIONIST: t('Recepción'), HOUSEKEEPING: t('Limpieza') },
  room: { FREE: t('Libre'), ARRIVING: t('Llega hoy'), OCCUPIED: t('Ocupada'), LEAVING: t('Salida pend.'), BLOCKED: t('Mantenimiento') },
  outcome: { CREATED: t('Nueva'), UPDATED: t('Cambia'), UNCHANGED: t('Ya estaba'), CANCELLED: t('Se cancela'), SKIPPED: t('Cancelada en origen'), REJECTED: t('No entra') },
  history: {
    CREATED: t('Reserva creada'), UPDATED: t('Datos modificados'), MOVED: t('Cambio de fechas o habitación'), CONFIRMED: t('Reserva confirmada'), COMPLETED: t('Datos completados'), CHECKED_IN: t('Check-in'),
    CHECKED_OUT: t('Check-out'), CANCELLED: t('Reserva cancelada'), NO_SHOW: t('No presentado'), CHARGE_ADDED: t('Cargo añadido'), CHARGE_REMOVED: t('Cargo eliminado'),
    PAYMENT: t('Cobro'), REFUND: t('Devolución'), INVOICED: t('Factura emitida'), CREDITED: t('Rectificativa emitida'),
  },
};

export const options = (group: string) => Object.entries(labels[group]).map(([value, label]) => ({ value, label }));
export const label = (value: string, group: string) => labels[group][value] ?? value;

@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(value: string, group: string) {
    return label(value, group);
  }
}
