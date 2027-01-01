package com.csaralameda.reservashotel.intake;

import com.csaralameda.reservashotel.booking.*;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.guest.GuestRepository;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomRepository;
import com.csaralameda.reservashotel.room.RoomType;
import com.csaralameda.reservashotel.room.RoomTypeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

/** The single door for bookings made elsewhere, whether they arrive through the API or in a file. */
@Service
@RequiredArgsConstructor
@Transactional
public class IntakeService {

    public enum Outcome { CREATED, UPDATED, UNCHANGED, CANCELLED, SKIPPED, REJECTED }

    public record Result(Outcome outcome, Booking booking) {
    }

    private final BookingService service;
    private final BookingRepository bookings;
    private final GuestRepository guests;
    private final RoomRepository rooms;
    private final RoomTypeRepository types;
    private final PropertyRepository properties;

    /** Registers the booking, or brings it up to date when this channel already sent that reference. */
    public Result register(Long propertyId, BookingSource source, IncomingBooking in) {
        RoomType type = type(propertyId, in);
        Optional<Booking> known = find(propertyId, source, in.reference());
        return known.isPresent() ? refresh(propertyId, known.get(), type, in) : create(propertyId, source, type, in);
    }

    /** Cancelling twice is not an error: channels repeat their messages. */
    public Result cancel(Long propertyId, BookingSource source, String reference) {
        Booking b = find(propertyId, source, reference).orElseThrow(() -> ApiException.notFound("Booking"));
        if (b.getStatus() == BookingStatus.CANCELLED) {
            return new Result(Outcome.UNCHANGED, b);
        }
        return new Result(Outcome.CANCELLED, service.cancel(propertyId, b.getId(), null));
    }

    @Transactional(readOnly = true)
    public Optional<Booking> find(Long propertyId, BookingSource source, String reference) {
        return bookings.findByPropertyIdAndSourceAndExternalRef(propertyId, source, reference.trim());
    }

    private Result create(Long propertyId, BookingSource source, RoomType type, IncomingBooking in) {
        LocalDate today = properties.findById(propertyId).map(Property::today).orElseThrow();
        // Stays brought over from another program may already be over.
        BookingStatus status = in.checkOut().isAfter(today) ? BookingStatus.CONFIRMED : BookingStatus.CHECKED_OUT;
        Booking b = service.create(propertyId, new BookingService.NewBooking(type.getId(), null, guest(propertyId, in), in.checkIn(), in.checkOut(),
                in.adultsOrOne(), in.childrenOrNone(), status, source, null, null, in.total(), in.specialRequests(), null, in.language(),
                new BookingService.Origin(in.reference().trim(), false, null, null), false, false));
        if (in.paid() != null && in.paid().signum() > 0) {
            service.pay(propertyId, b.getId(), in.paid(), Payment.Method.ONLINE, in.reference().trim());
        }
        return new Result(Outcome.CREATED, b);
    }

    private Result refresh(Long propertyId, Booking b, RoomType type, IncomingBooking in) {
        if (b.getStatus().voided()) {
            throw ApiException.conflict("booking_cancelled", "This booking is cancelled in the hotel");
        }
        fillBlanks(b.getGuest(), in);
        boolean sameType = b.getRoom().getRoomType().getId().equals(type.getId());
        boolean sameDates = b.getCheckIn().equals(in.checkIn()) && b.getCheckOut().equals(in.checkOut());
        boolean sameTotal = in.total() == null || in.total().compareTo(b.getRoomTotal()) == 0;
        String requests = in.specialRequests() == null ? b.getSpecialRequests() : in.specialRequests();
        int adults = in.adults() == null ? b.getAdults() : in.adults();
        int children = in.children() == null ? b.getChildren() : in.children();
        if (sameType && sameDates && sameTotal && adults == b.getAdults() && children == b.getChildren()
                && Objects.equals(requests, b.getSpecialRequests())) {
            return new Result(Outcome.UNCHANGED, b);
        }
        Room room = sameType && sameDates ? b.getRoom() : roomFor(propertyId, b, type, in);
        BigDecimal total = sameTotal && sameDates && sameType ? null : in.total();
        return new Result(Outcome.UPDATED, service.update(propertyId, b.getId(), new BookingService.Change(room.getId(), in.checkIn(), in.checkOut(),
                adults, children, b.getSource(), b.getExternalRef(), null, total, false, requests, b.getNotes())));
    }

    /** Its own room when it still fits, otherwise another of the type. */
    private Room roomFor(Long propertyId, Booking b, RoomType type, IncomingBooking in) {
        Set<Long> busy = rooms.findBusyIds(propertyId, in.checkIn(), in.checkOut(), b.getId());
        return Stream.concat(Stream.of(b.getRoom()), rooms.findAllOf(propertyId).stream())
                .filter(r -> r.isActive() && r.getRoomType().getId().equals(type.getId()) && !busy.contains(r.getId()))
                .findFirst()
                .orElseThrow(() -> ApiException.conflict("room_unavailable", "There are no rooms of this type left for those dates"));
    }

    private RoomType type(Long propertyId, IncomingBooking in) {
        return types.findByPropertyIdOrderByBasePrice(propertyId).stream().filter(RoomType::isActive)
                .filter(t -> in.roomTypeId() != null ? t.getId().equals(in.roomTypeId())
                        : in.roomType() != null && t.getName().equalsIgnoreCase(in.roomType().trim()))
                .findFirst()
                .orElseThrow(() -> ApiException.badRequest("unknown_room_type", "This hotel has no such room type"));
    }

    /** A returning guest is recognised only when both the email and the name match. */
    private Guest guest(Long propertyId, IncomingBooking in) {
        String name = (in.firstName().trim() + " " + in.lastName().trim());
        if (in.email() != null && !in.email().isBlank()) {
            Optional<Guest> known = guests.findByEmail(propertyId, in.email().trim()).stream().filter(g -> g.fullName().equalsIgnoreCase(name)).findFirst();
            if (known.isPresent()) {
                fillBlanks(known.get(), in);
                return known.get();
            }
        }
        Guest g = new Guest();
        g.setPropertyId(propertyId);
        g.setFirstName(in.firstName().trim());
        g.setLastName(in.lastName().trim());
        fillBlanks(g, in);
        return g;
    }

    /** What reception has already corrected is never overwritten from outside. */
    private static void fillBlanks(Guest g, IncomingBooking in) {
        if (g.isAnonymized()) {
            return;
        }
        if (g.getEmail() == null && in.email() != null && !in.email().isBlank()) {
            g.setEmail(in.email().trim());
        }
        if (g.getPhone() == null && in.phone() != null && !in.phone().isBlank()) {
            g.setPhone(in.phone().trim());
        }
        if (g.getCountry() == null) {
            g.setCountry(in.country());
        }
    }
}
