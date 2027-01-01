package com.csaralameda.reservashotel.booking;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

/** Money received. Refunds are negative: payments are never edited or deleted. */
@Entity
@Table(name = "payments")
@Getter
@Setter
public class Payment {

    public enum Method {
        CASH, CARD, TRANSFER, ONLINE, OTHER
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    private Booking booking;
    private BigDecimal amount;
    @Enumerated(EnumType.STRING)
    private Method method;
    private String reference;
    private String createdBy;
    private Instant createdAt = Instant.now();
}
