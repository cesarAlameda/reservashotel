package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingRepository;
import com.csaralameda.reservashotel.booking.BookingSource;
import com.csaralameda.reservashotel.channel.CalendarFetcher;
import com.csaralameda.reservashotel.channel.CalendarSync;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomBlockRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class CalendarSyncTest extends IntegrationTest {

    @MockitoBean
    CalendarFetcher fetcher;
    @Autowired
    CalendarSync sync;
    @Autowired
    RoomBlockRepository blocks;

    @Autowired
    BookingRepository bookings;
    private Property hotel;
    private Room room;
    private LocalDate day;

    @BeforeEach
    void setUp() {
        hotel = hotel();
        room = room(type(hotel, "Double", 100, 2), "1");
        day = hotel.today().plusDays(5);
    }

    @Test
    void aChannelBookingIsRegisteredMovedAndCancelledWithItsCalendar() throws Exception {
        read(BOOKING, event("a", 0, 2, "CLOSED - Not available"));
        Booking b = only();
        assertThat(b.getSource()).isEqualTo(BookingSource.BOOKING_COM);
        assertThat(b.isIncomplete()).isTrue();
        assertThat(b.getRoomTotal()).isZero();

        read(BOOKING, event("a", 0, 2, "CLOSED - Not available"));
        assertThat(only().getId()).isEqualTo(b.getId());

        read(BOOKING, event("a", 1, 4, "CLOSED - Not available"));
        assertThat(only().getCheckOut()).isEqualTo(day.plusDays(4));
        assertThat(only().getRoomTotal()).isZero();

        // A new identifier for the same nights is still the same booking.
        read(BOOKING, event("b", 1, 4, "CLOSED - Not available"));
        assertThat(only().getId()).isEqualTo(b.getId());

        when(fetcher.fetch(BOOKING)).thenThrow(new IOException("down"));
        sync.sync(room.getId(), BOOKING);
        assertThat(active()).hasSize(1);
        assertThat(error()).isEqualTo("down");

        reset(fetcher);
        read(BOOKING);
        assertThat(active()).isEmpty();
        assertThat(error()).isNull();

        read(BOOKING, event("b", 1, 4, "CLOSED - Not available"));
        assertThat(active()).hasSize(1);
    }

    @Test
    void aClashIsReportedAndTheOtherBookingsStillArrive() throws Exception {
        String desk = token(Role.RECEPTIONIST, hotel);
        call("POST", desk, "/properties/" + hotel.getId() + "/bookings", """
                {"roomId":%d,"guest":{"firstName":"Ana","lastName":"Gil","vip":false},"checkIn":"%s","checkOut":"%s","adults":1,"children":0,"source":"PHONE","pending":false}"""
                .formatted(room.getId(), day, day.plusDays(2))).andExpect(status().isCreated());
        read(BOOKING, event("x", 1, 3, "CLOSED"), event("y", 6, 8, "CLOSED"));
        assertThat(active()).hasSize(2);
        assertThat(error()).contains(day.plusDays(1).toString());
    }

    @Test
    void airbnbClosuresAreBlocksAndItsCodeIsKept() throws Exception {
        read(AIRBNB, event("r", 0, 2, "Reserved").replace("END:VEVENT", "DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMABC123\\nPhone\nEND:VEVENT"),
                event("n", 1, 4, "Airbnb (Not available)"));
        assertThat(only().getExternalRef()).isEqualTo("HMABC123");
        // Only the nights that are not already sold.
        assertThat(blocks.findOverlapping(hotel.getId(), day, day.plusDays(9))).singleElement()
                .satisfies(k -> assertThat(k.getStartDate()).isEqualTo(day.plusDays(2)));
        // The channel does not get its own bookings back.
        assertThat(call("GET", null, "/public/ical/" + room.getIcalToken() + ".ics", null).andReturn().getResponse().getContentAsString()).doesNotContain("VEVENT");
    }

    @Test
    void receptionAddsWhatTheCalendarDoesNotBring() throws Exception {
        read(BOOKING, event("a", 0, 3, "CLOSED"));
        String desk = token(Role.RECEPTIONIST, hotel);
        String base = "/properties/" + hotel.getId();
        call("GET", desk, base + "/bookings?incomplete=true", null).andExpect(jsonPath("$.total").value(1));
        call("POST", desk, base + "/bookings/" + only().getId() + "/complete", """
                {"firstName":"Eva","lastName":"Sanz","email":"","adults":2,"children":0,"roomTotal":100,"externalRef":"4411"}""")
                .andExpect(status().isOk()).andExpect(jsonPath("$.summary.total").value(100.0)).andExpect(jsonPath("$.nightPrices[2].price").value(33.34));
        call("GET", desk, base + "/bookings?incomplete=true", null).andExpect(jsonPath("$.total").value(0));
        call("GET", desk, base + "/bookings?q=4411", null).andExpect(jsonPath("$.items[0].guestName").value("Eva Sanz"));
    }

    private static final String BOOKING = "https://ical.booking.com/v1/export?t=1";
    private static final String AIRBNB = "https://www.airbnb.es/calendar/ical/1.ics";

    private void read(String url, String... events) throws Exception {
        doReturn("BEGIN:VCALENDAR\n" + String.join("", events) + "END:VCALENDAR").when(fetcher).fetch(url);
        sync.sync(room.getId(), url);
    }

    private String event(String uid, int from, int to, String summary) {
        DateTimeFormatter f = DateTimeFormatter.BASIC_ISO_DATE;
        return "BEGIN:VEVENT\nUID:%s\nDTSTART;VALUE=DATE:%s\nDTEND;VALUE=DATE:%s\nSUMMARY:%s\nEND:VEVENT\n"
                .formatted(uid, day.plusDays(from).format(f), day.plusDays(to).format(f), summary);
    }

    private List<Booking> active() {
        return bookings.findUpcomingByRoom(room.getId(), hotel.today());
    }

    private Booking only() {
        assertThat(active()).hasSize(1);
        return active().getFirst();
    }

    private String error() {
        return rooms.findById(room.getId()).orElseThrow().getIcalError();
    }
}
