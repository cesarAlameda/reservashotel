package com.csaralameda.reservashotel.guest;

import jakarta.validation.constraints.*;

import java.time.LocalDate;

public record GuestRequest(
        @NotBlank @Size(max = 80) String firstName,
        @NotBlank @Size(max = 120) String lastName,
        @Email @Size(max = 160) String email,
        @Size(max = 40) String phone,
        @Pattern(regexp = "[A-Z]{2}") String nationality,
        @Pattern(regexp = "DNI|NIE|PASSPORT|OTHER") String documentType,
        @Size(max = 40) String documentNumber,
        @Past LocalDate birthDate,
        @Size(max = 200) String address,
        @Size(max = 100) String city,
        @Pattern(regexp = "[A-Z]{2}") String country,
        @Size(max = 40) String taxId,
        @Size(max = 1000) String notes,
        boolean vip) {

    public Guest applyTo(Guest g) {
        g.setFirstName(firstName.trim());
        g.setLastName(lastName.trim());
        g.setEmail(email == null || email.isBlank() ? null : email.trim());
        g.setPhone(phone);
        g.setNationality(nationality);
        g.setDocumentType(documentType);
        g.setDocumentNumber(documentNumber);
        g.setBirthDate(birthDate);
        g.setAddress(address);
        g.setCity(city);
        g.setCountry(country);
        g.setTaxId(taxId);
        g.setNotes(notes);
        g.setVip(vip);
        return g;
    }
}
