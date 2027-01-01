package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.room.Room;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "bookings")
@Getter
@Setter
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String code;
    private Long propertyId;
    @ManyToOne(fetch = FetchType.LAZY)
    private Room room;
    @ManyToOne(fetch = FetchType.LAZY)
    private Guest guest;
    private LocalDate checkIn;
    /** Exclusive: the guest does not sleep here on this date. */
    private LocalDate checkOut;
    private int adults;
    private int children;
    @Enumerated(EnumType.STRING)
    private BookingStatus status;
    @Enumerated(EnumType.STRING)
    private BookingSource source;
    private BigDecimal roomTotal = BigDecimal.ZERO;
    private String specialRequests;
    private String notes;
    private String language = "es";
    private Instant checkedInAt;
    private Instant checkedOutAt;
    private Instant cancelledAt;
    @Version
    private long version;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    @ElementCollection
    @CollectionTable(name = "booking_nights", joinColumns = @JoinColumn(name = "booking_id"))
    @OrderBy("night")
    private List<BookingNight> nights = new ArrayList<>();

    @OneToMany(mappedBy = "booking", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<BookingCharge> charges = new ArrayList<>();

    @OneToMany(mappedBy = "booking", cascade = CascadeType.PERSIST)
    @OrderBy("id")
    private List<Payment> payments = new ArrayList<>();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public int nightCount() {
        return (int) ChronoUnit.DAYS.between(checkIn, checkOut);
    }

    public int people() {
        return adults + children;
    }

    public void priceNights(List<BookingNight> priced) {
        nights.clear();
        nights.addAll(priced);
        roomTotal = priced.stream().map(BookingNight::price).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** What the guest owes in total. A cancelled stay only owes its charges, such as a cancellation fee. */
    public BigDecimal total() {
        BigDecimal extras = charges.stream().map(BookingCharge::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return status.voided() ? extras : roomTotal.add(extras);
    }

    public BigDecimal paid() {
        return payments.stream().map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public BigDecimal balance() {
        return total().subtract(paid());
    }

    public void addCharge(BookingCharge charge) {
        charge.setBooking(this);
        charges.add(charge);
    }
}
