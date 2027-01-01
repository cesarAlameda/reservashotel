package com.csaralameda.reservashotel.notification;

public record BookingNotification(Long bookingId, Kind kind) {

    public enum Kind {
        RECEIVED, CONFIRMED, CANCELLED
    }
}
