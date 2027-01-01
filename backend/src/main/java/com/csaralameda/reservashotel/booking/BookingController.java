package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.billing.InvoiceRepository;
import com.csaralameda.reservashotel.booking.BookingViews.*;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.AuditService;
import com.csaralameda.reservashotel.common.PageResponse;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.guest.GuestController;
import com.csaralameda.reservashotel.guest.GuestRepository;
import com.csaralameda.reservashotel.guest.GuestRequest;
import jakarta.persistence.criteria.Predicate;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.hibernate.Hibernate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}")
@PreAuthorize(Access.FRONT_DESK)
@RequiredArgsConstructor
@Transactional
public class BookingController {

    public record CreateRequest(
            Long roomTypeId, Long roomId, Long guestId, @Valid GuestRequest guest,
            @NotNull LocalDate checkIn, @NotNull LocalDate checkOut,
            @Min(1) @Max(50) int adults, @Min(0) @Max(50) int children,
            @NotNull BookingSource source, boolean pending, List<Long> extraIds,
            @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal nightlyPrice,
            @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal roomTotal, @Size(max = 80) String externalRef,
            @Size(max = 1000) String specialRequests, @Size(max = 1000) String notes, String language) {
    }

    public record CompleteRequest(
            @NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 120) String lastName, @Email @Size(max = 160) String email,
            @Size(max = 40) String phone, @Min(1) @Max(50) int adults, @Min(0) @Max(50) int children,
            @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal roomTotal, @Size(max = 80) String externalRef) {
    }

    public record UpdateRequest(
            @NotNull Long roomId, @NotNull LocalDate checkIn, @NotNull LocalDate checkOut,
            @Min(1) @Max(50) int adults, @Min(0) @Max(50) int children, @NotNull BookingSource source,
            @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal nightlyPrice, boolean reprice, @Size(max = 80) String externalRef,
            @Size(max = 1000) String specialRequests, @Size(max = 1000) String notes) {
    }

    public record CheckOutRequest(boolean chargeUnused, boolean allowBalance) {
    }

    public record DropRequest(@PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal fee) {
    }

    public record ChargeRequest(Long extraId, @Size(max = 160) String description, @Min(1) @Max(1000) Integer quantity,
                                @Digits(integer = 8, fraction = 2) BigDecimal unitPrice) {
    }

    public record PaymentRequest(@NotNull @Digits(integer = 8, fraction = 2) BigDecimal amount, @NotNull Payment.Method method,
                                 @Size(max = 120) String reference) {
    }

    private final BookingService service;
    private final BookingRepository bookings;
    private final AvailabilityService availability;
    private final GuestRepository guests;
    private final InvoiceRepository invoices;
    private final AuditService audit;

    @GetMapping("/availability")
    @Transactional(readOnly = true)
    public List<AvailabilityService.Offer> availability(@PathVariable Long propertyId, @RequestParam LocalDate checkIn,
                                                        @RequestParam LocalDate checkOut, @RequestParam(defaultValue = "1") int people) {
        return availability.search(propertyId, checkIn, checkOut, people);
    }

    @GetMapping("/bookings")
    @Transactional(readOnly = true)
    public PageResponse<BookingSummary> list(@PathVariable Long propertyId, @RequestParam(defaultValue = "") String q,
                                             @RequestParam(required = false) List<BookingStatus> status,
                                             @RequestParam(required = false) BookingSource source, @RequestParam(defaultValue = "false") boolean incomplete,
                                             @RequestParam(required = false) LocalDate from, @RequestParam(required = false) LocalDate to,
                                             @RequestParam(defaultValue = "0") int page) {
        Specification<Booking> spec = (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            where.add(cb.equal(root.get("propertyId"), propertyId));
            if (status != null && !status.isEmpty()) {
                where.add(root.get("status").in(status));
            }
            if (source != null) {
                where.add(cb.equal(root.get("source"), source));
            }
            if (incomplete) {
                where.add(cb.isTrue(root.get("incomplete")));
                where.add(cb.not(root.get("status").in(BookingStatus.CANCELLED, BookingStatus.NO_SHOW)));
            }
            if (from != null) {
                where.add(cb.greaterThan(root.get("checkOut"), from));
            }
            if (to != null) {
                where.add(cb.lessThanOrEqualTo(root.get("checkIn"), to));
            }
            if (!q.isBlank()) {
                String pattern = GuestController.likePattern(q);
                var guest = root.join("guest");
                where.add(cb.or(
                        cb.like(cb.lower(root.get("code")), pattern, '!'),
                        cb.like(cb.lower(root.get("externalRef")), pattern, '!'),
                        cb.like(cb.lower(cb.concat(cb.concat(guest.get("firstName"), " "), guest.get("lastName"))), pattern, '!'),
                        cb.like(cb.lower(guest.get("email")), pattern, '!'),
                        cb.like(cb.lower(root.join("room").get("number")), pattern, '!')));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
        Sort sort = Sort.by(Sort.Order.desc("checkIn"), Sort.Order.desc("id"));
        return PageResponse.of(bookings.findAll(spec, PageRequest.of(Math.max(page, 0), 25, sort)), BookingSummary::of);
    }

    @PostMapping("/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    public BookingDetail create(@PathVariable Long propertyId, @Valid @RequestBody CreateRequest r) {
        if (r.roomId() == null && r.roomTypeId() == null) {
            throw ApiException.badRequest("room_required", "Choose a room or a room type");
        }
        Guest guest;
        if (r.guestId() != null) {
            guest = guests.findByIdAndPropertyId(r.guestId(), propertyId).filter(g -> !g.isAnonymized())
                    .orElseThrow(() -> ApiException.notFound("Guest"));
        } else if (r.guest() != null) {
            guest = new Guest();
            guest.setPropertyId(propertyId);
            r.guest().applyTo(guest);
        } else {
            throw ApiException.badRequest("guest_required", "Choose a guest or enter a new one");
        }
        return detail(service.create(propertyId, new BookingService.NewBooking(r.roomTypeId(), r.roomId(), guest, r.checkIn(), r.checkOut(),
                r.adults(), r.children(), r.pending() ? BookingStatus.PENDING : BookingStatus.CONFIRMED, r.source(), r.extraIds(),
                r.nightlyPrice(), r.roomTotal(), r.specialRequests(), r.notes(), r.language(),
                new BookingService.Origin(blankToNull(r.externalRef()), false, null, null), false, true)));
    }

    @GetMapping("/bookings/{id}")
    @Transactional(readOnly = true)
    public BookingDetail get(@PathVariable Long propertyId, @PathVariable Long id) {
        return detail(service.find(propertyId, id));
    }

    @PutMapping("/bookings/{id}")
    public BookingDetail update(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody UpdateRequest r) {
        // Left out means untouched; an empty text removes it.
        String ref = r.externalRef() == null ? service.find(propertyId, id).getExternalRef() : blankToNull(r.externalRef());
        return detail(service.update(propertyId, id, new BookingService.Change(r.roomId(), r.checkIn(), r.checkOut(), r.adults(), r.children(),
                r.source(), ref, r.nightlyPrice(), null, r.reprice(), r.specialRequests(), r.notes())));
    }

    @PostMapping("/bookings/{id}/complete")
    public BookingDetail complete(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody CompleteRequest r) {
        return detail(service.complete(propertyId, id, new BookingService.Completion(r.firstName(), r.lastName(), blankToNull(r.email()),
                blankToNull(r.phone()), r.adults(), r.children(), r.roomTotal(), blankToNull(r.externalRef()))));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    @PostMapping("/bookings/{id}/confirm")
    public BookingDetail confirm(@PathVariable Long propertyId, @PathVariable Long id) {
        return detail(service.confirm(propertyId, id));
    }

    @PostMapping("/bookings/{id}/check-in")
    public BookingDetail checkIn(@PathVariable Long propertyId, @PathVariable Long id) {
        return detail(service.checkIn(propertyId, id));
    }

    @PostMapping("/bookings/{id}/check-out")
    public BookingDetail checkOut(@PathVariable Long propertyId, @PathVariable Long id, @RequestBody CheckOutRequest r) {
        return detail(service.checkOut(propertyId, id, r.chargeUnused(), r.allowBalance()));
    }

    @PostMapping("/bookings/{id}/cancel")
    public BookingDetail cancel(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody DropRequest r) {
        return detail(service.cancel(propertyId, id, r.fee()));
    }

    @PostMapping("/bookings/{id}/no-show")
    public BookingDetail noShow(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody DropRequest r) {
        return detail(service.noShow(propertyId, id, r.fee()));
    }

    @PostMapping("/bookings/{id}/charges")
    public BookingDetail addCharge(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody ChargeRequest r) {
        if (r.extraId() != null) {
            return detail(service.addExtra(propertyId, id, r.extraId(), r.quantity()));
        }
        if (r.description() == null || r.description().isBlank() || r.unitPrice() == null) {
            throw ApiException.badRequest("charge_incomplete", "A charge needs a description and a price");
        }
        return detail(service.addCustomCharge(propertyId, id, r.description(), r.quantity() == null ? 1 : r.quantity(), r.unitPrice()));
    }

    @DeleteMapping("/bookings/{id}/charges/{chargeId}")
    public BookingDetail removeCharge(@PathVariable Long propertyId, @PathVariable Long id, @PathVariable Long chargeId) {
        return detail(service.removeCharge(propertyId, id, chargeId));
    }

    @PostMapping("/bookings/{id}/payments")
    public BookingDetail pay(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody PaymentRequest r) {
        if (r.amount().signum() == 0) {
            throw ApiException.badRequest("invalid_amount", "The amount cannot be zero");
        }
        return detail(service.pay(propertyId, id, r.amount(), r.method(), r.reference()));
    }

    private BookingDetail detail(Booking b) {
        return new BookingDetail(BookingSummary.of(b), (Guest) Hibernate.unproxy(b.getGuest()), b.getRoom().getRoomType().getId(), b.getRoom().getHousekeeping().name(),
                b.getNotes(), b.getSpecialRequests(), b.getRoomTotal(), b.paid(), List.copyOf(b.getNights()),
                b.getCharges().stream().map(ChargeView::of).toList(), b.getPayments().stream().map(PaymentView::of).toList(),
                invoices.findByBookingIdOrderById(b.getId()).stream()
                        .map(i -> new InvoiceRef(i.getId(), i.getNumber(), i.getKind().name(), i.getTotal(), i.getIssuedOn())).toList(),
                audit.history("BOOKING", b.getId()).stream().map(HistoryView::of).toList(),
                b.getCreatedAt(), b.getCheckedInAt(), b.getCheckedOutAt());
    }
}
