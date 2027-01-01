package com.csaralameda.reservashotel.channel;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class CalendarController {

    private final RoomRepository rooms;
    private final CalendarSync sync;

    @GetMapping(value = "/api/v1/public/ical/{token}.ics", produces = "text/calendar;charset=UTF-8")
    public String feed(@PathVariable UUID token) {
        return sync.export(rooms.findByIcalTokenAndActiveTrue(token).orElseThrow(() -> ApiException.notFound("Calendar")));
    }

    @PostMapping("/api/v1/properties/{propertyId}/rooms/{id}/sync")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void syncNow(@PathVariable Long propertyId, @PathVariable Long id) {
        Room room = rooms.findOne(id, propertyId).orElseThrow(() -> ApiException.notFound("Room"));
        if (room.getIcalImportUrl() == null) {
            throw ApiException.badRequest("no_calendar", "This room has no calendar to import");
        }
        sync.sync(room.getId(), room.getIcalImportUrl());
    }
}
