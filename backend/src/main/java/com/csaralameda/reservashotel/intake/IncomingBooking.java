package com.csaralameda.reservashotel.intake;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * A booking already made somewhere else.
 *
 * @param reference the number it has there; sending it again updates the same booking
 * @param roomType  name of the room type in this hotel; {@code roomTypeId} can be used instead
 * @param total     what the whole stay costs without extras, tax included; the hotel's own rates apply when missing
 * @param paid      what the guest has already paid; only read the first time
 */
public record IncomingBooking(
        @NotBlank @Size(max = 80) String reference,
        @NotBlank @Size(max = 80) String firstName,
        @NotBlank @Size(max = 120) String lastName,
        @Email @Size(max = 160) String email,
        @Size(max = 40) String phone,
        @Pattern(regexp = "[A-Z]{2}") String country,
        @NotNull LocalDate checkIn,
        @NotNull LocalDate checkOut,
        @Min(1) @Max(50) Integer adults,
        @Min(0) @Max(50) Integer children,
        Long roomTypeId,
        @Size(max = 80) String roomType,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal total,
        @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal paid,
        @Size(max = 1000) String specialRequests,
        @Size(max = 2) String language) {

    int adultsOrOne() {
        return adults == null ? 1 : adults;
    }

    int childrenOrNone() {
        return children == null ? 0 : children;
    }
}
