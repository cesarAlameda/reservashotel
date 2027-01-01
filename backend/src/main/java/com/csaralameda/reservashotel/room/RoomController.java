package com.csaralameda.reservashotel.room;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.auth.CurrentUser;
import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.common.AuditService;
import com.csaralameda.reservashotel.property.PropertyController;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}")
@RequiredArgsConstructor
public class RoomController {

    public record RoomTypeRequest(
            @NotBlank @Size(max = 80) String name,
            @Size(max = 2000) String description,
            @NotNull @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal basePrice,
            @Positive @Max(50) int capacity,
            @Size(max = 80) String beds,
            @Positive Integer sizeSqm,
            @NotNull @Size(max = 500) String amenities,
            @Pattern(regexp = PropertyController.URL_PATTERN) @Size(max = 500) String photoUrl,
            boolean active) {
    }

    public record RoomRequest(
            @NotBlank @Size(max = 20) String number,
            int floor,
            @NotNull Long roomTypeId,
            boolean active,
            @Size(max = 500) String notes,
            @Pattern(regexp = "^https://.*") @Size(max = 500) String icalImportUrl) {
    }

    public record RoomView(Long id, String number, int floor, Long roomTypeId, String roomTypeName, Housekeeping housekeeping,
                           boolean active, String notes, UUID icalToken, String icalImportUrl, Instant icalSyncedAt, String icalError) {

        /** The calendar fields carry a secret address, so only managers receive them. */
        static RoomView of(Room r, boolean withCalendar) {
            return new RoomView(r.getId(), r.getNumber(), r.getFloor(), r.getRoomType().getId(), r.getRoomType().getName(),
                    r.getHousekeeping(), r.isActive(), r.getNotes(),
                    withCalendar ? r.getIcalToken() : null, withCalendar ? r.getIcalImportUrl() : null,
                    withCalendar ? r.getIcalSyncedAt() : null, withCalendar ? r.getIcalError() : null);
        }
    }

    public record HousekeepingRequest(@NotNull Housekeeping status) {
    }

    public record BlockRequest(@NotNull Long roomId, @NotNull LocalDate startDate, @NotNull LocalDate endDate,
                               @NotBlank @Size(max = 200) String reason) {
    }

    private final RoomTypeRepository types;
    private final RoomRepository rooms;
    private final RoomBlockRepository blocks;
    private final AuditService audit;

    @GetMapping("/room-types")
    public List<RoomType> types(@PathVariable Long propertyId) {
        return types.findByPropertyIdOrderByBasePrice(propertyId);
    }

    @PostMapping("/room-types")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.CREATED)
    public RoomType createType(@PathVariable Long propertyId, @Valid @RequestBody RoomTypeRequest body) {
        RoomType type = new RoomType();
        type.setPropertyId(propertyId);
        return types.save(apply(type, body));
    }

    @PutMapping("/room-types/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    public RoomType updateType(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody RoomTypeRequest body) {
        return types.save(apply(type(propertyId, id), body));
    }

    @DeleteMapping("/room-types/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteType(@PathVariable Long propertyId, @PathVariable Long id) {
        types.delete(type(propertyId, id));
    }

    @GetMapping("/rooms")
    public List<RoomView> rooms(@PathVariable Long propertyId) {
        boolean manager = CurrentUser.get().getRole().ordinal() <= Role.MANAGER.ordinal();
        return rooms.findAllOf(propertyId).stream().map(r -> RoomView.of(r, manager)).toList();
    }

    @PostMapping("/rooms")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.CREATED)
    public RoomView createRoom(@PathVariable Long propertyId, @Valid @RequestBody RoomRequest body) {
        Room room = new Room();
        room.setPropertyId(propertyId);
        return RoomView.of(rooms.save(apply(room, body)), true);
    }

    @PutMapping("/rooms/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    public RoomView updateRoom(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody RoomRequest body) {
        return RoomView.of(rooms.save(apply(room(propertyId, id), body)), true);
    }

    @DeleteMapping("/rooms/{id}")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRoom(@PathVariable Long propertyId, @PathVariable Long id) {
        rooms.delete(room(propertyId, id));
    }

    @PatchMapping("/rooms/{id}/housekeeping")
    @PreAuthorize(Access.STAFF)
    @Transactional
    public RoomView housekeeping(@PathVariable Long propertyId, @PathVariable Long id, @Valid @RequestBody HousekeepingRequest body) {
        Room room = room(propertyId, id);
        room.setHousekeeping(body.status());
        audit.record(propertyId, "ROOM", id, "HOUSEKEEPING", body.status().name());
        return RoomView.of(room, false);
    }

    @PostMapping("/blocks")
    @PreAuthorize(Access.FRONT_DESK)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public RoomBlock block(@PathVariable Long propertyId, @Valid @RequestBody BlockRequest body) {
        if (!body.endDate().isAfter(body.startDate())) {
            throw ApiException.badRequest("invalid_dates", "The end date must be after the start date");
        }
        Room room = room(propertyId, body.roomId());
        rooms.lockById(room.getId());
        if (rooms.findBusyIds(propertyId, body.startDate(), body.endDate(), 0L).contains(room.getId())) {
            throw ApiException.conflict("room_unavailable", "The room is already taken on some of those dates");
        }
        RoomBlock block = new RoomBlock();
        block.setPropertyId(propertyId);
        block.setRoomId(room.getId());
        block.setStartDate(body.startDate());
        block.setEndDate(body.endDate());
        block.setReason(body.reason());
        audit.record(propertyId, "ROOM", room.getId(), "BLOCKED", body.startDate() + " / " + body.endDate() + ": " + body.reason());
        return blocks.save(block);
    }

    @DeleteMapping("/blocks/{id}")
    @PreAuthorize(Access.FRONT_DESK)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void unblock(@PathVariable Long propertyId, @PathVariable Long id) {
        RoomBlock block = blocks.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Block"));
        audit.record(propertyId, "ROOM", block.getRoomId(), "UNBLOCKED", block.getStartDate() + " / " + block.getEndDate());
        blocks.delete(block);
    }

    private RoomType type(Long propertyId, Long id) {
        return types.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Room type"));
    }

    private Room room(Long propertyId, Long id) {
        return rooms.findOne(id, propertyId).orElseThrow(() -> ApiException.notFound("Room"));
    }

    private static RoomType apply(RoomType t, RoomTypeRequest b) {
        t.setName(b.name().trim());
        t.setDescription(b.description());
        t.setBasePrice(b.basePrice());
        t.setCapacity(b.capacity());
        t.setBeds(b.beds());
        t.setSizeSqm(b.sizeSqm());
        t.setAmenities(b.amenities());
        t.setPhotoUrl(b.photoUrl());
        t.setActive(b.active());
        return t;
    }

    private Room apply(Room r, RoomRequest b) {
        r.setNumber(b.number().trim());
        r.setFloor(b.floor());
        r.setRoomType(type(r.getPropertyId(), b.roomTypeId()));
        r.setActive(b.active());
        r.setNotes(b.notes());
        r.setIcalImportUrl(b.icalImportUrl());
        return r;
    }
}
