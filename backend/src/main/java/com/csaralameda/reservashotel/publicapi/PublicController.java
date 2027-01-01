package com.csaralameda.reservashotel.publicapi;

import com.csaralameda.reservashotel.booking.*;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.RateLimiter;
import com.csaralameda.reservashotel.extra.Extra;
import com.csaralameda.reservashotel.extra.ExtraRepository;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.guest.GuestRepository;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomRepository;
import com.csaralameda.reservashotel.room.RoomType;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Stream;

/** What an anonymous visitor can do. Nothing here exposes room assignments, guests or staff data. */
@RestController
@RequestMapping("/api/v1/public/properties")
@RequiredArgsConstructor
public class PublicController {

    private static final int MAX_MONTHS_AHEAD = 18;

    public record PropertyCard(String slug, String name, String tagline, String city, String country, String coverUrl) {
    }

    public record TypeView(Long id, String name, String description, int capacity, String beds, Integer sizeSqm, List<String> amenities,
                           String photoUrl, BigDecimal basePrice) {
    }

    public record ExtraView(Long id, String name, String description, BigDecimal price, Extra.ChargeMode chargeMode) {
    }

    /** {@code floors}: rooms on each floor from bottom to top, used to draw the building. */
    public record PropertyPage(String slug, String name, String tagline, String description, String address, String city, String country,
                               String phone, String email, String currency, String timezone, LocalTime checkInTime, LocalTime checkOutTime, String taxName,
                               int freeCancelHours, String coverUrl, LocalDate today, List<Integer> floors, List<TypeView> roomTypes, List<ExtraView> extras) {
    }

    public record PublicOffer(Long roomTypeId, int roomsLeft, BigDecimal total, BigDecimal perNight, int minNights, boolean sellable) {
    }

    public record BookRequest(
            @NotNull Long roomTypeId, @NotNull LocalDate checkIn, @NotNull LocalDate checkOut,
            @Min(1) @Max(20) int adults, @Min(0) @Max(20) int children, @Size(max = 20) List<Long> extraIds,
            @NotBlank @Size(max = 80) String firstName, @NotBlank @Size(max = 120) String lastName,
            @NotBlank @Email @Size(max = 160) String email, @NotBlank @Size(max = 40) String phone,
            @Size(max = 1000) String specialRequests, String language, @AssertTrue boolean acceptsPrivacy) {
    }

    public record LookupRequest(@NotBlank @Size(max = 12) String code, @NotBlank @Size(max = 160) String email) {
    }

    public record Line(String description, int quantity, BigDecimal amount) {
    }

    public record PublicBooking(String code, BookingStatus status, String guestName, String roomTypeName, LocalDate checkIn, LocalDate checkOut,
                                int nights, int adults, int children, List<Line> extras, BigDecimal roomTotal, BigDecimal total, BigDecimal balance,
                                ZonedDateTime freeCancelUntil, boolean cancellable) {
    }

    private final PropertyRepository properties;
    private final RoomRepository rooms;
    private final ExtraRepository extras;
    private final GuestRepository guests;
    private final BookingRepository bookings;
    private final BookingService service;
    private final AvailabilityService availability;
    private final RateLimiter limiter;

    @GetMapping
    public List<PropertyCard> list() {
        return properties.findOpenForBooking().stream()
                .map(p -> new PropertyCard(p.getSlug(), p.getName(), p.getTagline(), p.getCity(), p.getCountry(), p.getCoverUrl())).toList();
    }

    @GetMapping("/{slug}")
    @Transactional(readOnly = true)
    public PropertyPage page(@PathVariable String slug) {
        Property p = property(slug);
        List<Room> active = rooms.findAllOf(p.getId()).stream().filter(r -> r.isActive() && r.getRoomType().isActive()).toList();
        List<Integer> floors = active.stream().map(Room::getFloor).distinct().sorted()
                .map(f -> (int) active.stream().filter(r -> r.getFloor() == f).count()).toList();
        List<TypeView> types = active.stream().map(Room::getRoomType).distinct()
                .sorted(Comparator.comparing(RoomType::getBasePrice))
                .map(t -> new TypeView(t.getId(), t.getName(), t.getDescription(), t.getCapacity(), t.getBeds(), t.getSizeSqm(),
                        Stream.of(t.getAmenities().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList(), t.getPhotoUrl(), t.getBasePrice())).toList();
        List<ExtraView> offered = extras.findByPropertyIdOrderByName(p.getId()).stream().filter(e -> e.isActive() && e.isBookable())
                .map(e -> new ExtraView(e.getId(), e.getName(), e.getDescription(), e.getPrice(), e.getChargeMode())).toList();
        return new PropertyPage(p.getSlug(), p.getName(), p.getTagline(), p.getDescription(), p.getAddress(), p.getCity(), p.getCountry(), p.getPhone(),
                p.getEmail(), p.getCurrency(), p.getTimezone(), p.getCheckInTime(), p.getCheckOutTime(), p.getTaxName(), p.getFreeCancelHours(), p.getCoverUrl(),
                p.today(), floors, types, offered);
    }

    @GetMapping("/{slug}/availability")
    public List<PublicOffer> availability(@PathVariable String slug, @RequestParam LocalDate checkIn, @RequestParam LocalDate checkOut,
                                          @RequestParam(defaultValue = "2") int people) {
        Property p = property(slug);
        requireBookable(p, checkIn, checkOut);
        return availability.search(p.getId(), checkIn, checkOut, people).stream()
                .map(o -> new PublicOffer(o.type().getId(), o.rooms().size(), o.quote().total(),
                        o.quote().total().divide(BigDecimal.valueOf(o.quote().nights().size()), 2, RoundingMode.HALF_UP),
                        o.quote().minNights(), o.quote().sellable() && !o.rooms().isEmpty())).toList();
    }

    @PostMapping("/{slug}/bookings")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public PublicBooking book(@PathVariable String slug, @Valid @RequestBody BookRequest r, HttpServletRequest request) {
        limiter.hit("book:" + request.getRemoteAddr(), 15, Duration.ofHours(1));
        Property p = property(slug);
        requireBookable(p, r.checkIn(), r.checkOut());
        // A returning guest is recognised only on an exact match, and the stored file is never overwritten from here.
        Guest guest = guests.findByEmail(p.getId(), r.email().trim()).stream()
                .filter(g -> g.fullName().equalsIgnoreCase(r.firstName().trim() + " " + r.lastName().trim())).findFirst()
                .orElseGet(() -> {
                    Guest g = new Guest();
                    g.setPropertyId(p.getId());
                    g.setFirstName(r.firstName().trim());
                    g.setLastName(r.lastName().trim());
                    g.setEmail(r.email().trim());
                    g.setPhone(r.phone().trim());
                    return g;
                });
        Booking b = service.create(p.getId(), new BookingService.NewBooking(r.roomTypeId(), null, guest, r.checkIn(), r.checkOut(), r.adults(),
                r.children(), p.isAutoConfirmOnline() ? BookingStatus.CONFIRMED : BookingStatus.PENDING, BookingSource.WEBSITE, r.extraIds(), null, null,
                r.specialRequests(), null, r.language(), null, true, true));
        return view(p, b);
    }

    @PostMapping("/{slug}/bookings/lookup")
    @Transactional(readOnly = true)
    public PublicBooking lookup(@PathVariable String slug, @Valid @RequestBody LookupRequest r, HttpServletRequest request) {
        Property p = property(slug);
        return view(p, find(p, r, request));
    }

    @PostMapping("/{slug}/bookings/cancel")
    @Transactional
    public PublicBooking cancel(@PathVariable String slug, @Valid @RequestBody LookupRequest r, HttpServletRequest request) {
        Property p = property(slug);
        Booking b = find(p, r, request);
        if (!cancellable(p, b)) {
            throw ApiException.conflict("cancel_closed", "This booking can no longer be cancelled online. Contact the hotel");
        }
        return view(p, service.cancel(p.getId(), b.getId(), null));
    }

    private Booking find(Property p, LookupRequest r, HttpServletRequest request) {
        limiter.hit("lookup:" + request.getRemoteAddr(), 30, Duration.ofMinutes(15));
        return bookings.findByCodeAndPropertyId(r.code().trim().toUpperCase(Locale.ROOT), p.getId())
                .filter(b -> r.email().trim().equalsIgnoreCase(b.getGuest().getEmail()))
                .orElseThrow(() -> ApiException.notFound("Booking"));
    }

    private Property property(String slug) {
        return properties.findBySlugAndOnlineBookingTrue(slug).orElseThrow(() -> ApiException.notFound("Hotel"));
    }

    private static void requireBookable(Property p, LocalDate checkIn, LocalDate checkOut) {
        if (checkIn.isBefore(p.today())) {
            throw ApiException.badRequest("past_date", "The arrival date has already passed");
        }
        if (checkOut.isAfter(p.today().plusMonths(MAX_MONTHS_AHEAD))) {
            throw ApiException.badRequest("too_far", "Bookings are open up to " + MAX_MONTHS_AHEAD + " months ahead");
        }
        AvailabilityService.validateDates(checkIn, checkOut);
    }

    private static ZonedDateTime freeCancelUntil(Property p, Booking b) {
        return b.getCheckIn().atTime(p.getCheckInTime()).atZone(p.zone()).minusHours(p.getFreeCancelHours());
    }

    private static boolean cancellable(Property p, Booking b) {
        return b.getStatus().upcoming() && ZonedDateTime.now().isBefore(freeCancelUntil(p, b));
    }

    private static PublicBooking view(Property p, Booking b) {
        return new PublicBooking(b.getCode(), b.getStatus(), b.getGuest().fullName(), b.getRoom().getRoomType().getName(), b.getCheckIn(), b.getCheckOut(),
                b.nightCount(), b.getAdults(), b.getChildren(),
                b.getCharges().stream().map(c -> new Line(c.getDescription(), c.getQuantity(), c.getAmount())).toList(),
                b.getRoomTotal(), b.total(), b.balance(), freeCancelUntil(p, b), cancellable(p, b));
    }
}
