package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.extra.Extra;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "booking_charges")
@Getter
@Setter
public class BookingCharge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    private Booking booking;
    @ManyToOne(fetch = FetchType.LAZY)
    private Extra extra;
    private String description;
    private int quantity;
    private BigDecimal unitPrice;
    private BigDecimal amount;
    private Instant createdAt = Instant.now();

    public void price(int quantity, BigDecimal unitPrice) {
        this.quantity = quantity;
        this.unitPrice = unitPrice;
        this.amount = unitPrice.multiply(BigDecimal.valueOf(quantity));
    }
}
