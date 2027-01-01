package com.csaralameda.reservashotel.rate;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RateRuleRepository extends JpaRepository<RateRule, Long> {

    List<RateRule> findByPropertyIdOrderByStartDate(Long propertyId);

    Optional<RateRule> findByIdAndPropertyId(Long id, Long propertyId);

    @Query("select r from RateRule r where r.propertyId = :propertyId and r.startDate <= :to and r.endDate >= :from")
    List<RateRule> findInRange(Long propertyId, LocalDate from, LocalDate to);
}
