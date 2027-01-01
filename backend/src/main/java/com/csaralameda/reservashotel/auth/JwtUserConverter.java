package com.csaralameda.reservashotel.auth;

import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class JwtUserConverter implements Converter<Jwt, AbstractAuthenticationToken> {

    private final UserRepository users;

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        return users.findById(Long.valueOf(jwt.getSubject()))
                .filter(u -> u.isActive() && jwt.getClaim("ver") instanceof Number v && v.intValue() == u.getTokenVersion())
                .map(CurrentUser::new)
                .orElseThrow(() -> new InvalidBearerTokenException("Session revoked"));
    }
}
