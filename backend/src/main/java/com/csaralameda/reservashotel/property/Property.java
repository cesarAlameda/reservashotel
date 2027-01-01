package com.csaralameda.reservashotel.property;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

@Entity
@Table(name = "properties")
@Getter
@Setter
public class Property {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    private String name;
    private String tagline;
    @Column(columnDefinition = "text")
    private String description;
    private String address;
    private String city;
    private String country = "ES";
    private String phone;
    private String email;
    private String currency = "EUR";
    private String timezone = "Europe/Madrid";
    private LocalTime checkInTime = LocalTime.of(15, 0);
    private LocalTime checkOutTime = LocalTime.of(12, 0);
    private String taxName = "IVA";
    /** Percentage. Prices everywhere include it. */
    private BigDecimal taxRate = BigDecimal.TEN;
    private String legalName;
    private String taxId;
    private String invoicePrefix = "F";
    private int freeCancelHours = 48;
    /** The optional booking website. */
    private boolean onlineBooking;
    private boolean autoConfirmOnline = true;
    private String coverUrl;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public ZoneId zone() {
        return ZoneId.of(timezone);
    }

    /** The date at the hotel, which is not necessarily the date on the server. */
    public LocalDate today() {
        return LocalDate.now(zone());
    }
}
