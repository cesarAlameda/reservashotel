package com.csaralameda.reservashotel.booking;

public enum BookingStatus {
    PENDING, CONFIRMED, CHECKED_IN, CHECKED_OUT, CANCELLED, NO_SHOW;

    /** The guest has not arrived yet, so the booking can still be dropped. */
    public boolean upcoming() {
        return this == PENDING || this == CONFIRMED;
    }

    public boolean voided() {
        return this == CANCELLED || this == NO_SHOW;
    }
}
