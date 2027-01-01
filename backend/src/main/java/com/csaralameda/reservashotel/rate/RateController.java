package com.csaralameda.reservashotel.rate;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.room.RoomType;
import com.csaralameda.reservashotel.room.RoomTypeRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}/rates")
@PreAuthorize(Access.MANAGEMENT)
@RequiredArgsConstructor
public class RateController {

    public record RateRequest(
            Long roomTypeId,
            @NotBlank @Size(max = 80) String name,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @Min(1) @Max(127) int weekdays,
            @NotNull RateRule.Adjustment adjustment,
            @NotNull @Digits(integer = 8, fraction = 2) BigDecimal amount,
            @Min(1) @Max(365) int minNights,
            boolean closed,
            @Min(0) @Max(100) int priority) {
    }

    public record CalendarRow(Long roomTypeId, String roomTypeName, List<Quote.Night> nights) {
    }

    private final RateRuleRepository rules;
    private final RoomTypeRepository types;
    private final PricingService pricing;

    @GetMapping
    public List<RateRule> list(@PathVariable Long propertyId) {
        return rules.findByPropertyIdOrderByStartDate(propertyId);
    }

    /** Resulting price of each room type on each night, after applying the rules. */
    @GetMapping("/calendar")
    public List<CalendarRow> calendar(@PathVariable Long propertyId, @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                      @RequestParam @Min(1) @Max(62) int days) {
        LocalDate to = from.plusDays(days);
        List<RateRule> inRange = pricing.rulesFor(propertyId, from, to);
        return types.findByPropertyIdOrderByBasePrice(propertyId).stream().filter(RoomType::isActive)
                .map(t -> new CalendarRow(t.getId(), t.getName(), PricingService.quote(t, from, to, inRange).nights()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RateRule create(@PathVariable Long propertyId, @Valid @RequestBody RateRequest body) {
        RateRule rule = new RateRule();
        rule.setPropertyId(propertyId);
        return rules.save(apply(rule, body));
    }

    @PutMapping("/{id}")
    public RateRule update(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody RateRequest body) {
        return rules.save(apply(find(propertyId, id), body));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long propertyId, @PathVariable Long id) {
        rules.delete(find(propertyId, id));
    }

    private RateRule find(Long propertyId, Long id) {
        return rules.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Rate"));
    }

    private RateRule apply(RateRule r, RateRequest b) {
        if (b.endDate().isBefore(b.startDate())) {
            throw ApiException.badRequest("invalid_dates", "The end date cannot be before the start date");
        }
        if (b.adjustment() == RateRule.Adjustment.FIXED && b.amount().signum() < 0) {
            throw ApiException.badRequest("invalid_amount", "A nightly price cannot be negative");
        }
        if (b.roomTypeId() != null) {
            types.findByIdAndPropertyId(b.roomTypeId(), r.getPropertyId()).orElseThrow(() -> ApiException.notFound("Room type"));
        }
        r.setRoomTypeId(b.roomTypeId());
        r.setName(b.name().trim());
        r.setStartDate(b.startDate());
        r.setEndDate(b.endDate());
        r.setWeekdays(b.weekdays());
        r.setAdjustment(b.adjustment());
        r.setAmount(b.amount());
        r.setMinNights(b.minNights());
        r.setClosed(b.closed());
        r.setPriority(b.priority());
        return r;
    }
}
