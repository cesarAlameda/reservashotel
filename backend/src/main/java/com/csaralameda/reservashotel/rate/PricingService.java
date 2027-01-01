package com.csaralameda.reservashotel.rate;

import com.csaralameda.reservashotel.room.RoomType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * One rule decides each night: rules for the specific room type win over general ones, then the highest
 * priority, then the newest. Rules never stack, so staff can always tell where a price comes from.
 */
@Service
@RequiredArgsConstructor
public class PricingService {

    private static final Comparator<RateRule> PRECEDENCE = Comparator
            .comparing((RateRule r) -> r.getRoomTypeId() != null)
            .thenComparing(RateRule::getPriority)
            .thenComparing(RateRule::getId);

    private final RateRuleRepository rules;

    public List<RateRule> rulesFor(Long propertyId, LocalDate from, LocalDate to) {
        return rules.findInRange(propertyId, from, to);
    }

    public Quote quote(RoomType type, LocalDate checkIn, LocalDate checkOut) {
        return quote(type, checkIn, checkOut, rulesFor(type.getPropertyId(), checkIn, checkOut));
    }

    public static Quote quote(RoomType type, LocalDate checkIn, LocalDate checkOut, List<RateRule> rules) {
        List<Quote.Night> nights = checkIn.datesUntil(checkOut)
                .map(d -> new Quote.Night(d, rule(type, d, rules)
                        .map(r -> r.priceFor(type.getBasePrice()))
                        .orElse(type.getBasePrice().setScale(2, RoundingMode.HALF_UP))))
                .toList();
        BigDecimal total = nights.stream().map(Quote.Night::price).reduce(BigDecimal.ZERO, BigDecimal::add);
        // Minimum stay is the one of the arrival night.
        int minNights = rule(type, checkIn, rules).map(RateRule::getMinNights).orElse(1);
        boolean closed = nights.stream().anyMatch(n -> rule(type, n.date(), rules).map(RateRule::isClosed).orElse(false));
        return new Quote(nights, total, minNights, closed);
    }

    private static Optional<RateRule> rule(RoomType type, LocalDate night, List<RateRule> rules) {
        return rules.stream().filter(r -> r.appliesTo(type.getId(), night)).max(PRECEDENCE);
    }
}
