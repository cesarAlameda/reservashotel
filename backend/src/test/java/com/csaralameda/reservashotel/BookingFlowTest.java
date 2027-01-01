package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class BookingFlowTest extends IntegrationTest {

    @Autowired
    JdbcClient db;

    Property hotel;
    RoomType dbl;
    Room r1;
    Room r2;
    String desk;
    String manager;
    LocalDate today;
    String base;

    @BeforeEach
    void setUp() {
        hotel = hotel();
        dbl = type(hotel, "Double", 100, 2);
        r1 = room(dbl, "101");
        r2 = room(dbl, "102");
        desk = token(Role.RECEPTIONIST, hotel);
        manager = token(Role.MANAGER, hotel);
        today = hotel.today();
        base = "/properties/" + hotel.getId();
    }

    private String booking(String target, LocalDate in, LocalDate out, String extra) {
        return """
                {%s, "guest": {"firstName": "Ana", "lastName": "Ruiz", "email": "ana@example.com", "vip": false},
                 "checkIn": "%s", "checkOut": "%s", "adults": 2, "children": 0, "source": "PHONE", "pending": false%s}""".formatted(target, in, out, extra);
    }

    private long book(Room room, LocalDate in, LocalDate out) throws Exception {
        return read(call("POST", desk, base + "/bookings", booking("\"roomId\": " + room.getId(), in, out, "")).andExpect(status().isCreated()))
                .at("/summary/id").asLong();
    }

    private ResultActions move(long id, Room room, LocalDate in, LocalDate out) throws Exception {
        return call("PUT", desk, base + "/bookings/" + id, """
                {"roomId": %d, "checkIn": "%s", "checkOut": "%s", "adults": 2, "children": 0, "source": "PHONE", "reprice": false}""".formatted(room.getId(), in, out));
    }

    @Test
    void sameRoomCannotBeSoldTwice_butBackToBackStaysAreFine() throws Exception {
        book(r1, today.plusDays(1), today.plusDays(4));
        call("POST", desk, base + "/bookings", booking("\"roomId\": " + r1.getId(), today.plusDays(3), today.plusDays(5), ""))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("room_unavailable"));
        book(r1, today.plusDays(4), today.plusDays(5));
    }

    @Test
    void concurrentOnlineBookingsNeverOversell() throws Exception {
        String body = """
                {"roomTypeId": %d, "checkIn": "%s", "checkOut": "%s", "adults": 2, "children": 0, "extraIds": [],
                 "firstName": "Web", "lastName": "Guest", "email": "web@example.com", "phone": "600", "acceptsPrivacy": true}"""
                .formatted(dbl.getId(), today.plusDays(10), today.plusDays(12));
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            attempts.add(() -> call("POST", null, "/public/properties/" + hotel.getSlug() + "/bookings", body).andReturn().getResponse().getStatus());
        }
        List<Integer> statuses = new ArrayList<>();
        try (var pool = Executors.newFixedThreadPool(12)) {
            for (Future<Integer> f : pool.invokeAll(attempts)) {
                statuses.add(f.get());
            }
        }
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(2);
        assertThat(statuses).filteredOn(s -> s == 409).hasSize(10);
    }

    @Test
    void databaseRejectsOverlapsEvenWithoutTheService() throws Exception {
        long id = book(r1, today.plusDays(1), today.plusDays(4));
        assertThatThrownBy(() -> db.sql("""
                insert into bookings (code, property_id, room_id, guest_id, check_in, check_out, adults, status, source)
                select 'X' || id, property_id, room_id, guest_id, check_in + 1, check_out + 1, 1, 'CONFIRMED', 'DIRECT' from bookings where id = :id""")
                .param("id", id).update()).isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("bookings_no_overlap");
    }

    @Test
    void fullStay_withExtrasPaymentInvoiceAndCreditNote() throws Exception {
        long breakfast = read(call("POST", manager, base + "/extras", """
                {"name": "Breakfast", "price": 10, "chargeMode": "PER_PERSON_NIGHT", "bookable": true, "active": true}""").andExpect(status().isCreated())).get("id").asLong();
        long id = read(call("POST", desk, base + "/bookings", booking("\"roomTypeId\": " + dbl.getId(), today, today.plusDays(2), ", \"extraIds\": [" + breakfast + "]"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.summary.total").value(240.0))).at("/summary/id").asLong();

        // One more night: room and breakfast both follow.
        move(id, r1, today, today.plusDays(3)).andExpect(status().isOk()).andExpect(jsonPath("$.summary.total").value(360.0));
        call("POST", desk, base + "/bookings/" + id + "/check-in", null).andExpect(status().isOk());

        // Leaving the same day counts as one night.
        call("POST", desk, base + "/bookings/" + id + "/check-out", "{\"chargeUnused\": false, \"allowBalance\": false}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("balance_due"));
        call("POST", desk, base + "/bookings/" + id + "/payments", "{\"amount\": 120, \"method\": \"CARD\"}").andExpect(status().isOk());
        call("POST", desk, base + "/bookings/" + id + "/check-out", "{\"chargeUnused\": false, \"allowBalance\": false}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.summary.status").value("CHECKED_OUT")).andExpect(jsonPath("$.summary.nights").value(1))
                .andExpect(jsonPath("$.housekeeping").value("DIRTY")).andExpect(jsonPath("$.summary.balance").value(0.0));

        JsonNode invoice = read(call("POST", desk, base + "/bookings/" + id + "/invoice", "{}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(120.0)).andExpect(jsonPath("$.netAmount").value(109.09)).andExpect(jsonPath("$.taxAmount").value(10.91)));
        assertThat(invoice.get("number").asString()).isEqualTo("F" + today.getYear() + "-0001");
        call("POST", desk, base + "/bookings/" + id + "/invoice", "{}").andExpect(status().isConflict());
        call("DELETE", desk, base + "/bookings/" + id + "/charges/1", null).andExpect(jsonPath("$.code").value("invoiced"));

        byte[] pdf = call("GET", desk, base + "/invoices/" + invoice.get("id").asLong() + "/pdf", null).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");

        call("POST", desk, base + "/invoices/" + invoice.get("id").asLong() + "/credit", null).andExpect(status().isForbidden());
        call("POST", manager, base + "/invoices/" + invoice.get("id").asLong() + "/credit", null).andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(-120.0)).andExpect(jsonPath("$.number").value("FR" + today.getYear() + "-0001"));
        call("POST", desk, base + "/bookings/" + id + "/invoice", "{}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.number").value("F" + today.getYear() + "-0002"));
    }

    @Test
    void earlyDepartureCanKeepChargingUnusedNights() throws Exception {
        long id = book(r1, today, today.plusDays(3));
        call("POST", desk, base + "/bookings/" + id + "/check-in", null).andExpect(status().isOk());
        call("POST", desk, base + "/bookings/" + id + "/check-out", "{\"chargeUnused\": true, \"allowBalance\": true}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.summary.total").value(300.0)).andExpect(jsonPath("$.roomTotal").value(100.0));
        book(r1, today.plusDays(1), today.plusDays(3));
    }

    @Test
    void agreedNightsKeepTheirPriceWhenRatesChange() throws Exception {
        long id = book(r1, today.plusDays(5), today.plusDays(7));
        call("POST", manager, base + "/rates", """
                {"name": "High", "startDate": "%s", "endDate": "%s", "weekdays": 127, "adjustment": "FIXED", "amount": 150, "minNights": 1, "closed": false, "priority": 0}"""
                .formatted(today, today.plusDays(30))).andExpect(status().isCreated());
        move(id, r2, today.plusDays(5), today.plusDays(8)).andExpect(status().isOk()).andExpect(jsonPath("$.roomTotal").value(350.0));
    }

    @Test
    void cancelledBookingFreesTheRoomAndOnlyOwesItsFee() throws Exception {
        long id = book(r1, today.plusDays(1), today.plusDays(4));
        call("POST", desk, base + "/bookings/" + id + "/cancel", "{\"fee\": 50}").andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("CANCELLED")).andExpect(jsonPath("$.summary.total").value(50.0));
        book(r1, today.plusDays(1), today.plusDays(4));
    }

    @Test
    void blocksTakeTheRoomOffSale() throws Exception {
        call("POST", desk, base + "/blocks", """
                {"roomId": %d, "startDate": "%s", "endDate": "%s", "reason": "Paint"}""".formatted(r1.getId(), today.plusDays(1), today.plusDays(3))).andExpect(status().isCreated());
        call("POST", desk, base + "/bookings", booking("\"roomId\": " + r1.getId(), today.plusDays(2), today.plusDays(4), "")).andExpect(status().isConflict());
        call("GET", desk, base + "/availability?checkIn=" + today.plusDays(1) + "&checkOut=" + today.plusDays(2) + "&people=2", null)
                .andExpect(jsonPath("$[0].rooms.length()").value(1));
    }

    @Test
    void invalidInputIsExplained() throws Exception {
        call("POST", desk, base + "/bookings", booking("\"roomId\": " + r1.getId(), today.plusDays(3), today.plusDays(3), ""))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("invalid_dates"));
        call("POST", desk, base + "/bookings", booking("\"roomId\": " + r1.getId(), today, today.plusDays(1), "").replace("\"adults\": 2", "\"adults\": 0"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.adults").exists());
        call("POST", desk, base + "/bookings", booking("\"roomId\": " + r1.getId(), today, today.plusDays(1), "").replace("\"adults\": 2", "\"adults\": 3"))
                .andExpect(jsonPath("$.code").value("over_capacity"));
        call("POST", desk, base + "/bookings", "{not json").andExpect(status().isBadRequest());
    }

    @Test
    void guestBooksFindsAndCancelsOnline() throws Exception {
        String site = "/public/properties/" + hotel.getSlug();
        call("GET", null, site, null).andExpect(status().isOk()).andExpect(jsonPath("$.roomTypes[0].name").value("Double")).andExpect(jsonPath("$.floors[0]").value(2));
        call("GET", null, site + "/availability?checkIn=" + today.minusDays(1) + "&checkOut=" + today.plusDays(1), null).andExpect(jsonPath("$.code").value("past_date"));
        String code = read(call("POST", null, site + "/bookings", """
                {"roomTypeId": %d, "checkIn": "%s", "checkOut": "%s", "adults": 1, "children": 0, "firstName": "Eva", "lastName": "Gil",
                 "email": "Eva@example.com", "phone": "600", "acceptsPrivacy": true, "language": "en"}""".formatted(dbl.getId(), today.plusDays(20), today.plusDays(22)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.cancellable").value(true)).andExpect(jsonPath("$.total").value(200.0))).get("code").asString();

        call("POST", null, site + "/bookings/lookup", "{\"code\": \"%s\", \"email\": \"other@example.com\"}".formatted(code)).andExpect(status().isNotFound());
        call("POST", null, site + "/bookings/lookup", "{\"code\": \"%s\", \"email\": \"eva@example.com\"}".formatted(code.toLowerCase())).andExpect(status().isOk());
        call("POST", null, site + "/bookings/cancel", "{\"code\": \"%s\", \"email\": \"eva@example.com\"}".formatted(code))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void onlineBookingsRespectMinimumStay_staffMayOverride() throws Exception {
        call("POST", manager, base + "/rates", """
                {"name": "Min 3", "startDate": "%s", "endDate": "%s", "weekdays": 127, "adjustment": "PERCENT", "amount": 0, "minNights": 3, "closed": false, "priority": 0}"""
                .formatted(today, today.plusDays(90))).andExpect(status().isCreated());
        call("POST", null, "/public/properties/" + hotel.getSlug() + "/bookings", """
                {"roomTypeId": %d, "checkIn": "%s", "checkOut": "%s", "adults": 1, "children": 0, "firstName": "Eva", "lastName": "Gil",
                 "email": "eva@example.com", "phone": "600", "acceptsPrivacy": true}""".formatted(dbl.getId(), today.plusDays(20), today.plusDays(22)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("not_sellable"));
        book(r1, today.plusDays(20), today.plusDays(22));
    }

    @Test
    void readModelsAndReportsAddUp() throws Exception {
        long id = book(r1, today, today.plusDays(2));
        call("GET", desk, base + "/dashboard", null).andExpect(status().isOk()).andExpect(jsonPath("$.arrivals.length()").value(1))
                .andExpect(jsonPath("$.forecast[0].occupied").value(1)).andExpect(jsonPath("$.rooms[0].state").value("ARRIVING"));
        call("GET", desk, base + "/planning?from=" + today + "&days=14", null).andExpect(jsonPath("$.bookings.length()").value(1));
        call("GET", desk, base + "/bookings?q=ana%20ru&status=CONFIRMED,PENDING", null).andExpect(jsonPath("$.total").value(1));
        call("GET", desk, base + "/bookings?q=%25", null).andExpect(jsonPath("$.total").value(0));
        call("GET", manager, base + "/reports?from=" + today + "&to=" + today.plusDays(4), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.roomNights").value(10)).andExpect(jsonPath("$.soldNights").value(2)).andExpect(jsonPath("$.occupancy").value(20.0))
                .andExpect(jsonPath("$.adr").value(100.0)).andExpect(jsonPath("$.revpar").value(20.0)).andExpect(jsonPath("$.bySource[0].key").value("PHONE"));
        call("GET", manager, base + "/reports/bookings.csv?from=" + today + "&to=" + today, null).andExpect(status().isOk()).andExpect(content().string(containsString("Ana Ruiz")));
        String feed = "/public/ical/" + r1.getIcalToken() + ".ics";
        call("GET", null, feed, null).andExpect(status().isOk()).andExpect(content().string(containsString("booking-" + id)))
                .andExpect(result -> assertThat(result.getResponse().getContentAsString()).doesNotContain("Ana"));
    }

    @Test
    void erasingAGuestKeepsTheStayButNotThePerson() throws Exception {
        long id = book(r1, today.plusDays(1), today.plusDays(2));
        long guest = read(call("GET", desk, base + "/bookings/" + id, null)).at("/guest/id").asLong();
        call("POST", manager, base + "/guests/" + guest + "/anonymize", null).andExpect(jsonPath("$.code").value("active_bookings"));
        call("POST", desk, base + "/bookings/" + id + "/cancel", "{}").andExpect(status().isOk());
        call("POST", manager, base + "/guests/" + guest + "/anonymize", null).andExpect(status().isOk()).andExpect(jsonPath("$.email").isEmpty());
        call("GET", desk, base + "/guests/" + guest, null).andExpect(jsonPath("$.bookings.length()").value(1));
    }
}
