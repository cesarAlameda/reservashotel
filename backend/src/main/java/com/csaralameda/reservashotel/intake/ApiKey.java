package com.csaralameda.reservashotel.intake;

import com.csaralameda.reservashotel.booking.BookingSource;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/** Lets another system register bookings in one hotel, always under the same channel. Only the hash is stored. */
@Entity
@Table(name = "api_keys")
@Getter
@Setter
public class ApiKey {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private String name;
    @Enumerated(EnumType.STRING)
    private BookingSource source;
    private String keyHash;
    /** First characters, so staff can tell keys apart. */
    private String hint;
    private Instant lastUsedAt;
    private Instant createdAt = Instant.now();
}
