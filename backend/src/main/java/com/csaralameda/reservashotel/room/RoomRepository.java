package com.csaralameda.reservashotel.room;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public interface RoomRepository extends JpaRepository<Room, Long> {

    @Query("select r from Room r join fetch r.roomType where r.propertyId = :propertyId order by r.floor, r.number")
    List<Room> findAllOf(Long propertyId);

    @Query("select r from Room r join fetch r.roomType where r.id = :id and r.propertyId = :propertyId")
    Optional<Room> findOne(Long id, Long propertyId);

    Optional<Room> findByIcalTokenAndActiveTrue(UUID token);

    List<Room> findByIcalImportUrlIsNotNullAndActiveTrue();

    /** Whoever sells or blocks a room holds this lock while checking that it is free. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Room r where r.id = :id")
    Optional<Room> lockById(Long id);

    /** Rooms taken on at least one night of [from, to). */
    @Query("""
            select r.id from Room r where r.propertyId = :propertyId and (
                exists (select 1 from Booking b where b.room = r and b.checkIn < :to and b.checkOut > :from
                        and b.status not in (CANCELLED, NO_SHOW) and b.id <> :ignoreBookingId)
                or exists (select 1 from RoomBlock k where k.roomId = r.id and k.startDate < :to and k.endDate > :from))
            """)
    Set<Long> findBusyIds(Long propertyId, LocalDate from, LocalDate to, Long ignoreBookingId);
}
