package com.csaralameda.reservashotel.common;

import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Fixed-window limiter kept in memory. With several instances, put a shared limiter in the proxy as well. */
@Component
public class RateLimiter {

    private record Window(long endsAt, int hits) {
    }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public void hit(String key, int limit, Duration window) {
        long now = System.currentTimeMillis();
        Window w = windows.compute(key, (k, old) -> old == null || old.endsAt() <= now
                ? new Window(now + window.toMillis(), 1)
                : new Window(old.endsAt(), old.hits() + 1));
        if (w.hits() > limit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "too_many_requests", "Too many attempts. Wait a few minutes and try again");
        }
    }

    public void reset(String key) {
        windows.remove(key);
    }

    @Scheduled(fixedDelay = 300_000)
    void evictExpired() {
        long now = System.currentTimeMillis();
        windows.values().removeIf(w -> w.endsAt() <= now);
    }
}
