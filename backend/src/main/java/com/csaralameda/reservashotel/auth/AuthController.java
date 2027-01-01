package com.csaralameda.reservashotel.auth;

import com.csaralameda.reservashotel.common.RateLimiter;
import com.csaralameda.reservashotel.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private static final String COOKIE = "rh_refresh";

    public record LoginRequest(@NotBlank String email, @NotBlank String password) {
    }

    public record PasswordRequest(@NotBlank String current, @NotBlank @Size(min = 10, max = 72) String next) {
    }

    public record UserView(Long id, String email, String fullName, Role role, boolean active, Set<Long> propertyIds) {
        public static UserView of(User u) {
            return new UserView(u.getId(), u.getEmail(), u.getFullName(), u.getRole(), u.isActive(), Set.copyOf(u.getPropertyIds()));
        }
    }

    public record SessionView(String accessToken, UserView user) {
    }

    private final AuthService auth;
    private final RateLimiter limiter;
    private final AppProperties props;

    @PostMapping("/login")
    public ResponseEntity<SessionView> login(@Valid @RequestBody LoginRequest body, HttpServletRequest request) {
        String key = "login:" + request.getRemoteAddr() + ":" + AuthService.normalize(body.email());
        limiter.hit("login-ip:" + request.getRemoteAddr(), 50, Duration.ofMinutes(15));
        limiter.hit(key, 8, Duration.ofMinutes(15));
        AuthService.Session session = auth.login(body.email(), body.password());
        limiter.reset(key);
        return respond(session, request);
    }

    @PostMapping("/refresh")
    public ResponseEntity<SessionView> refresh(@CookieValue(name = COOKIE, required = false) String token, HttpServletRequest request) {
        return respond(auth.refresh(token), request);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = COOKIE, required = false) String token, HttpServletRequest request) {
        auth.logout(token);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO, request)).build();
    }

    @GetMapping("/me")
    public UserView me() {
        return UserView.of(CurrentUser.get());
    }

    @PutMapping("/password")
    public ResponseEntity<SessionView> password(@Valid @RequestBody PasswordRequest body, HttpServletRequest request) {
        return respond(auth.changePassword(CurrentUser.get().getId(), body.current(), body.next()), request);
    }

    private ResponseEntity<SessionView> respond(AuthService.Session s, HttpServletRequest request) {
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie(s.refreshToken(), Duration.ofDays(props.refreshTokenDays()), request))
                .body(new SessionView(s.accessToken(), UserView.of(s.user())));
    }

    private static String cookie(String value, Duration maxAge, HttpServletRequest request) {
        return ResponseCookie.from(COOKIE, value)
                .httpOnly(true).secure(request.isSecure()).sameSite("Strict")
                .path("/api/v1/auth").maxAge(maxAge).build().toString();
    }
}
