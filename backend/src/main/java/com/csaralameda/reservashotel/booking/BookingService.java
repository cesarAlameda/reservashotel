package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.auth.CurrentUser;
import com.csaralameda.reservashotel.billing.InvoiceRepository;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.AuditService;
import com.csaralameda.reservashotel.extra.Extra;
import com.csaralameda.reservashotel.extra.ExtraRepository;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.guest.GuestRepository;
import com.csaralameda.reservashotel.notification.BookingNotification;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.rate.PricingService;
import com.csaralameda.reservashotel.rate.Quote;
import com.csaralameda.reservashotel.room.Housekeeping;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomRepository;
import com.csaralameda.reservashotel.room.RoomType;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/** Booking lifecycle. Everything that takes a room goes through {@link #claim}, which makes double selling impossible. */
@Service
@RequiredArgsConstructor
@Transactional
public class BookingService {

    private static final SecureRandom RANDOM = new SecureRandom();
    /** No 0/O or 1/I: guests read these codes over the phone. */
    private static final String CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

    public record NewBooking(Long roomTypeId, Long roomId, Guest guest, LocalDate checkIn, LocalDate checkOut, int adults, int children,
                             BookingStatus status, BookingSource source, List<Long> extraIds, BigDecimal nightlyPrice, BigDecimal roomTotal,
                             String specialRequests, String notes, String language, Origin origin, boolean enforceRestrictions, boolean emailGuest) {
    }

    /** Where a booking made elsewhere comes from. */
    public record Origin(String externalRef, boolean incomplete, Long icalRoomId, String icalUid) {
    }

    public record Completion(String firstName, String lastName, String email, String phone, int adults, int children, BigDecimal roomTotal,
                             String externalRef) {
    }

    public record Change(Long roomId, LocalDate checkIn, LocalDate checkOut, int adults, int children, BookingSource source, String externalRef,
                         BigDecimal nightlyPrice, BigDecimal roomTotal, boolean reprice, String specialRequests, String notes) {
    }

    private final BookingRepository bookings;
    private final RoomRepository rooms;
    private final GuestRepository guests;
    private final ExtraRepository extras;
    private final InvoiceRepository invoices;
    private final PropertyRepository properties;
    private final PricingService pricing;
    private final AuditService audit;
    private final ApplicationEventPublisher events;

    public Booking create(Long propertyId, NewBooking cmd) {
        AvailabilityService.validateDates(cmd.checkIn(), cmd.checkOut());
        Room room = pickRoom(propertyId, cmd);
        RoomType type = room.getRoomType();
        requireCapacity(type, cmd.adults() + cmd.children());

        Quote quote = pricing.quote(type, cmd.checkIn(), cmd.checkOut());
        if (cmd.enforceRestrictions() && !quote.sellable()) {
            throw ApiException.conflict("not_sellable", quote.closed() ? "These dates are closed for sale"
                    : "The minimum stay for these dates is " + quote.minNights() + " nights");
        }

        Booking b = new Booking();
        b.setCode(newCode());
        b.setPropertyId(propertyId);
        b.setRoom(room);
        b.setGuest(cmd.guest().getId() == null ? guests.save(cmd.guest()) : cmd.guest());
        b.setCheckIn(cmd.checkIn());
        b.setCheckOut(cmd.checkOut());
        b.setAdults(cmd.adults());
        b.setChildren(cmd.children());
        b.setStatus(cmd.status());
        b.setSource(cmd.source());
        b.setSpecialRequests(cmd.specialRequests());
        b.setNotes(cmd.notes());
        b.setLanguage("en".equals(cmd.language()) ? "en" : "es");
        b.priceNights(quote.nights().stream()
                .map(n -> new BookingNight(n.date(), cmd.nightlyPrice() != null ? cmd.nightlyPrice() : n.price())).toList());
        if (cmd.roomTotal() != null) {
            b.priceStay(cmd.roomTotal());
        }
        if (cmd.origin() != null) {
            b.setExternalRef(cmd.origin().externalRef());
            b.setIncomplete(cmd.origin().incomplete());
            b.setIcalRoomId(cmd.origin().icalRoomId());
            b.setIcalUid(cmd.origin().icalUid());
        }
        for (Long extraId : cmd.extraIds() == null ? Set.<Long>of() : new LinkedHashSet<>(cmd.extraIds())) {
            Extra extra = extras.findByIdAndPropertyId(extraId, propertyId).filter(Extra::isActive)
                    .filter(e -> e.isBookable() || !cmd.enforceRestrictions())
                    .orElseThrow(() -> ApiException.notFound("Extra"));
            b.addCharge(chargeFor(b, extra, null));
        }
        bookings.saveAndFlush(b);
        audit.record(propertyId, "BOOKING", b.getId(), "CREATED", "Room " + room.getNumber() + ", " + b.getCheckIn() + " / " + b.getCheckOut());
        if (cmd.emailGuest()) {
            notify(b, b.getStatus() == BookingStatus.PENDING ? BookingNotification.Kind.RECEIVED : BookingNotification.Kind.CONFIRMED);
        }
        return b;
    }

    public Booking update(Long propertyId, Long id, Change c) {
        Booking b = editable(propertyId, id);
        if (b.getStatus() == BookingStatus.CHECKED_OUT || b.getStatus().voided()) {
            throw ApiException.conflict("closed", "This booking is closed and cannot be changed");
        }
        if (b.getStatus() == BookingStatus.CHECKED_IN && !c.checkIn().equals(b.getCheckIn())) {
            throw ApiException.conflict("already_arrived", "The arrival date cannot change after check-in");
        }
        AvailabilityService.validateDates(c.checkIn(), c.checkOut());

        Room room = b.getRoom();
        boolean moved = !room.getId().equals(c.roomId());
        boolean datesChanged = !b.getCheckIn().equals(c.checkIn()) || !b.getCheckOut().equals(c.checkOut());
        boolean typeChanged = false;
        if (moved) {
            Room target = activeRoom(propertyId, c.roomId());
            typeChanged = !target.getRoomType().getId().equals(room.getRoomType().getId());
            room = target;
        }
        requireCapacity(room.getRoomType(), c.adults() + c.children());
        if ((moved || datesChanged) && !claim(room, c.checkIn(), c.checkOut(), b.getId())) {
            throw ApiException.conflict("room_unavailable", "The room is already taken on some of those dates");
        }

        int oldNights = b.nightCount();
        int oldPeople = b.people();
        String before = "Room " + b.getRoom().getNumber() + ", " + b.getCheckIn() + " / " + b.getCheckOut();
        if (moved && b.getStatus() == BookingStatus.CHECKED_IN) {
            b.getRoom().setHousekeeping(Housekeeping.DIRTY);
        }
        b.setRoom(room);
        b.setCheckIn(c.checkIn());
        b.setCheckOut(c.checkOut());
        b.setAdults(c.adults());
        b.setChildren(c.children());
        b.setSource(c.source());
        b.setExternalRef(c.externalRef());
        b.setSpecialRequests(c.specialRequests());
        b.setNotes(c.notes());

        if (c.roomTotal() != null) {
            b.priceStay(c.roomTotal());
        } else if (c.nightlyPrice() != null || c.reprice() || typeChanged || datesChanged) {
            // Nights already agreed keep their price unless the room type changes or staff ask to recalculate.
            Map<LocalDate, BigDecimal> agreed = c.reprice() || typeChanged ? Map.of()
                    : b.getNights().stream().collect(Collectors.toMap(BookingNight::night, BookingNight::price));
            b.priceNights(pricing.quote(room.getRoomType(), c.checkIn(), c.checkOut()).nights().stream()
                    .map(n -> new BookingNight(n.date(), c.nightlyPrice() != null ? c.nightlyPrice() : agreed.getOrDefault(n.date(), n.price())))
                    .toList());
        }
        rescaleExtras(b, oldNights, oldPeople);
        bookings.flush();
        String after = "Room " + room.getNumber() + ", " + b.getCheckIn() + " / " + b.getCheckOut();
        audit.record(propertyId, "BOOKING", id, moved || datesChanged ? "MOVED" : "UPDATED", before.equals(after) ? null : before + " → " + after);
        return b;
    }

    /** Adds what the channel did not send. */
    public Booking complete(Long propertyId, Long id, Completion c) {
        Booking b = editable(propertyId, id);
        requireCapacity(b.getRoom().getRoomType(), c.adults() + c.children());
        Guest g = b.getGuest();
        g.setFirstName(c.firstName().trim());
        g.setLastName(c.lastName().trim());
        g.setEmail(c.email());
        g.setPhone(c.phone());
        b.setAdults(c.adults());
        b.setChildren(c.children());
        b.setExternalRef(c.externalRef());
        if (c.roomTotal() != null) {
            b.priceStay(c.roomTotal());
        }
        b.setIncomplete(false);
        bookings.flush();
        audit.record(propertyId, "BOOKING", id, "COMPLETED", null);
        return b;
    }

    public Booking confirm(Long propertyId, Long id) {
        Booking b = locked(propertyId, id);
        require(b.getStatus() == BookingStatus.PENDING, "Only pending bookings can be confirmed");
        b.setStatus(BookingStatus.CONFIRMED);
        audit.record(propertyId, "BOOKING", id, "CONFIRMED", null);
        notify(b, BookingNotification.Kind.CONFIRMED);
        return b;
    }

    public Booking checkIn(Long propertyId, Long id) {
        Booking b = locked(propertyId, id);
        require(b.getStatus().upcoming(), "This booking is not waiting for check-in");
        LocalDate today = today(propertyId);
        if (b.getCheckIn().isAfter(today)) {
            throw ApiException.conflict("too_early", "The stay has not started yet. Change the arrival date first");
        }
        if (!b.getCheckOut().isAfter(today)) {
            throw ApiException.conflict("stay_over", "The stay dates have already passed");
        }
        rooms.lockById(b.getRoom().getId());
        boolean occupied = bookings.findByPropertyIdAndStatusOrderByCheckOut(propertyId, BookingStatus.CHECKED_IN).stream()
                .anyMatch(o -> o.getRoom().getId().equals(b.getRoom().getId()));
        if (occupied) {
            throw ApiException.conflict("room_occupied", "The previous guest has not checked out of this room");
        }
        b.setStatus(BookingStatus.CHECKED_IN);
        b.setCheckedInAt(Instant.now());
        audit.record(propertyId, "BOOKING", id, "CHECKED_IN", "Room " + b.getRoom().getNumber());
        return b;
    }

    /**
     * @param chargeUnused on an early departure, keep charging the nights that will not be used
     * @param allowBalance let the guest leave with an outstanding balance
     */
    public Booking checkOut(Long propertyId, Long id, boolean chargeUnused, boolean allowBalance) {
        Booking b = locked(propertyId, id);
        require(b.getStatus() == BookingStatus.CHECKED_IN, "The guest has not checked in");
        LocalDate today = today(propertyId);
        LocalDate lastDay = today.isAfter(b.getCheckIn()) ? today : b.getCheckIn().plusDays(1);
        if (lastDay.isBefore(b.getCheckOut())) {
            requireNoInvoice(b);
            List<BookingNight> unused = b.getNights().stream().filter(n -> !n.night().isBefore(lastDay)).toList();
            List<BookingNight> used = b.getNights().stream().filter(n -> n.night().isBefore(lastDay)).toList();
            BigDecimal value = unused.stream().map(BookingNight::price).reduce(BigDecimal.ZERO, BigDecimal::add);
            int oldNights = b.nightCount();
            b.setCheckOut(lastDay);
            b.priceNights(used);
            rescaleExtras(b, oldNights, b.people());
            if (chargeUnused && value.signum() > 0) {
                BookingCharge charge = new BookingCharge();
                charge.setDescription("en".equals(b.getLanguage()) ? "Early departure, unused nights: " + unused.size()
                        : "Salida anticipada, noches no utilizadas: " + unused.size());
                charge.price(1, value);
                b.addCharge(charge);
            }
        }
        if (b.balance().signum() != 0 && !allowBalance) {
            throw ApiException.conflict("balance_due", "The booking has an outstanding balance of " + b.balance());
        }
        b.setStatus(BookingStatus.CHECKED_OUT);
        b.setCheckedOutAt(Instant.now());
        b.getRoom().setHousekeeping(Housekeeping.DIRTY);
        audit.record(propertyId, "BOOKING", id, "CHECKED_OUT", b.balance().signum() == 0 ? null : "Balance " + b.balance());
        return b;
    }

    public Booking cancel(Long propertyId, Long id, BigDecimal fee) {
        return drop(propertyId, id, BookingStatus.CANCELLED, fee);
    }

    public Booking noShow(Long propertyId, Long id, BigDecimal fee) {
        if (find(propertyId, id).getCheckIn().isAfter(today(propertyId))) {
            throw ApiException.conflict("too_early", "A future booking cannot be a no-show");
        }
        return drop(propertyId, id, BookingStatus.NO_SHOW, fee);
    }

    private Booking drop(Long propertyId, Long id, BookingStatus status, BigDecimal fee) {
        Booking b = editable(propertyId, id);
        require(b.getStatus().upcoming(), "Only bookings that have not arrived can be cancelled");
        b.setStatus(status);
        b.setCancelledAt(Instant.now());
        b.getCharges().clear();
        if (fee != null && fee.signum() > 0) {
            BookingCharge charge = new BookingCharge();
            boolean en = "en".equals(b.getLanguage());
            charge.setDescription(status == BookingStatus.NO_SHOW ? (en ? "No-show fee" : "Cargo por no presentación")
                    : (en ? "Cancellation fee" : "Gastos de cancelación"));
            charge.price(1, fee);
            b.addCharge(charge);
        }
        audit.record(propertyId, "BOOKING", id, status.name(), fee == null || fee.signum() == 0 ? null : "Fee " + fee);
        if (status == BookingStatus.CANCELLED) {
            notify(b, BookingNotification.Kind.CANCELLED);
        }
        return b;
    }

    public Booking addExtra(Long propertyId, Long id, Long extraId, Integer quantity) {
        Booking b = editable(propertyId, id);
        requireOpenFolio(b);
        Extra extra = extras.findByIdAndPropertyId(extraId, propertyId).orElseThrow(() -> ApiException.notFound("Extra"));
        b.addCharge(chargeFor(b, extra, quantity));
        audit.record(propertyId, "BOOKING", id, "CHARGE_ADDED", extra.getName());
        bookings.flush();
        return b;
    }

    public Booking addCustomCharge(Long propertyId, Long id, String description, int quantity, BigDecimal unitPrice) {
        Booking b = editable(propertyId, id);
        requireOpenFolio(b);
        BookingCharge charge = new BookingCharge();
        charge.setDescription(description.trim());
        charge.price(quantity, unitPrice);
        b.addCharge(charge);
        audit.record(propertyId, "BOOKING", id, "CHARGE_ADDED", charge.getDescription() + " " + charge.getAmount());
        bookings.flush();
        return b;
    }

    public Booking removeCharge(Long propertyId, Long id, Long chargeId) {
        Booking b = editable(propertyId, id);
        BookingCharge charge = b.getCharges().stream().filter(c -> c.getId().equals(chargeId)).findFirst()
                .orElseThrow(() -> ApiException.notFound("Charge"));
        b.getCharges().remove(charge);
        audit.record(propertyId, "BOOKING", id, "CHARGE_REMOVED", charge.getDescription() + " " + charge.getAmount());
        return b;
    }

    public Booking pay(Long propertyId, Long id, BigDecimal amount, Payment.Method method, String reference) {
        Booking b = locked(propertyId, id);
        if (b.paid().add(amount).signum() < 0) {
            throw ApiException.badRequest("refund_too_high", "A refund cannot be higher than the amount paid");
        }
        Payment p = new Payment();
        p.setBooking(b);
        p.setAmount(amount);
        p.setMethod(method);
        p.setReference(reference);
        p.setCreatedBy(CurrentUser.nameOr("online"));
        b.getPayments().add(p);
        audit.record(propertyId, "BOOKING", id, amount.signum() > 0 ? "PAYMENT" : "REFUND", amount.abs() + " " + method);
        bookings.flush();
        return b;
    }

    @Transactional(readOnly = true)
    public Booking find(Long propertyId, Long id) {
        return bookings.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Booking"));
    }

    private Booking locked(Long propertyId, Long id) {
        return bookings.lockOne(id, propertyId).orElseThrow(() -> ApiException.notFound("Booking"));
    }

    private Booking editable(Long propertyId, Long id) {
        Booking b = locked(propertyId, id);
        requireNoInvoice(b);
        return b;
    }

    private void requireNoInvoice(Booking b) {
        if (invoices.existsActive(b.getId())) {
            throw ApiException.conflict("invoiced", "The booking is invoiced. Issue a credit note before changing it");
        }
    }

    private static void requireOpenFolio(Booking b) {
        require(!b.getStatus().voided(), "A cancelled booking cannot take new charges");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw ApiException.conflict("invalid_status", message);
        }
    }

    private static void requireCapacity(RoomType type, int people) {
        if (people > type.getCapacity()) {
            throw ApiException.badRequest("over_capacity", "This room type sleeps up to " + type.getCapacity());
        }
    }

    private Room activeRoom(Long propertyId, Long roomId) {
        return rooms.findOne(roomId, propertyId).filter(Room::isActive).orElseThrow(() -> ApiException.notFound("Room"));
    }

    private Room pickRoom(Long propertyId, NewBooking cmd) {
        if (cmd.roomId() != null) {
            Room room = activeRoom(propertyId, cmd.roomId());
            if (claim(room, cmd.checkIn(), cmd.checkOut(), 0L)) {
                return room;
            }
            throw ApiException.conflict("room_unavailable", "The room is already taken on some of those dates");
        }
        // Always tried in the same order, so concurrent bookings queue up instead of deadlocking.
        return rooms.findAllOf(propertyId).stream()
                .filter(r -> r.isActive() && r.getRoomType().isActive() && r.getRoomType().getId().equals(cmd.roomTypeId()))
                .filter(r -> claim(r, cmd.checkIn(), cmd.checkOut(), 0L))
                .findFirst()
                .orElseThrow(() -> ApiException.conflict("room_unavailable", "There are no rooms of this type left for those dates"));
    }

    /** Locks the room until the transaction ends and tells whether it is free. */
    private boolean claim(Room room, LocalDate from, LocalDate to, Long ignoreBookingId) {
        rooms.lockById(room.getId());
        return !rooms.findBusyIds(room.getPropertyId(), from, to, ignoreBookingId).contains(room.getId());
    }

    private static BookingCharge chargeFor(Booking b, Extra extra, Integer quantity) {
        BookingCharge charge = new BookingCharge();
        charge.setExtra(extra);
        charge.setDescription(extra.getName());
        charge.price(quantity != null ? quantity : extra.getChargeMode().units(b.nightCount(), b.people()), extra.getPrice());
        return charge;
    }

    /** Breakfast per person and night must follow the stay when it gets longer. Quantities set by hand are left alone. */
    private static void rescaleExtras(Booking b, int oldNights, int oldPeople) {
        for (BookingCharge c : b.getCharges()) {
            if (c.getExtra() != null) {
                Extra.ChargeMode mode = c.getExtra().getChargeMode();
                if (c.getQuantity() == mode.units(oldNights, oldPeople)) {
                    c.price(mode.units(b.nightCount(), b.people()), c.getUnitPrice());
                }
            }
        }
    }

    private LocalDate today(Long propertyId) {
        return properties.findById(propertyId).map(Property::today).orElseThrow();
    }

    /** Whoever sold the booking already writes to the guest. */
    private void notify(Booking b, BookingNotification.Kind kind) {
        if (b.getSource().intermediary() || b.getExternalRef() != null) {
            return;
        }
        events.publishEvent(new BookingNotification(b.getId(), kind));
    }

    private String newCode() {
        String code;
        do {
            code = RANDOM.ints(8, 0, CODE_ALPHABET.length()).mapToObj(i -> String.valueOf(CODE_ALPHABET.charAt(i))).collect(Collectors.joining());
        } while (bookings.existsByCode(code));
        return code;
    }
}
