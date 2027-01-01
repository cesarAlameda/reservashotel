package com.csaralameda.reservashotel.auth;

public enum Role {
    /** Everything, in every property, including users. */
    ADMIN,
    /** Everything inside the assigned properties. */
    MANAGER,
    /** Bookings, guests, payments and invoices. */
    RECEPTIONIST,
    /** Room cleaning status only. */
    HOUSEKEEPING
}
