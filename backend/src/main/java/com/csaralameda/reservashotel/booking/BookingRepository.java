package com.csaralameda.reservashotel.booking;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    Optional<Booking> findByIdAndPropertyId(Long id, Long propertyId);

    /** For changes that read totals first: two receptionists charging at once must not both see the old balance. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.id = :id and b.propertyId = :propertyId")
    Optional<Booking> lockOne(Long id, Long propertyId);

    Optional<Booking> findByCodeAndPropertyId(String code, Long propertyId);

    Optional<Booking> findByPropertyIdAndSourceAndExternalRef(Long propertyId, BookingSource source, String externalRef);

    List<Booking> findByIcalRoomId(Long roomId);

    @Query("select count(b) from Booking b where b.propertyId = :propertyId and b.incomplete = true and b.status not in (CANCELLED, NO_SHOW)")
    long countIncomplete(Long propertyId);

    boolean existsByCode(String code);

    List<Booking> findByGuestIdOrderByCheckInDesc(Long guestId);

    @EntityGraph(attributePaths = {"guest", "room", "room.roomType"})
    @Query("""
            select b from Booking b where b.propertyId = :propertyId and b.checkIn < :to and b.checkOut > :from
            and b.status not in (CANCELLED, NO_SHOW) order by b.checkIn, b.id
            """)
    List<Booking> findStays(Long propertyId, LocalDate from, LocalDate to);

    @EntityGraph(attributePaths = {"guest", "room", "room.roomType"})
    @Query("select b from Booking b where b.propertyId = :propertyId and b.checkIn = :date and b.status in (PENDING, CONFIRMED) order by b.id")
    List<Booking> findArrivals(Long propertyId, LocalDate date);

    @EntityGraph(attributePaths = {"guest", "room", "room.roomType"})
    List<Booking> findByPropertyIdAndStatusOrderByCheckOut(Long propertyId, BookingStatus status);

    @Query("select b from Booking b where b.room.id = :roomId and b.checkOut > :from and b.status not in (CANCELLED, NO_SHOW)")
    List<Booking> findUpcomingByRoom(Long roomId, LocalDate from);

    long countByPropertyIdAndStatus(Long propertyId, BookingStatus status);
}
