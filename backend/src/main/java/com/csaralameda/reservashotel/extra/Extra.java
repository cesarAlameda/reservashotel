package com.csaralameda.reservashotel.extra;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "extras")
@Getter
@Setter
public class Extra {

    public enum ChargeMode {
        PER_STAY, PER_NIGHT, PER_PERSON, PER_PERSON_NIGHT;

        public int units(int nights, int people) {
            return switch (this) {
                case PER_STAY -> 1;
                case PER_NIGHT -> nights;
                case PER_PERSON -> people;
                case PER_PERSON_NIGHT -> nights * people;
            };
        }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private String name;
    private String description;
    private BigDecimal price;
    @Enumerated(EnumType.STRING)
    private ChargeMode chargeMode;
    /** Offered to guests on the public website. */
    private boolean bookable = true;
    private boolean active = true;
}
