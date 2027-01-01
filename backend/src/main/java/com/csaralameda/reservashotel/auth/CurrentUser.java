package com.csaralameda.reservashotel.auth;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

/** Authentication backed by the user row, loaded on each request so that revoking access is immediate. */
public class CurrentUser extends AbstractAuthenticationToken {

    private final transient User user;

    CurrentUser(User user) {
        super(List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name())));
        this.user = user;
        setAuthenticated(true);
    }

    public static User get() {
        if (SecurityContextHolder.getContext().getAuthentication() instanceof CurrentUser c) {
            return c.user;
        }
        throw new IllegalStateException("No authenticated user");
    }

    public static String nameOr(String fallback) {
        return SecurityContextHolder.getContext().getAuthentication() instanceof CurrentUser c ? c.user.getFullName() : fallback;
    }

    @Override
    public Object getCredentials() {
        return "";
    }

    @Override
    public Object getPrincipal() {
        return user;
    }

    @Override
    public String getName() {
        return user.getEmail();
    }
}
