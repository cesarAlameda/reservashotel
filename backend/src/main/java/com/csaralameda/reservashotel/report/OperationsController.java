package com.csaralameda.reservashotel.report;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.booking.BookingStatus;
import com.csaralameda.reservashotel.booking.BookingViews.BookingSummary;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Read models behind the day-to-day screens. */
@RestController
@RequestMapping("/api/v1/properties/{propertyId}")
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OperationsController {

    public record PlanningRoom(Long id, String number, int floor, Long roomTypeId, String roomTypeName, Housekeeping housekeeping) {
        static PlanningRoom of(Room r) {
            return new PlanningRoom(r.getId(), r.getNumber(), r.getFloor(), r.getRoomType().getId(), r.getRoomType().getName(), r.getHousekeeping());
        }
    }

    public record Planning(LocalDate today, List<PlanningRoom> rooms, List<BookingSummary> bookings, List<RoomBlock> blocks) {
    }

    /** {@code state}: FREE, ARRIVING, OCCUPIED, LEAVING or BLOCKED. */
    public record RoomTonight(Long id, String number, int floor, String roomTypeName, Housekeeping housekeeping, String state,
                              Long bookingId, String guestName) {
    }

    public record DayOccupancy(LocalDate date, int occupied, int available) {
    }

    public record Dashboard(LocalDate today, List<BookingSummary> arrivals, List<BookingSummary> departures, int inHouseRooms, int inHouseGuests,
                            long pending, long incomplete, List<RoomTonight> rooms, List<DayOccupancy> forecast) {
    }

    public record HousekeepingRoom(Long id, String number, int floor, String roomTypeName, Housekeeping housekeeping, String notes,
                                   boolean occupied, boolean leavesToday, boolean arrivesToday) {
    }

    private final PropertyRepository properties;
    private final RoomRepository rooms;
    private final RoomBlockRepository blocks;
    private final BookingRepository bookings;

    @GetMapping("/planning")
    @PreAuthorize(Access.FRONT_DESK)
    public Planning planning(@PathVariable Long propertyId, @RequestParam LocalDate from, @RequestParam(defaultValue = "21") int days) {
        if (days < 1 || days > 92) {
            throw ApiException.badRequest("invalid_range", "The planning covers from 1 to 92 days");
        }
        LocalDate to = from.plusDays(days);
        return new Planning(today(propertyId), activeRooms(propertyId).stream().map(PlanningRoom::of).toList(),
                bookings.findStays(propertyId, from, to).stream().map(BookingSummary::of).toList(), blocks.findOverlapping(propertyId, from, to));
    }

    @GetMapping("/dashboard")
    @PreAuthorize(Access.FRONT_DESK)
    public Dashboard dashboard(@PathVariable Long propertyId) {
        LocalDate today = today(propertyId);
        List<Room> active = activeRooms(propertyId);
        List<Booking> inHouse = bookings.findByPropertyIdAndStatusOrderByCheckOut(propertyId, BookingStatus.CHECKED_IN);
        List<Booking> arrivals = bookings.findArrivals(propertyId, today);
        Map<Long, Booking> occupiedBy = byRoom(inHouse);
        Map<Long, Booking> arrivingTo = byRoom(arrivals);

        LocalDate horizon = today.plusDays(14);
        List<Booking> stays = bookings.findStays(propertyId, today, horizon);
        List<RoomBlock> closures = blocks.findOverlapping(propertyId, today, horizon);
        Set<Long> blockedTonight = closures.stream().filter(k -> covers(k.getStartDate(), k.getEndDate(), today)).map(RoomBlock::getRoomId).collect(Collectors.toSet());

        List<RoomTonight> tonight = active.stream().map(r -> {
            Booking stay = occupiedBy.get(r.getId());
            Booking arrival = arrivingTo.get(r.getId());
            String state = stay != null ? (stay.getCheckOut().isAfter(today) ? "OCCUPIED" : "LEAVING")
                    : arrival != null ? "ARRIVING" : blockedTonight.contains(r.getId()) ? "BLOCKED" : "FREE";
            Booking shown = stay != null ? stay : arrival;
            return new RoomTonight(r.getId(), r.getNumber(), r.getFloor(), r.getRoomType().getName(), r.getHousekeeping(), state,
                    shown == null ? null : shown.getId(), shown == null ? null : shown.getGuest().fullName());
        }).toList();

        List<DayOccupancy> forecast = today.datesUntil(horizon).map(d -> new DayOccupancy(d,
                (int) stays.stream().filter(b -> covers(b.getCheckIn(), b.getCheckOut(), d)).count(),
                active.size() - (int) closures.stream().filter(k -> covers(k.getStartDate(), k.getEndDate(), d)).map(RoomBlock::getRoomId).distinct().count())).toList();

        return new Dashboard(today, arrivals.stream().map(BookingSummary::of).toList(),
                inHouse.stream().filter(b -> !b.getCheckOut().isAfter(today)).map(BookingSummary::of).toList(),
                inHouse.size(), inHouse.stream().mapToInt(Booking::people).sum(),
                bookings.countByPropertyIdAndStatus(propertyId, BookingStatus.PENDING), bookings.countIncomplete(propertyId), tonight, forecast);
    }

    @GetMapping("/housekeeping")
    @PreAuthorize(Access.STAFF)
    public List<HousekeepingRoom> housekeeping(@PathVariable Long propertyId) {
        LocalDate today = today(propertyId);
        Map<Long, Booking> inHouse = byRoom(bookings.findByPropertyIdAndStatusOrderByCheckOut(propertyId, BookingStatus.CHECKED_IN));
        Map<Long, Booking> arrivals = byRoom(bookings.findArrivals(propertyId, today));
        return activeRooms(propertyId).stream().map(r -> {
            Booking stay = inHouse.get(r.getId());
            return new HousekeepingRoom(r.getId(), r.getNumber(), r.getFloor(), r.getRoomType().getName(), r.getHousekeeping(), r.getNotes(),
                    stay != null, stay != null && !stay.getCheckOut().isAfter(today), arrivals.containsKey(r.getId()));
        }).toList();
    }

    private LocalDate today(Long propertyId) {
        return properties.findById(propertyId).map(Property::today).orElseThrow(() -> ApiException.notFound("Property"));
    }

    private List<Room> activeRooms(Long propertyId) {
        return rooms.findAllOf(propertyId).stream().filter(Room::isActive).toList();
    }

    private static Map<Long, Booking> byRoom(List<Booking> list) {
        return list.stream().collect(Collectors.toMap(b -> b.getRoom().getId(), Function.identity(), (a, b) -> a));
    }

    private static boolean covers(LocalDate start, LocalDate end, LocalDate day) {
        return !day.isBefore(start) && day.isBefore(end);
    }
}
