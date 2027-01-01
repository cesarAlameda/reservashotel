package com.csaralameda.reservashotel.common;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "audit_events")
@Getter
@Setter
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long propertyId;
    private String entity;
    private Long entityId;
    private String action;
    private String detail;
    private String actor;
    private Instant createdAt = Instant.now();
}
