package com.csaralameda.reservashotel.booking;

import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.room.Room;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.math.RoundingMode;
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
    /** The number this booking has in the channel that sold it. */
    private String externalRef;
    /** Arrived without the guest's details or the price, as calendars do. */
    private boolean incomplete;
    /** The room whose imported calendar brought this booking. It can be moved to another room later. */
    private Long icalRoomId;
    private String icalUid;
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

    /** Spreads a price agreed for the whole stay; the last night takes the odd cents. */
    public void priceStay(BigDecimal total) {
        int n = nightCount();
        BigDecimal each = total.divide(BigDecimal.valueOf(n), 2, RoundingMode.DOWN);
        BigDecimal last = total.subtract(each.multiply(BigDecimal.valueOf(n - 1L)));
        priceNights(checkIn.datesUntil(checkOut).map(d -> new BookingNight(d, d.equals(checkOut.minusDays(1)) ? last : each)).toList());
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
