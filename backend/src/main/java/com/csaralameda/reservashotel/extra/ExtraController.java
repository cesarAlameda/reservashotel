package com.csaralameda.reservashotel.extra;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}/extras")
@RequiredArgsConstructor
public class ExtraController {

    public record ExtraRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 300) String description,
            @NotNull @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal price,
            @NotNull Extra.ChargeMode chargeMode,
            boolean bookable,
            boolean active) {
    }

    private final ExtraRepository extras;

    @GetMapping
    @PreAuthorize(Access.FRONT_DESK)
    public List<Extra> list(@PathVariable Long propertyId) {
        return extras.findByPropertyIdOrderByName(propertyId);
    }

    @PostMapping
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.CREATED)
    public Extra create(@PathVariable Long propertyId, @Valid @RequestBody ExtraRequest body) {
        Extra extra = new Extra();
        extra.setPropertyId(propertyId);
        return extras.save(apply(extra, body));
    }

    @PutMapping("/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    public Extra update(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody ExtraRequest body) {
        return extras.save(apply(find(propertyId, id), body));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long propertyId, @PathVariable Long id) {
        extras.delete(find(propertyId, id));
    }

    private Extra find(Long propertyId, Long id) {
        return extras.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Extra"));
    }

    private static Extra apply(Extra e, ExtraRequest b) {
        e.setName(b.name().trim());
        e.setDescription(b.description());
        e.setPrice(b.price());
        e.setChargeMode(b.chargeMode());
        e.setBookable(b.bookable());
        e.setActive(b.active());
        return e;
    }
}
