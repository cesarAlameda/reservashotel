package com.csaralameda.reservashotel.channel;

import com.csaralameda.reservashotel.auth.SystemActor;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.booking.BookingService;
import com.csaralameda.reservashotel.booking.BookingSource;
import com.csaralameda.reservashotel.booking.BookingStatus;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomBlock;
import com.csaralameda.reservashotel.room.RoomBlockRepository;
import com.csaralameda.reservashotel.room.RoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.net.URI;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class CalendarSync {

    private final RoomRepository rooms;
    private final RoomBlockRepository blocks;
    private final BookingRepository bookings;
    private final PropertyRepository properties;
    private final CalendarFetcher fetcher;
    private final TransactionTemplate tx;

    private final BookingService service;

    @Scheduled(initialDelay = 60_000, fixedDelay = 900_000)
    public void syncAll() {
        SystemActor.become("iCal");
        try {
            rooms.findByIcalImportUrlIsNotNullAndActiveTrue().forEach(r -> sync(r.getId(), r.getIcalImportUrl()));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    /** The download happens outside any transaction so a slow channel does not keep the room locked. */
    public void sync(Long roomId, String url) {
        try {
            List<ICal.Event> events = ICal.parse(fetcher.fetch(url));
            List<String> problems = apply(roomId, channel(url), events);
            report(roomId, true, problems.isEmpty() ? null : String.join(" ", problems));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Calendar of room {} failed: {}", roomId, e.toString());
            // Bookings from the last good sync stay: forgetting them would put sold nights back on sale.
            report(roomId, false, e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    private void report(Long roomId, boolean read, String error) {
        tx.executeWithoutResult(s -> rooms.lockById(roomId).ifPresent(r -> {
            r.setIcalError(error == null || error.length() <= 300 ? error : error.substring(0, 300));
            if (read) {
                r.setIcalSyncedAt(Instant.now());
            }
        }));
    }

    static BookingSource channel(String url) {
        String host = URI.create(url).getHost();
        host = host == null ? "" : host.toLowerCase(Locale.ROOT);
        return host.contains("booking.") ? BookingSource.BOOKING_COM : host.contains("airbnb.") ? BookingSource.AIRBNB
                : host.contains("expedia.") || host.contains("vrbo.") || host.contains("homeaway.") ? BookingSource.EXPEDIA : BookingSource.OTHER;
    }

    /**
     * Makes the bookings of this room match its channel. Each one has its own transaction: a clash must not stop the rest.
     * Returns what somebody has to look at, as error codes that the app puts into words.
     */
    private synchronized List<String> apply(Long roomId, BookingSource source, List<ICal.Event> events) {
        Room room = rooms.findById(roomId).orElseThrow();
        LocalDate today = properties.findById(room.getPropertyId()).map(Property::today).orElseThrow();
        List<ICal.Event> current = events.stream().filter(e -> e.end().isAfter(today)).toList();
        // Airbnb also lists the nights its host closed. They are not bookings.
        List<ICal.Event> closed = current.stream().filter(e -> source == BookingSource.AIRBNB && e.summary().toLowerCase(Locale.ROOT).contains("not available")).toList();
        List<ICal.Event> sold = current.stream().filter(e -> !closed.contains(e)).toList();
        List<String> problems = new ArrayList<>();
        tx.executeWithoutResult(s -> blocks.deleteImported(roomId));

        List<Booking> known = new ArrayList<>(bookings.findByIcalRoomId(roomId));
        List<ICal.Event> fresh = new ArrayList<>();
        Map<Booking, ICal.Event> matched = new LinkedHashMap<>();
        for (ICal.Event e : sold) {
            known.stream().filter(b -> !matched.containsKey(b) && e.key().equals(b.getIcalUid())).findFirst()
                    .ifPresentOrElse(b -> matched.put(b, e), () -> fresh.add(e));
        }
        // Some channels give the same booking a new identifier each time.
        for (ICal.Event e : List.copyOf(fresh)) {
            known.stream().filter(b -> !matched.containsKey(b) && !b.getStatus().voided() && b.getCheckIn().equals(e.start()) && b.getCheckOut().equals(e.end()))
                    .findFirst().ifPresent(b -> {
                        matched.put(b, e);
                        fresh.remove(e);
                    });
        }

        // Cancellations go first: they may free the nights that another booking needs.
        for (Booking b : known) {
            if (!matched.containsKey(b) && b.getStatus().upcoming() && b.getCheckOut().isAfter(today)) {
                if (b.getCheckIn().isAfter(today)) {
                    attempt(b.getCode(), problems, () -> {
                        service.cancel(b.getPropertyId(), b.getId(), null);
                        // Detached, so that it can come back as a new booking if the channel lists it again.
                        bookings.findById(b.getId()).orElseThrow().setIcalUid(null);
                    });
                } else {
                    problems.add(b.getCode() + ": gone_today");
                }
            }
        }
        matched.forEach((b, e) -> attempt(b.getCode(), problems, () -> follow(b.getId(), e, problems)));
        for (ICal.Event e : fresh) {
            attempt(e.start() + " / " + e.end(), problems, () -> register(room, source, e));
        }
        tx.executeWithoutResult(s -> closed.forEach(e -> close(room, e, today)));
        return problems;
    }

    private void attempt(String what, List<String> problems, Runnable action) {
        try {
            tx.executeWithoutResult(s -> action.run());
        } catch (ApiException | DataIntegrityViolationException e) {
            problems.add(what + ": " + (e instanceof ApiException a ? a.getCode() : "room_unavailable"));
        }
    }

    private void follow(Long id, ICal.Event e, List<String> problems) {
        Booking b = bookings.findById(id).orElseThrow();
        if (b.getStatus().voided()) {
            problems.add(b.getCode() + ": still_listed");
            return;
        }
        b.setIcalUid(e.key());
        if (!b.getStatus().upcoming() || b.getCheckIn().equals(e.start()) && b.getCheckOut().equals(e.end())) {
            return;
        }
        // Without a price yet, the hotel's rates must not fill it in.
        BigDecimal total = b.isIncomplete() ? b.getRoomTotal() : null;
        service.update(b.getPropertyId(), id, new BookingService.Change(b.getRoom().getId(), e.start(), e.end(), b.getAdults(), b.getChildren(),
                b.getSource(), b.getExternalRef(), null, total, false, b.getSpecialRequests(), b.getNotes()));
    }

    private void register(Room room, BookingSource source, ICal.Event e) {
        // Reception may have typed it in before the calendar brought it.
        Optional<Booking> same = bookings.findUpcomingByRoom(room.getId(), e.start()).stream()
                .filter(b -> b.getIcalUid() == null && b.getSource() == source && b.getCheckIn().equals(e.start()) && b.getCheckOut().equals(e.end())).findFirst();
        if (same.isPresent()) {
            same.get().setIcalRoomId(room.getId());
            same.get().setIcalUid(e.key());
            return;
        }
        Guest guest = new Guest();
        guest.setPropertyId(room.getPropertyId());
        guest.setFirstName("Huésped");
        guest.setLastName(switch (source) {
            case BOOKING_COM -> "de Booking.com";
            case AIRBNB -> "de Airbnb";
            case EXPEDIA -> "de Expedia";
            default -> "del calendario";
        });
        String ref = e.reference() == null || bookings.findByPropertyIdAndSourceAndExternalRef(room.getPropertyId(), source, e.reference()).isPresent() ? null : e.reference();
        service.create(room.getPropertyId(), new BookingService.NewBooking(null, room.getId(), guest, e.start(), e.end(), 1, 0, BookingStatus.CONFIRMED, source,
                null, null, BigDecimal.ZERO, null, null, null, new BookingService.Origin(ref, true, room.getId(), e.key()), false, false));
    }

    /** Skips the nights this hotel has sold: the channel is only sending them back. */
    private void close(Room room, ICal.Event e, LocalDate today) {
        List<Booking> own = bookings.findUpcomingByRoom(room.getId(), today);
        LocalDate from = null;
        for (LocalDate d = e.start().isBefore(today) ? today : e.start(); !d.isAfter(e.end()); d = d.plusDays(1)) {
            LocalDate day = d;
            boolean free = d.isBefore(e.end()) && own.stream().noneMatch(b -> !day.isBefore(b.getCheckIn()) && day.isBefore(b.getCheckOut()));
            if (free && from == null) {
                from = d;
            } else if (!free && from != null) {
                RoomBlock block = new RoomBlock();
                block.setPropertyId(room.getPropertyId());
                block.setRoomId(room.getId());
                block.setStartDate(from);
                block.setEndDate(d);
                block.setReason("Airbnb");
                block.setSource(RoomBlock.Source.ICAL);
                blocks.save(block);
                from = null;
            }
        }
    }

    /**
     * Nights this room cannot be sold by the channel. What its own calendar brought is left out: sending a channel its own
     * reservations back would keep them blocked after it cancels them.
     */
    public String export(Room room) {
        LocalDate today = properties.findById(room.getPropertyId()).map(Property::today).orElseThrow();
        List<ICal.Event> events = new ArrayList<>();
        bookings.findUpcomingByRoom(room.getId(), today).stream()
                .filter(b -> b.getIcalUid() == null || !room.getId().equals(b.getIcalRoomId()))
                .forEach(b -> events.add(new ICal.Event("booking-" + b.getId() + "@reservahotel", b.getCheckIn(), b.getCheckOut(), "Reserved", null)));
        blocks.findByRoomIdAndSourceAndEndDateAfter(room.getId(), RoomBlock.Source.MANUAL, today)
                .forEach(b -> events.add(new ICal.Event("block-" + b.getId() + "@reservahotel", b.getStartDate(), b.getEndDate(), "Not available", null)));
        return ICal.write("Room " + room.getNumber(), events);
    }
}
