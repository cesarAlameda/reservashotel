package com.csaralameda.reservashotel.booking;

import jakarta.persistence.Embeddable;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Price agreed for one night. Later changes to the rates do not affect it. */
@Embeddable
public record BookingNight(LocalDate night, BigDecimal price) {
}
