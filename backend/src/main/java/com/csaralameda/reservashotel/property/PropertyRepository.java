package com.csaralameda.reservashotel.property;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface PropertyRepository extends JpaRepository<Property, Long> {

    List<Property> findAllByOrderByName();

    /** A hotel still without rooms stays out of the public list. */
    @Query("select p from Property p where p.onlineBooking = true and exists (select r.id from Room r where r.propertyId = p.id and r.active = true) order by p.name")
    List<Property> findOpenForBooking();

    Optional<Property> findBySlugAndOnlineBookingTrue(String slug);

    /** Serialises invoice numbering, which must be gapless. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Property p where p.id = :id")
    Optional<Property> lockById(Long id);
}
