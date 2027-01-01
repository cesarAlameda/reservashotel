import { Injectable, inject } from '@angular/core';
import { Api, errorCode } from '../core/api';
import { Session } from '../core/auth';
import { daysBetween, localToday, nightsText } from '../core/dates';
import { Desk } from '../core/desk';
import { t } from '../core/i18n';
import { Booking } from '../core/models';
import { money } from '../core/money';

/** Front desk actions, shared by every screen that lists bookings. */
@Injectable({ providedIn: 'root' })
export class BookingActions {
  private api = inject(Api);
  private desk = inject(Desk);
  private session = inject(Session);

  private money = (v: number) => money(v, this.session.property()!.currency);

  confirm(b: Booking) {
    return this.desk.attempt(() => this.api.post(`/bookings/${b.id}/confirm`), t('Reserva confirmada'));
  }

  checkIn(b: Booking) {
    return this.desk.attempt(() => this.api.post(`/bookings/${b.id}/check-in`), t('Check-in hecho: habitación {0}', b.roomNumber));
  }

  async checkOut(b: Booking) {
    const early = Math.max(0, daysBetween(localToday(), b.checkOut));
    let chargeUnused = true;
    if (early > 0) {
      const a = await this.desk.ask({
        title: t('Salida anticipada'),
        text: t('Quedan {0} sin utilizar. La habitación volverá a estar a la venta.', nightsText(early)),
        checkLabel: t('Cobrar igualmente las noches que no va a usar'),
        checked: true,
        action: t('Hacer el check-out'),
      });
      if (!a) return;
      chargeUnused = a.checked;
    }
    const send = (allowBalance: boolean) => this.api.post(`/bookings/${b.id}/check-out`, { chargeUnused, allowBalance });
    try {
      await send(false);
    } catch (e) {
      if (errorCode(e) !== 'balance_due') {
        await this.desk.attempt(() => Promise.reject(e));
        return;
      }
      const a = await this.desk.ask({
        title: t('Hay saldo sin cuadrar'),
        text: t('La reserva tiene un saldo de {0}. Puede abrirla para cobrarlo o permitir la salida con saldo.', this.money(b.balance)),
        action: t('Dejar salir con saldo'),
      });
      if (!a) return this.desk.bookingId.set(b.id);
      if (!(await this.desk.attempt(() => send(true)))) return;
    }
    this.desk.touch();
    this.desk.say(t('Check-out hecho: habitación {0}', b.roomNumber));
  }

  async cancel(b: Booking, noShow = false) {
    const a = await this.desk.ask({
      title: noShow ? t('Marcar como no presentado') : t('Cancelar la reserva'),
      text: t('La habitación {0} quedará libre y se quitarán los cargos de la reserva de {1}.', b.roomNumber, b.guestName),
      amountLabel: noShow ? t('Cargo por no presentarse, si lo hay') : t('Gastos de cancelación, si los hay'),
      action: noShow ? t('Marcar como no presentado') : t('Cancelar la reserva'),
      danger: true,
    });
    if (a) await this.desk.attempt(() => this.api.post(`/bookings/${b.id}/${noShow ? 'no-show' : 'cancel'}`, { fee: a.amount }), noShow ? t('Marcada como no presentado') : t('Reserva cancelada'));
  }
}
