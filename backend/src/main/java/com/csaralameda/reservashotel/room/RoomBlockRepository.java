package com.csaralameda.reservashotel.room;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RoomBlockRepository extends JpaRepository<RoomBlock, Long> {

    @Query("select b from RoomBlock b where b.propertyId = :propertyId and b.startDate < :to and b.endDate > :from")
    List<RoomBlock> findOverlapping(Long propertyId, LocalDate from, LocalDate to);

    List<RoomBlock> findByRoomIdAndSourceAndEndDateAfter(Long roomId, RoomBlock.Source source, LocalDate date);

    Optional<RoomBlock> findByIdAndPropertyId(Long id, Long propertyId);

    @Modifying
    @Query("delete from RoomBlock b where b.roomId = :roomId and b.source = ICAL")
    void deleteImported(Long roomId);
}
