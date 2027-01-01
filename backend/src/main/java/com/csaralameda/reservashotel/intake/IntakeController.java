package com.csaralameda.reservashotel.intake;

import com.csaralameda.reservashotel.auth.SystemActor;
import com.csaralameda.reservashotel.booking.AvailabilityService;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingStatus;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.RateLimiter;
import com.csaralameda.reservashotel.room.RoomType;
import com.csaralameda.reservashotel.room.RoomTypeRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** For other systems: the hotel's website, an agency or a channel manager. The key tells which hotel and channel. */
@RestController
@RequestMapping("/api/v1/intake")
@RequiredArgsConstructor
@Transactional
public class IntakeController {

    private static final String HEADER = "X-Api-Key";

    public record TypeView(Long id, String name, int capacity) {
    }

    public record FreeView(Long roomTypeId, String roomType, int roomsLeft, BigDecimal total) {
    }

    public record Receipt(IntakeService.Outcome outcome, String reference, String code, BookingStatus status, String roomType, String room,
                          LocalDate checkIn, LocalDate checkOut, BigDecimal total) {
        static Receipt of(IntakeService.Outcome outcome, Booking b) {
            return new Receipt(outcome, b.getExternalRef(), b.getCode(), b.getStatus(), b.getRoom().getRoomType().getName(), b.getRoom().getNumber(),
                    b.getCheckIn(), b.getCheckOut(), b.total());
        }
    }

    private final ApiKeyRepository keys;
    private final IntakeService intake;
    private final RoomTypeRepository types;
    private final AvailabilityService availability;
    private final RateLimiter limiter;

    @GetMapping("/room-types")
    public List<TypeView> roomTypes(@RequestHeader(name = HEADER, required = false) String secret, HttpServletRequest request) {
        return types.findByPropertyIdOrderByBasePrice(key(secret, request).getPropertyId()).stream().filter(RoomType::isActive)
                .map(t -> new TypeView(t.getId(), t.getName(), t.getCapacity())).toList();
    }

    @GetMapping("/availability")
    public List<FreeView> availability(@RequestHeader(name = HEADER, required = false) String secret, @RequestParam LocalDate checkIn,
                                       @RequestParam LocalDate checkOut, @RequestParam(defaultValue = "1") int people, HttpServletRequest request) {
        return availability.search(key(secret, request).getPropertyId(), checkIn, checkOut, people).stream()
                .map(o -> new FreeView(o.type().getId(), o.type().getName(), o.rooms().size(), o.quote().total())).toList();
    }

    @PostMapping("/bookings")
    public ResponseEntity<Receipt> register(@RequestHeader(name = HEADER, required = false) String secret, @Valid @RequestBody IncomingBooking body,
                                            HttpServletRequest request) {
        ApiKey key = key(secret, request);
        IntakeService.Result r = intake.register(key.getPropertyId(), key.getSource(), body);
        return ResponseEntity.status(r.outcome() == IntakeService.Outcome.CREATED ? HttpStatus.CREATED : HttpStatus.OK)
                .body(Receipt.of(r.outcome(), r.booking()));
    }

    @GetMapping("/bookings/{reference}")
    public Receipt get(@RequestHeader(name = HEADER, required = false) String secret, @PathVariable String reference, HttpServletRequest request) {
        ApiKey key = key(secret, request);
        return Receipt.of(IntakeService.Outcome.UNCHANGED, intake.find(key.getPropertyId(), key.getSource(), reference)
                .orElseThrow(() -> ApiException.notFound("Booking")));
    }

    @DeleteMapping("/bookings/{reference}")
    public Receipt cancel(@RequestHeader(name = HEADER, required = false) String secret, @PathVariable String reference, HttpServletRequest request) {
        ApiKey key = key(secret, request);
        IntakeService.Result r = intake.cancel(key.getPropertyId(), key.getSource(), reference);
        return Receipt.of(r.outcome(), r.booking());
    }

    private ApiKey key(String secret, HttpServletRequest request) {
        ApiKey key = secret == null ? null : keys.findByKeyHash(ApiKeyController.hash(secret.trim())).orElse(null);
        if (key == null) {
            limiter.hit("intake-bad:" + request.getRemoteAddr(), 30, Duration.ofMinutes(15));
            throw new ApiException(HttpStatus.UNAUTHORIZED, "bad_api_key", "Send a valid key in the " + HEADER + " header");
        }
        limiter.hit("intake:" + key.getId(), 300, Duration.ofMinutes(1));
        key.setLastUsedAt(Instant.now());
        SystemActor.become(key.getName());
        return key;
    }
}
