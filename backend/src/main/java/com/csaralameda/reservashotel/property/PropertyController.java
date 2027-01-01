package com.csaralameda.reservashotel.property;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.auth.CurrentUser;
import com.csaralameda.reservashotel.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Currency;
import java.util.List;

@RestController
@RequestMapping("/api/v1/properties")
@RequiredArgsConstructor
public class PropertyController {

    public static final String URL_PATTERN = "^(https?://|/api/v1/public/media/).*";

    public record PropertyRequest(
            @NotBlank @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*", message = "lowercase letters, digits and hyphens only") @Size(max = 80) String slug,
            @NotBlank @Size(max = 120) String name,
            @Size(max = 200) String tagline,
            @Size(max = 4000) String description,
            @Size(max = 200) String address,
            @Size(max = 100) String city,
            @NotBlank @Pattern(regexp = "[A-Z]{2}") String country,
            @Size(max = 40) String phone,
            @Email @Size(max = 160) String email,
            @NotBlank @Pattern(regexp = "[A-Z]{3}") String currency,
            @NotBlank String timezone,
            @NotNull LocalTime checkInTime,
            @NotNull LocalTime checkOutTime,
            @NotBlank @Size(max = 30) String taxName,
            @NotNull @PositiveOrZero @DecimalMax(value = "99.99") BigDecimal taxRate,
            @Size(max = 160) String legalName,
            @Size(max = 40) String taxId,
            @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{1,10}") String invoicePrefix,
            @PositiveOrZero @Max(8760) int freeCancelHours,
            boolean onlineBooking,
            boolean autoConfirmOnline,
            @Pattern(regexp = URL_PATTERN) @Size(max = 500) String coverUrl) {
    }

    private final PropertyRepository properties;

    @GetMapping
    public List<Property> list() {
        return properties.findAllByOrderByName().stream().filter(p -> CurrentUser.get().canAccess(p.getId())).toList();
    }

    @GetMapping("/{propertyId}")
    public Property get(@PathVariable Long propertyId) {
        return properties.findById(propertyId).orElseThrow(() -> ApiException.notFound("Property"));
    }

    @PostMapping
    @PreAuthorize(Access.ADMIN)
    @ResponseStatus(HttpStatus.CREATED)
    public Property create(@Valid @RequestBody PropertyRequest body) {
        Property p = new Property();
        apply(p, body);
        return properties.save(p);
    }

    @PutMapping("/{propertyId}")
    @PreAuthorize(Access.MANAGEMENT)
    @Transactional
    public Property update(@PathVariable Long propertyId, @Valid @RequestBody PropertyRequest body) {
        Property p = get(propertyId);
        apply(p, body);
        return p;
    }

    private static void apply(Property p, PropertyRequest b) {
        try {
            ZoneId.of(b.timezone());
            Currency.getInstance(b.currency());
        } catch (RuntimeException e) {
            throw ApiException.badRequest("invalid_locale", "Unknown time zone or currency");
        }
        p.setSlug(b.slug());
        p.setName(b.name().trim());
        p.setTagline(b.tagline());
        p.setDescription(b.description());
        p.setAddress(b.address());
        p.setCity(b.city());
        p.setCountry(b.country());
        p.setPhone(b.phone());
        p.setEmail(b.email());
        p.setCurrency(b.currency());
        p.setTimezone(b.timezone());
        p.setCheckInTime(b.checkInTime());
        p.setCheckOutTime(b.checkOutTime());
        p.setTaxName(b.taxName());
        p.setTaxRate(b.taxRate());
        p.setLegalName(b.legalName());
        p.setTaxId(b.taxId());
        p.setInvoicePrefix(b.invoicePrefix());
        p.setFreeCancelHours(b.freeCancelHours());
        p.setOnlineBooking(b.onlineBooking());
        p.setAutoConfirmOnline(b.autoConfirmOnline());
        p.setCoverUrl(b.coverUrl());
    }
}
