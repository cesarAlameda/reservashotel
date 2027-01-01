package com.csaralameda.reservashotel.media;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Getter
@Setter
public class Media {

    @Id
    private UUID id;
    private Long propertyId;
    private String contentType;
    private byte[] data;
    private Instant createdAt = Instant.now();
}
