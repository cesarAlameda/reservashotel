package com.csaralameda.reservashotel.room;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

/** A room taken out of sale: maintenance, or a stay sold on another channel. The end date is exclusive. */
@Entity
@Table(name = "room_blocks")
@Getter
@Setter
public class RoomBlock {

    public enum Source {
        MANUAL, ICAL
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private Long roomId;
    private LocalDate startDate;
    private LocalDate endDate;
    private String reason;
    @Enumerated(EnumType.STRING)
    private Source source = Source.MANUAL;
}
