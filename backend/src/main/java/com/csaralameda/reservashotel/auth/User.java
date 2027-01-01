package com.csaralameda.reservashotel.auth;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "users")
@Getter
@Setter
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String email;
    private String fullName;
    private String passwordHash;
    @Enumerated(EnumType.STRING)
    private Role role;
    private boolean active = true;
    /** Bumped to invalidate every access token already issued. */
    private int tokenVersion;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_properties", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "property_id")
    private Set<Long> propertyIds = new HashSet<>();

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public boolean canAccess(Long propertyId) {
        return role == Role.ADMIN || propertyIds.contains(propertyId);
    }
}
