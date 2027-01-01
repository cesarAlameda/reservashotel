package com.csaralameda.reservashotel.auth;

import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.config.AppProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    public record Session(User user, String accessToken, String refreshToken) {
    }

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwt;
    private final AppProperties props;

    /** Compared against when the account does not exist, so timing does not reveal which emails are registered. */
    private String dummyHash;

    @Transactional
    public Session login(String email, String password) {
        User user = users.findByEmail(normalize(email)).orElse(null);
        if (dummyHash == null) {
            dummyHash = encoder.encode("timing-equaliser");
        }
        boolean matches = encoder.matches(password, user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches || !user.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "bad_credentials", "Wrong email or password");
        }
        return open(user);
    }

    /** Refresh tokens are single use: each refresh replaces the token. */
    @Transactional
    public Session refresh(String token) {
        RefreshToken stored = token == null ? null : refreshTokens.findByTokenHash(sha256(token)).orElse(null);
        if (stored == null || stored.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "session_expired", "Your session has expired");
        }
        refreshTokens.delete(stored);
        User user = users.findById(stored.getUserId()).filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "session_expired", "Your session has expired"));
        return open(user);
    }

    @Transactional
    public void logout(String token) {
        if (token != null) {
            refreshTokens.findByTokenHash(sha256(token)).ifPresent(refreshTokens::delete);
        }
    }

    @Transactional
    public Session changePassword(Long userId, String current, String next) {
        User user = users.findById(userId).orElseThrow();
        if (!encoder.matches(current, user.getPasswordHash())) {
            throw ApiException.badRequest("wrong_password", "The current password is not correct");
        }
        setPassword(user, next);
        return open(user);
    }

    /** Sets the password and closes every open session of that user. */
    @Transactional
    public void setPassword(User user, String password) {
        user.setPasswordHash(encoder.encode(password));
        revoke(user);
    }

    @Transactional
    public void revoke(User user) {
        user.setTokenVersion(user.getTokenVersion() + 1);
        users.save(user);
        if (user.getId() != null) {
            refreshTokens.deleteAllOf(user.getId());
        }
    }

    @Transactional
    @Scheduled(cron = "0 30 3 * * *")
    public void purgeExpired() {
        refreshTokens.deleteExpired(Instant.now());
    }

    public static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private Session open(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(now.plus(Duration.ofMinutes(props.accessTokenMinutes())))
                .claim("ver", user.getTokenVersion())
                .build();
        String access = jwt.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String refresh = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        RefreshToken stored = new RefreshToken();
        stored.setUserId(user.getId());
        stored.setTokenHash(sha256(refresh));
        stored.setExpiresAt(now.plus(Duration.ofDays(props.refreshTokenDays())));
        refreshTokens.save(stored);
        return new Session(user, access, refresh);
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
