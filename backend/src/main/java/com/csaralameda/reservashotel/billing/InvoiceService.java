package com.csaralameda.reservashotel.billing;

import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingCharge;
import com.csaralameda.reservashotel.booking.BookingNight;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.AuditService;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional
public class InvoiceService {

    public record Customer(String name, String taxId, String address) {
    }

    private final InvoiceRepository invoices;
    private final BookingRepository bookings;
    private final PropertyRepository properties;
    private final AuditService audit;

    public Invoice issue(Long propertyId, Long bookingId, Customer customer) {
        Booking b = bookings.lockOne(bookingId, propertyId).orElseThrow(() -> ApiException.notFound("Booking"));
        Property p = properties.lockById(propertyId).orElseThrow();
        if (invoices.existsActive(bookingId)) {
            throw ApiException.conflict("invoiced", "This booking already has an invoice");
        }
        if (b.total().signum() <= 0) {
            throw ApiException.conflict("nothing_to_invoice", "The booking has no amount to invoice");
        }
        Invoice i = new Invoice();
        i.setBookingId(bookingId);
        i.setIssuerName(p.getLegalName() == null || p.getLegalName().isBlank() ? p.getName() : p.getLegalName());
        i.setIssuerTaxId(p.getTaxId());
        i.setIssuerAddress(join(p.getAddress(), p.getCity(), p.getCountry()));
        Guest g = b.getGuest();
        i.setCustomerName(blank(customer.name()) ? g.fullName() : customer.name().trim());
        i.setCustomerTaxId(blank(customer.taxId()) ? Objects.requireNonNullElse(g.getTaxId(), g.getDocumentNumber() == null ? "" : g.getDocumentNumber()) : customer.taxId().trim());
        i.setCustomerAddress(blank(customer.address()) ? join(g.getAddress(), g.getCity(), g.getCountry()) : customer.address().trim());
        i.setCurrency(p.getCurrency());
        i.setTaxName(p.getTaxName());
        i.setTaxRate(p.getTaxRate());
        i.setLines(lines(b));
        i.setTotal(b.total());
        i.setNetAmount(i.getTotal().multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(100).add(p.getTaxRate()), 2, RoundingMode.HALF_UP));
        i.setTaxAmount(i.getTotal().subtract(i.getNetAmount()));
        return save(i, p, Invoice.Kind.INVOICE);
    }

    /** Reverses the whole invoice, which leaves the booking editable again. */
    public Invoice credit(Long propertyId, Long invoiceId) {
        Property p = properties.lockById(propertyId).orElseThrow();
        Invoice o = invoices.findByIdAndPropertyId(invoiceId, propertyId).orElseThrow(() -> ApiException.notFound("Invoice"));
        if (o.getKind() == Invoice.Kind.CREDIT_NOTE || invoices.existsByRectifiesId(invoiceId)) {
            throw ApiException.conflict("already_credited", "This invoice has already been reversed");
        }
        Invoice c = new Invoice();
        c.setBookingId(o.getBookingId());
        c.setRectifies(o);
        c.setIssuerName(o.getIssuerName());
        c.setIssuerTaxId(o.getIssuerTaxId());
        c.setIssuerAddress(o.getIssuerAddress());
        c.setCustomerName(o.getCustomerName());
        c.setCustomerTaxId(o.getCustomerTaxId());
        c.setCustomerAddress(o.getCustomerAddress());
        c.setCurrency(o.getCurrency());
        c.setTaxName(o.getTaxName());
        c.setTaxRate(o.getTaxRate());
        c.setLines(new ArrayList<>(o.getLines().stream()
                .map(l -> new InvoiceLine(l.description(), l.quantity(), l.unitPrice().negate(), l.amount().negate())).toList()));
        c.setTotal(o.getTotal().negate());
        c.setNetAmount(o.getNetAmount().negate());
        c.setTaxAmount(o.getTaxAmount().negate());
        return save(c, p, Invoice.Kind.CREDIT_NOTE);
    }

    private Invoice save(Invoice i, Property p, Invoice.Kind kind) {
        i.setPropertyId(p.getId());
        i.setKind(kind);
        i.setIssuedOn(p.today());
        i.setFiscalYear(i.getIssuedOn().getYear());
        i.setSequence(invoices.lastSequence(p.getId(), kind, i.getFiscalYear()) + 1);
        i.setNumber("%s%s%d-%04d".formatted(p.getInvoicePrefix(), kind == Invoice.Kind.CREDIT_NOTE ? "R" : "", i.getFiscalYear(), i.getSequence()));
        invoices.saveAndFlush(i);
        audit.record(p.getId(), "BOOKING", i.getBookingId(), kind == Invoice.Kind.INVOICE ? "INVOICED" : "CREDITED", i.getNumber());
        return i;
    }

    private static List<InvoiceLine> lines(Booking b) {
        boolean en = "en".equals(b.getLanguage());
        List<InvoiceLine> lines = new ArrayList<>();
        if (!b.getStatus().voided()) {
            // Consecutive nights at the same price share a line.
            List<BookingNight> nights = b.getNights();
            for (int from = 0, to; from < nights.size(); from = to) {
                BigDecimal price = nights.get(from).price();
                to = from + 1;
                while (to < nights.size() && nights.get(to).price().compareTo(price) == 0) {
                    to++;
                }
                lines.add(new InvoiceLine("%s %s %s, %s %s %s".formatted(en ? "Room" : "Habitación", b.getRoom().getNumber(),
                        b.getRoom().getRoomType().getName(), nights.get(from).night(), en ? "to" : "a", nights.get(to - 1).night().plusDays(1)),
                        to - from, price, price.multiply(BigDecimal.valueOf(to - from))));
            }
        }
        for (BookingCharge c : b.getCharges()) {
            lines.add(new InvoiceLine(c.getDescription(), c.getQuantity(), c.getUnitPrice(), c.getAmount()));
        }
        return lines;
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String join(String... parts) {
        return Stream.of(parts).filter(s -> !blank(s)).collect(Collectors.joining(", "));
    }
}
