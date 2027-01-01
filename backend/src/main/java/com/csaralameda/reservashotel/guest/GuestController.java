package com.csaralameda.reservashotel.guest;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.booking.BookingStatus;
import com.csaralameda.reservashotel.booking.BookingViews.BookingSummary;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.AuditService;
import com.csaralameda.reservashotel.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}/guests")
@PreAuthorize(Access.FRONT_DESK)
@RequiredArgsConstructor
public class GuestController {

    public record GuestFile(Guest guest, List<BookingSummary> bookings) {
    }

    private final GuestRepository guests;
    private final BookingRepository bookings;
    private final AuditService audit;

    @GetMapping
    public PageResponse<Guest> search(@PathVariable Long propertyId, @RequestParam(defaultValue = "") String q,
                                      @RequestParam(defaultValue = "0") int page) {
        return PageResponse.of(guests.search(propertyId, likePattern(q),
                PageRequest.of(Math.max(page, 0), 25, Sort.by("lastName", "firstName", "id"))), g -> g);
    }

    /** The guest and every stay. Also serves as the data export a guest may request under GDPR. */
    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public GuestFile get(@PathVariable Long propertyId, @PathVariable Long id) {
        return new GuestFile(find(propertyId, id),
                bookings.findByGuestIdOrderByCheckInDesc(id).stream().map(BookingSummary::of).toList());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Guest create(@PathVariable Long propertyId, @Valid @RequestBody GuestRequest body) {
        Guest guest = new Guest();
        guest.setPropertyId(propertyId);
        return guests.save(body.applyTo(guest));
    }

    @PutMapping("/{id}")
    public Guest update(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody GuestRequest body) {
        Guest guest = find(propertyId, id);
        if (guest.isAnonymized()) {
            throw ApiException.conflict("anonymized", "This guest's data was erased");
        }
        return guests.save(body.applyTo(guest));
    }

    @PostMapping("/{id}/anonymize")
    @PreAuthorize(Access.MANAGEMENT)
    @Transactional
    public Guest anonymize(@PathVariable Long propertyId, @PathVariable Long id) {
        Guest guest = find(propertyId, id);
        List<Booking> stays = bookings.findByGuestIdOrderByCheckInDesc(id);
        if (stays.stream().anyMatch(b -> Set.of(BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN).contains(b.getStatus()))) {
            throw ApiException.conflict("active_bookings", "The guest still has active bookings");
        }
        guest.anonymize();
        stays.forEach(b -> {
            b.setNotes(null);
            b.setSpecialRequests(null);
        });
        audit.record(propertyId, "GUEST", id, "ANONYMIZED", null);
        return guest;
    }

    private Guest find(Long propertyId, Long id) {
        return guests.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Guest"));
    }

    public static String likePattern(String q) {
        return "%" + q.trim().toLowerCase(Locale.ROOT).replaceAll("([!%_])", "!$1") + "%";
    }
}
