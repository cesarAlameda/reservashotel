package com.csaralameda.reservashotel.room;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "room_types")
@Getter
@Setter
public class RoomType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private String name;
    @Column(columnDefinition = "text")
    private String description;
    private BigDecimal basePrice;
    private int capacity;
    private String beds;
    private Integer sizeSqm;
    /** Comma separated. */
    private String amenities = "";
    private String photoUrl;
    private boolean active = true;
}
