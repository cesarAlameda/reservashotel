package com.csaralameda.reservashotel.booking;

public enum BookingSource {
    DIRECT, WEBSITE, PHONE, WALK_IN, BOOKING_COM, EXPEDIA, AIRBNB, AGENCY, OTHER;

    /** Sold by someone else, who is also the one writing to the guest. */
    public boolean intermediary() {
        return this == BOOKING_COM || this == EXPEDIA || this == AIRBNB || this == AGENCY;
    }
}
