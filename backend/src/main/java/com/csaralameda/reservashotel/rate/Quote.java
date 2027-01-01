package com.csaralameda.reservashotel.rate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record Quote(List<Night> nights, BigDecimal total, int minNights, boolean closed) {

    public record Night(LocalDate date, BigDecimal price) {
    }

    public boolean sellable() {
        return !closed && nights.size() >= minNights;
    }
}
