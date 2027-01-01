package com.csaralameda.reservashotel.rate;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;

/** A season or offer. Both dates are inclusive nights. */
@Entity
@Table(name = "rate_rules")
@Getter
@Setter
public class RateRule {

    public enum Adjustment {
        /** {@code amount} is the price of the night. */
        FIXED,
        /** {@code amount} is a signed percentage over the base price. */
        PERCENT
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    /** Null applies to every room type. */
    private Long roomTypeId;
    private String name;
    private LocalDate startDate;
    private LocalDate endDate;
    /** Bit 0 is Monday, bit 6 is Sunday. */
    private int weekdays = 127;
    @Enumerated(EnumType.STRING)
    private Adjustment adjustment;
    private BigDecimal amount;
    private int minNights = 1;
    private boolean closed;
    private int priority;

    public boolean appliesTo(Long typeId, LocalDate night) {
        return (roomTypeId == null || roomTypeId.equals(typeId))
                && !night.isBefore(startDate) && !night.isAfter(endDate)
                && (weekdays >> (night.getDayOfWeek().getValue() - 1) & 1) == 1;
    }

    public BigDecimal priceFor(BigDecimal base) {
        BigDecimal price = adjustment == Adjustment.FIXED ? amount
                : base.add(base.multiply(amount).divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP));
        return price.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }
}
