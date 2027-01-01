package com.csaralameda.reservashotel.notification;

import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.config.AppProperties;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;

import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.time.format.FormatStyle;
import java.util.Currency;
import java.util.Locale;

/** Emails the guest once the change is committed. A mail failure never undoes a booking. */
@Slf4j
@Component
@RequiredArgsConstructor
public class BookingMailer {

    private final BookingRepository bookings;
    private final PropertyRepository properties;
    private final JavaMailSender mail;
    private final AppProperties props;

    @Async
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public void on(BookingNotification event) {
        if (!props.mailEnabled()) {
            return;
        }
        Booking b = bookings.findById(event.bookingId()).orElse(null);
        if (b == null || b.getGuest().getEmail() == null) {
            return;
        }
        Property p = properties.findById(b.getPropertyId()).orElseThrow();
        try {
            MimeMessage message = mail.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(props.mailFrom(), p.getName());
            if (p.getEmail() != null) {
                helper.setReplyTo(p.getEmail());
            }
            helper.setTo(b.getGuest().getEmail());
            helper.setSubject(subject(event.kind(), b) + " · " + p.getName());
            helper.setText(body(event.kind(), b, p), true);
            mail.send(message);
        } catch (Exception e) {
            log.error("Could not email booking {}", b.getCode(), e);
        }
    }

    private static String subject(BookingNotification.Kind kind, Booking b) {
        boolean en = en(b);
        return switch (kind) {
            case RECEIVED -> en ? "We have received your request" : "Hemos recibido tu solicitud";
            case CONFIRMED -> en ? "Your booking is confirmed" : "Tu reserva está confirmada";
            case CANCELLED -> en ? "Your booking is cancelled" : "Tu reserva está cancelada";
        };
    }

    private String body(BookingNotification.Kind kind, Booking b, Property p) {
        boolean en = en(b);
        Locale locale = en ? Locale.UK : Locale.of("es", "ES");
        DateTimeFormatter date = DateTimeFormatter.ofLocalizedDate(FormatStyle.FULL).withLocale(locale);
        NumberFormat money = NumberFormat.getCurrencyInstance(locale);
        money.setCurrency(Currency.getInstance(p.getCurrency()));
        String rows = row(en ? "Booking code" : "Código de reserva", b.getCode())
                + row(en ? "Arrival" : "Llegada", b.getCheckIn().format(date) + ", " + p.getCheckInTime())
                + row(en ? "Departure" : "Salida", b.getCheckOut().format(date) + ", " + p.getCheckOutTime())
                + row(en ? "Room" : "Habitación", b.getRoom().getRoomType().getName())
                + row("Total", money.format(b.total()));
        // Only the booking website has a page where guests see their booking.
        String link = !p.isOnlineBooking() ? "" : "<p style=\"margin:28px 0 0\"><a href=\"" + esc(props.publicUrl() + "/h/" + p.getSlug() + "/reserva")
                + "\" style=\"background:#1c1a17;color:#faf9f6;padding:12px 20px;text-decoration:none\">" + (en ? "View booking" : "Ver reserva") + "</a></p>";
        return """
                <div style="background:#faf9f6;padding:32px 16px;font-family:Helvetica,Arial,sans-serif;color:#1c1a17">
                <div style="max-width:520px;margin:auto;border:1px solid #1c1a17">
                <div style="border-bottom:1px solid #1c1a17;padding:20px 28px;font:20px Georgia,serif">%s</div>
                <div style="padding:24px 28px"><h1 style="font:24px Georgia,serif;margin:0 0 8px">%s</h1>
                <p style="margin:0 0 20px">%s</p>
                <table style="width:100%%;border-collapse:collapse;font-size:15px">%s</table>
                %s
                <p style="margin:28px 0 0;font-size:13px;color:#5f5a52">%s</p></div></div></div>
                """.formatted(esc(p.getName()), subject(kind, b), esc((en ? "Hello, " : "Hola, ") + b.getGuest().getFirstName()), rows, link, esc(contact(p)));
    }

    private static String row(String label, String value) {
        return "<tr><td style=\"padding:8px 0;border-top:1px solid #cfcbc4;color:#5f5a52\">" + label + "</td><td style=\"padding:8px 0;border-top:1px solid #cfcbc4;text-align:right;font-family:Courier New,monospace\">" + esc(value) + "</td></tr>";
    }

    private static String contact(Property p) {
        return String.join(", ", java.util.stream.Stream.of(p.getAddress(), p.getCity(), p.getPhone(), p.getEmail()).filter(s -> s != null && !s.isBlank()).toList());
    }

    private static boolean en(Booking b) {
        return "en".equals(b.getLanguage());
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s);
    }
}
