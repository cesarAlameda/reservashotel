package com.csaralameda.reservashotel.channel;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.net.URI;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ICalTest {

    @Test
    void readsWhatItWrites() {
        ICal.Event e = new ICal.Event("a@b", LocalDate.of(2030, 1, 2), LocalDate.of(2030, 1, 5), "Reserved, late; arrival", null);
        assertThat(ICal.parse(ICal.write("Room 1", List.of(e)))).containsExactly(e);
    }

    @Test
    void handlesFoldedLinesDateTimesMissingEndAndCancelledEvents() {
        String text = """
                BEGIN:VCALENDAR
                BEGIN:VEVENT
                UID:1
                DTSTART;TZID=Europe/Madrid:20300102T150000
                DTEND;TZID=Europe/Madrid:20300104T120000
                SUMMARY:Airbnb (Not
                  available)
                END:VEVENT
                BEGIN:VEVENT
                DTSTART;VALUE=DATE:20300110
                END:VEVENT
                BEGIN:VEVENT
                DTSTART;VALUE=DATE:20300120
                STATUS:CANCELLED
                END:VEVENT
                END:VCALENDAR
                """;
        assertThat(ICal.parse(text)).containsExactly(
                new ICal.Event("1", LocalDate.of(2030, 1, 2), LocalDate.of(2030, 1, 4), "Airbnb (Not available)", null),
                new ICal.Event("", LocalDate.of(2030, 1, 10), LocalDate.of(2030, 1, 11), "", null));
    }

    @Test
    void rejectsPagesThatAreNotCalendars() {
        assertThatThrownBy(() -> ICal.parse("<html></html>")).isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"http://8.8.8.8/a.ics", "https://127.0.0.1/", "https://10.0.0.1/", "https://192.168.1.1/", "https://169.254.169.254/latest", "https://[::1]/",
            "https://[fd00::1]/", "https://100.64.0.1/", "file:///etc/passwd"})
    void neverReachesInternalAddresses(String url) {
        assertThatThrownBy(() -> CalendarFetcher.requirePublic(URI.create(url))).isInstanceOf(IOException.class);
    }
}
