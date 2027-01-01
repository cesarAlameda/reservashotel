package com.csaralameda.reservashotel.auth;

import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextImpl;

import java.util.List;

/** Something that is not a person, such as an API key or the calendar sync. It has no roles; it only signs the history. */
public class SystemActor extends AbstractAuthenticationToken {

    private final String name;

    private SystemActor(String name) {
        super(List.of());
        this.name = name;
        setAuthenticated(true);
    }

    public static void become(String name) {
        SecurityContextHolder.setContext(new SecurityContextImpl(new SystemActor(name)));
    }

    @Override
    public Object getCredentials() {
        return "";
    }

    @Override
    public Object getPrincipal() {
        return name;
    }

    @Override
    public String getName() {
        return name;
    }
}
