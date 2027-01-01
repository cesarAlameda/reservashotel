package com.csaralameda.reservashotel.auth;

/** Role expressions used by the controllers, so the permission matrix lives in one place. */
public final class Access {

    public static final String ADMIN = "hasRole('ADMIN')";
    public static final String MANAGEMENT = "hasAnyRole('ADMIN', 'MANAGER')";
    public static final String FRONT_DESK = "hasAnyRole('ADMIN', 'MANAGER', 'RECEPTIONIST')";
    public static final String STAFF = "isAuthenticated()";

    private Access() {
    }
}
