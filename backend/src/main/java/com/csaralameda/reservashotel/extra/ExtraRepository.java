package com.csaralameda.reservashotel.extra;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExtraRepository extends JpaRepository<Extra, Long> {

    List<Extra> findByPropertyIdOrderByName(Long propertyId);

    Optional<Extra> findByIdAndPropertyId(Long id, Long propertyId);
}
