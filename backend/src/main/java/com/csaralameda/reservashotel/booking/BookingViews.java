package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.common.AuditEvent;
import com.csaralameda.reservashotel.guest.Guest;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class BookingViews {

    public record BookingSummary(Long id, String code, Long guestId, String guestName, boolean vip, Long roomId, String roomNumber,
                                 String roomTypeName, LocalDate checkIn, LocalDate checkOut, int nights, int adults, int children,
                                 BookingStatus status, BookingSource source, String externalRef, boolean incomplete,
                                 BigDecimal total, BigDecimal balance) {

        public static BookingSummary of(Booking b) {
            return new BookingSummary(b.getId(), b.getCode(), b.getGuest().getId(), b.getGuest().fullName(), b.getGuest().isVip(),
                    b.getRoom().getId(), b.getRoom().getNumber(), b.getRoom().getRoomType().getName(), b.getCheckIn(), b.getCheckOut(),
                    b.nightCount(), b.getAdults(), b.getChildren(), b.getStatus(), b.getSource(),
                    b.getExternalRef(), b.isIncomplete(), b.total(), b.balance());
        }
    }

    public record ChargeView(Long id, String description, int quantity, BigDecimal unitPrice, BigDecimal amount, Instant createdAt) {
        static ChargeView of(BookingCharge c) {
            return new ChargeView(c.getId(), c.getDescription(), c.getQuantity(), c.getUnitPrice(), c.getAmount(), c.getCreatedAt());
        }
    }

    public record PaymentView(Long id, BigDecimal amount, Payment.Method method, String reference, String createdBy, Instant createdAt) {
        static PaymentView of(Payment p) {
            return new PaymentView(p.getId(), p.getAmount(), p.getMethod(), p.getReference(), p.getCreatedBy(), p.getCreatedAt());
        }
    }

    public record HistoryView(String action, String detail, String actor, Instant createdAt) {
        static HistoryView of(AuditEvent e) {
            return new HistoryView(e.getAction(), e.getDetail(), e.getActor(), e.getCreatedAt());
        }
    }

    public record InvoiceRef(Long id, String number, String kind, BigDecimal total, LocalDate issuedOn) {
    }

    public record BookingDetail(BookingSummary summary, Guest guest, Long roomTypeId, String housekeeping, String notes, String specialRequests,
                                BigDecimal roomTotal, BigDecimal paid, List<BookingNight> nightPrices, List<ChargeView> charges,
                                List<PaymentView> payments, List<InvoiceRef> invoices, List<HistoryView> history,
                                Instant createdAt, Instant checkedInAt, Instant checkedOutAt) {
    }

    private BookingViews() {
    }
}
