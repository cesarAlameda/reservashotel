package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.rate.PricingService;
import com.csaralameda.reservashotel.rate.Quote;
import com.csaralameda.reservashotel.rate.RateRule;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomRepository;
import com.csaralameda.reservashotel.room.RoomType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AvailabilityService {

    public static final int MAX_NIGHTS = 365;

    public record FreeRoom(Long id, String number, int floor) {
    }

    public record Offer(RoomType type, List<FreeRoom> rooms, Quote quote) {
    }

    private final RoomRepository rooms;
    private final PricingService pricing;

    /** Every active room type that fits the party, including sold-out ones (with no rooms). */
    @Transactional(readOnly = true)
    public List<Offer> search(Long propertyId, LocalDate checkIn, LocalDate checkOut, int people) {
        validateDates(checkIn, checkOut);
        Set<Long> busy = rooms.findBusyIds(propertyId, checkIn, checkOut, 0L);
        List<RateRule> rules = pricing.rulesFor(propertyId, checkIn, checkOut);
        Map<Long, List<Room>> byType = rooms.findAllOf(propertyId).stream()
                .filter(r -> r.isActive() && r.getRoomType().isActive() && r.getRoomType().getCapacity() >= people)
                .collect(Collectors.groupingBy(r -> r.getRoomType().getId()));
        return byType.values().stream().map(list -> {
                    RoomType type = list.getFirst().getRoomType();
                    List<FreeRoom> free = list.stream().filter(r -> !busy.contains(r.getId()))
                            .map(r -> new FreeRoom(r.getId(), r.getNumber(), r.getFloor())).toList();
                    return new Offer(type, free, PricingService.quote(type, checkIn, checkOut, rules));
                })
                .sorted(Comparator.comparing((Offer o) -> o.quote().total()).thenComparing(o -> o.type().getId()))
                .toList();
    }

    public static void validateDates(LocalDate checkIn, LocalDate checkOut) {
        if (!checkOut.isAfter(checkIn)) {
            throw ApiException.badRequest("invalid_dates", "Check-out must be after check-in");
        }
        if (ChronoUnit.DAYS.between(checkIn, checkOut) > MAX_NIGHTS) {
            throw ApiException.badRequest("stay_too_long", "A stay cannot be longer than " + MAX_NIGHTS + " nights");
        }
    }
}
