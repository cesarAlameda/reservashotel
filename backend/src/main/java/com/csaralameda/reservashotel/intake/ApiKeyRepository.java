package com.csaralameda.reservashotel.intake;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ApiKeyRepository extends JpaRepository<ApiKey, Long> {

    List<ApiKey> findByPropertyIdOrderByName(Long propertyId);

    Optional<ApiKey> findByIdAndPropertyId(Long id, Long propertyId);

    Optional<ApiKey> findByKeyHash(String keyHash);
}
