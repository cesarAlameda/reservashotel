package com.csaralameda.reservashotel.channel;

import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomBlock;
import com.csaralameda.reservashotel.room.RoomBlockRepository;
import com.csaralameda.reservashotel.room.RoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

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

    @Scheduled(initialDelay = 60_000, fixedDelay = 900_000)
    public void syncAll() {
        rooms.findByIcalImportUrlIsNotNullAndActiveTrue().forEach(r -> sync(r.getId(), r.getIcalImportUrl()));
    }

    /** The download happens outside the transaction so a slow channel does not keep the room locked. */
    public void sync(Long roomId, String url) {
        try {
            List<ICal.Event> events = ICal.parse(fetcher.fetch(url));
            tx.executeWithoutResult(s -> replaceImported(roomId, events));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Calendar of room {} failed: {}", roomId, e.toString());
            // Blocks from the last good sync stay: forgetting them would put sold nights back on sale.
            tx.executeWithoutResult(s -> rooms.lockById(roomId).ifPresent(r -> r.setIcalError(limit(e.getMessage() == null ? e.toString() : e.getMessage()))));
        }
    }

    void replaceImported(Long roomId, List<ICal.Event> events) {
        Room room = rooms.lockById(roomId).orElseThrow();
        LocalDate today = properties.findById(room.getPropertyId()).map(Property::today).orElseThrow();
        List<Booking> own = bookings.findUpcomingByRoom(roomId, today);
        blocks.deleteImported(roomId);
        List<String> clashes = new ArrayList<>();
        for (ICal.Event e : events) {
            if (!e.end().isAfter(today)) {
                continue;
            }
            RoomBlock block = new RoomBlock();
            block.setPropertyId(room.getPropertyId());
            block.setRoomId(roomId);
            block.setStartDate(e.start());
            block.setEndDate(e.end());
            block.setReason(e.summary().isBlank() ? "iCal" : e.summary().substring(0, Math.min(200, e.summary().length())));
            block.setSource(RoomBlock.Source.ICAL);
            blocks.save(block);
            own.stream().filter(b -> b.getCheckIn().isBefore(e.end()) && b.getCheckOut().isAfter(e.start())).forEach(b -> clashes.add(b.getCode()));
        }
        room.setIcalSyncedAt(Instant.now());
        room.setIcalError(clashes.isEmpty() ? null : limit("Overlaps with " + String.join(", ", clashes)));
    }

    /**
     * Nights this hotel sold or blocked itself. Imported nights are left out: sending a channel its own
     * reservations back would keep them blocked after it cancels them.
     */
    public String export(Room room) {
        LocalDate today = properties.findById(room.getPropertyId()).map(Property::today).orElseThrow();
        List<ICal.Event> events = new ArrayList<>();
        bookings.findUpcomingByRoom(room.getId(), today)
                .forEach(b -> events.add(new ICal.Event("booking-" + b.getId() + "@reservahotel", b.getCheckIn(), b.getCheckOut(), "Reserved")));
        blocks.findByRoomIdAndSourceAndEndDateAfter(room.getId(), RoomBlock.Source.MANUAL, today)
                .forEach(b -> events.add(new ICal.Event("block-" + b.getId() + "@reservahotel", b.getStartDate(), b.getEndDate(), "Not available")));
        return ICal.write("Room " + room.getNumber(), events);
    }

    private static String limit(String s) {
        return s.length() > 300 ? s.substring(0, 300) : s;
    }
}
