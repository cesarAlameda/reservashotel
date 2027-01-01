package com.csaralameda.reservashotel.guest;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "guests")
@Getter
@Setter
public class Guest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private String firstName;
    private String lastName;
    private String email;
    private String phone;
    private String nationality;
    private String documentType;
    private String documentNumber;
    private LocalDate birthDate;
    private String address;
    private String city;
    private String country;
    private String taxId;
    private String notes;
    private boolean vip;
    private boolean anonymized;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public String fullName() {
        return (firstName + " " + lastName).trim();
    }

    /** Right to erasure: removes the person and keeps the stays, which accounting needs. */
    public void anonymize() {
        firstName = "Anonymous";
        lastName = "guest";
        email = phone = nationality = documentType = documentNumber = address = city = country = taxId = notes = null;
        birthDate = null;
        vip = false;
        anonymized = true;
    }
}
