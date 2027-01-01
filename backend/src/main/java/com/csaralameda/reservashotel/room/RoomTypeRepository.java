package com.csaralameda.reservashotel.room;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoomTypeRepository extends JpaRepository<RoomType, Long> {

    List<RoomType> findByPropertyIdOrderByBasePrice(Long propertyId);

    Optional<RoomType> findByIdAndPropertyId(Long id, Long propertyId);
}
