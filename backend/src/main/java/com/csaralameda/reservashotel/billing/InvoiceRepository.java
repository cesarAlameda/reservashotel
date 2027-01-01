package com.csaralameda.reservashotel.billing;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    List<Invoice> findByBookingIdOrderById(Long bookingId);

    Page<Invoice> findByPropertyIdOrderByIdDesc(Long propertyId, Pageable page);

    Optional<Invoice> findByIdAndPropertyId(Long id, Long propertyId);

    boolean existsByRectifiesId(Long id);

    /** An invoice counts until a credit note reverses it. */
    @Query("""
            select count(i) > 0 from Invoice i where i.bookingId = :bookingId and i.kind = INVOICE
            and not exists (select 1 from Invoice c where c.rectifies = i)
            """)
    boolean existsActive(Long bookingId);

    @Query("select coalesce(max(i.sequence), 0) from Invoice i where i.propertyId = :propertyId and i.kind = :kind and i.fiscalYear = :year")
    int lastSequence(Long propertyId, Invoice.Kind kind, int year);
}
