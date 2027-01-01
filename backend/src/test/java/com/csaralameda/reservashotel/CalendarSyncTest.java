package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.channel.CalendarFetcher;
import com.csaralameda.reservashotel.channel.CalendarSync;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomBlockRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

class CalendarSyncTest extends IntegrationTest {

    @MockitoBean
    CalendarFetcher fetcher;
    @Autowired
    CalendarSync sync;
    @Autowired
    RoomBlockRepository blocks;

    @Test
    void importedNightsFollowTheChannelAndSurviveAFailedDownload() throws Exception {
        Property p = hotel();
        Room room = room(type(p, "Double", 100, 2), "1");
        LocalDate from = p.today().plusDays(5);
        String calendar = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:%s\nDTEND:%s\nEND:VEVENT\nEND:VCALENDAR"
                .formatted(from.format(DateTimeFormatter.BASIC_ISO_DATE), from.plusDays(2).format(DateTimeFormatter.BASIC_ISO_DATE));
        when(fetcher.fetch("u")).thenReturn(calendar, calendar).thenThrow(new IOException("down")).thenReturn("BEGIN:VCALENDAR\nEND:VCALENDAR");

        sync.sync(room.getId(), "u");
        sync.sync(room.getId(), "u");
        assertThat(busy(p, from)).containsExactly(room.getId());
        assertThat(blocks.findOverlapping(p.getId(), from, from.plusDays(1))).hasSize(1);

        sync.sync(room.getId(), "u");
        assertThat(busy(p, from)).containsExactly(room.getId());
        assertThat(rooms.findById(room.getId()).orElseThrow().getIcalError()).isEqualTo("down");

        sync.sync(room.getId(), "u");
        assertThat(busy(p, from)).isEmpty();
        assertThat(rooms.findById(room.getId()).orElseThrow().getIcalError()).isNull();
    }

    private java.util.Set<Long> busy(Property p, LocalDate day) {
        return rooms.findBusyIds(p.getId(), day, day.plusDays(1), 0L);
    }
}
