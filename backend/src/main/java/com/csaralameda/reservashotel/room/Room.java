package com.csaralameda.reservashotel.room;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "rooms")
@Getter
@Setter
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    @ManyToOne(fetch = FetchType.LAZY)
    private RoomType roomType;
    private String number;
    private int floor;
    @Enumerated(EnumType.STRING)
    private Housekeeping housekeeping = Housekeeping.CLEAN;
    private boolean active = true;
    private String notes;
    /** Secret part of the public calendar feed address. */
    private UUID icalToken = UUID.randomUUID();
    private String icalImportUrl;
    private Instant icalSyncedAt;
    private String icalError;
}
