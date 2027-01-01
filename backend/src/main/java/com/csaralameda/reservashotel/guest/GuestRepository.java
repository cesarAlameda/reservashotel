package com.csaralameda.reservashotel.guest;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface GuestRepository extends JpaRepository<Guest, Long> {

    /** {@code pattern} must be a lowercase LIKE pattern. */
    @Query("""
            select g from Guest g where g.propertyId = :propertyId and g.anonymized = false and (
                lower(concat(g.firstName, ' ', g.lastName)) like :pattern escape '!'
                or lower(coalesce(g.email, '')) like :pattern escape '!'
                or coalesce(g.phone, '') like :pattern escape '!'
                or lower(coalesce(g.documentNumber, '')) like :pattern escape '!')
            """)
    Page<Guest> search(Long propertyId, String pattern, Pageable page);

    Optional<Guest> findByIdAndPropertyId(Long id, Long propertyId);

    @Query("select g from Guest g where g.propertyId = :propertyId and lower(g.email) = lower(:email) order by g.id")
    List<Guest> findByEmail(Long propertyId, String email);
}
