package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.room.RoomType;
import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class IntakeTest extends IntegrationTest {

    private Property hotel;
    private String manager;
    private String base;
    private String key;
    private LocalDate day;

    @BeforeEach
    void setUp() throws Exception {
        hotel = hotel();
        RoomType dbl = type(hotel, "Doble", 90, 2);
        room(dbl, "101");
        room(dbl, "102");
        manager = token(Role.MANAGER, hotel);
        base = "/properties/" + hotel.getId();
        key = read(call("POST", manager, base + "/api-keys", "{\"name\":\"Agencia Sol\",\"source\":\"AGENCY\"}").andExpect(status().isCreated())).get("secret").asString();
        day = hotel.today().plusDays(10);
    }

    @Test
    void theSameReferenceIsOneBookingThatFollowsItsChannel() throws Exception {
        send("A-1", 0, 2, 200).andExpect(status().isCreated()).andExpect(jsonPath("$.outcome").value("CREATED")).andExpect(jsonPath("$.total").value(200.0));
        send("A-1", 0, 2, 200).andExpect(status().isOk()).andExpect(jsonPath("$.outcome").value("UNCHANGED"));
        send("A-1", 1, 4, 310).andExpect(jsonPath("$.outcome").value("UPDATED")).andExpect(jsonPath("$.total").value(310.0));

        var found = read(call("GET", manager, base + "/bookings?source=AGENCY", null));
        assertThat(found.get("total").asInt()).isEqualTo(1);
        long id = found.get("items").get(0).get("id").asLong();
        call("GET", manager, base + "/bookings/" + id, null).andExpect(jsonPath("$.summary.externalRef").value("A-1"))
                .andExpect(jsonPath("$.summary.balance").value(260.0)).andExpect(jsonPath("$.history[-1].actor").value("Agencia Sol"));

        api("DELETE", "/bookings/A-1", key, null).andExpect(jsonPath("$.outcome").value("CANCELLED"));
        api("DELETE", "/bookings/A-1", key, null).andExpect(jsonPath("$.outcome").value("UNCHANGED"));
        send("A-1", 0, 2, 200).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("booking_cancelled"));
    }

    @Test
    void withoutARoomLeftTheSenderIsToldAndNothingIsStored() throws Exception {
        send("B-1", 0, 2, 100).andExpect(status().isCreated());
        send("B-2", 1, 3, 100).andExpect(status().isCreated());
        send("B-3", 1, 2, 100).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("room_unavailable"));
        call("GET", manager, base + "/bookings", null).andExpect(jsonPath("$.total").value(2));
        // A change that does not fit leaves the booking as it was.
        send("B-4", 5, 6, 100).andExpect(status().isCreated());
        send("B-4", 1, 2, 100).andExpect(status().isConflict());
        api("GET", "/bookings/B-4", key, null).andExpect(jsonPath("$.checkIn").value(day.plusDays(5).toString()));
    }

    @Test
    void aKeyOnlyOpensItsOwnHotelAndStopsWorkingWhenDeleted() throws Exception {
        send("C-1", 0, 1, 50).andExpect(status().isCreated());
        api("GET", "/room-types", null, null).andExpect(status().isUnauthorized());
        api("GET", "/room-types", "rh_nope", null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("bad_api_key"));
        call("GET", key, base + "/bookings", null).andExpect(status().isUnauthorized());

        Property other = hotel();
        type(other, "Suite", 90, 2);
        String otherManager = token(Role.MANAGER, other);
        String otherKey = read(call("POST", otherManager, "/properties/" + other.getId() + "/api-keys", "{\"name\":\"x\",\"source\":\"AGENCY\"}")).get("secret").asString();
        api("GET", "/bookings/C-1", otherKey, null).andExpect(status().isNotFound());
        call("GET", otherManager, base + "/api-keys", null).andExpect(status().isNotFound());
        call("GET", token(Role.RECEPTIONIST, hotel), base + "/api-keys", null).andExpect(status().isForbidden());

        var listed = read(call("GET", manager, base + "/api-keys", null)).get(0);
        assertThat(listed.get("secret").isNull()).isTrue();
        call("DELETE", manager, base + "/api-keys/" + listed.get("id").asLong(), null).andExpect(status().isNoContent());
        api("GET", "/room-types", key, null).andExpect(status().isUnauthorized());
    }

    @Test
    void aSpanishSpreadsheetIsCheckedFirstAndCanBeSentTwice() throws Exception {
        DateTimeFormatter f = DateTimeFormatter.ofPattern("dd/MM/yyyy");
        String csv = "Referencia;Huésped;Llegada;Salida;Adultos;Tipo de habitación;Precio;Pagado\r\n"
                + "77;\"Peña; Íñigo\";%s;%s;2;Doble;1.234,50 €;1.000\r\n".formatted(day.format(f), day.plusDays(3).format(f))
                + ";María Ruiz;%s;%s;1;Vista mar;80;\r\n".formatted(day.format(f), day.plusDays(1).format(f))
                + "79;Otro Más;mañana;%s;1;Doble;80;\r\n".formatted(day.format(f));
        byte[] file = csv.getBytes(Charset.forName("windows-1252"));
        load(file, true, "{}").andExpect(jsonPath("$.created").value(1)).andExpect(jsonPath("$.rejected").value(2))
                .andExpect(jsonPath("$.unknownTypes[0]").value("Vista mar")).andExpect(jsonPath("$.lines[2].problem").value("bad_date"));
        call("GET", manager, base + "/bookings", null).andExpect(jsonPath("$.total").value(0));

        long typeId = types.findByPropertyIdOrderByBasePrice(hotel.getId()).getFirst().getId();
        load(file, false, "{\"Vista mar\":" + typeId + "}").andExpect(jsonPath("$.created").value(2));
        load(file, false, "{\"Vista mar\":" + typeId + "}").andExpect(jsonPath("$.created").value(0)).andExpect(jsonPath("$.unchanged").value(2));
        call("GET", manager, base + "/bookings?q=77", null).andExpect(jsonPath("$.items[0].total").value(1234.5)).andExpect(jsonPath("$.items[0].balance").value(234.5));
    }

    @Test
    void excelFilesWorkInBothFormatsAndCancelledRowsCancel() throws Exception {
        load(excel(new HSSFWorkbook(), "ok"), false, "{}").andExpect(jsonPath("$.created").value(1));
        load(excel(new XSSFWorkbook(), "ok"), false, "{}").andExpect(jsonPath("$.unchanged").value(1));
        load(excel(new XSSFWorkbook(), "cancelled_by_guest"), false, "{}").andExpect(jsonPath("$.cancelled").value(1));
        load(excel(new XSSFWorkbook(), "cancelled_by_guest"), false, "{}").andExpect(jsonPath("$.unchanged").value(1));
        load("not a table".getBytes(), true, "{}").andExpect(status().isBadRequest());
        load(new byte[]{'P', 'K', 3, 4, 0}, true, "{}").andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("unreadable_file"));
    }

    /** As Booking.com exports it. */
    private byte[] excel(Workbook book, String state) throws Exception {
        try (book; var out = new ByteArrayOutputStream()) {
            var sheet = book.createSheet();
            var head = sheet.createRow(0);
            String[] names = {"Book number", "Guest name(s)", "Check-in", "Check-out", "Status", "Rooms", "Persons", "Price", "Unit type"};
            for (int i = 0; i < names.length; i++) {
                head.createCell(i).setCellValue(names[i]);
            }
            var row = sheet.createRow(1);
            row.createCell(0).setCellValue(4123456789d);
            row.createCell(1).setCellValue("Weber, Lena");
            var style = book.createCellStyle();
            style.setDataFormat((short) 14);
            row.createCell(2).setCellValue(day);
            row.getCell(2).setCellStyle(style);
            row.createCell(3).setCellValue(day.plusDays(2).toString());
            row.createCell(4).setCellValue(state);
            row.createCell(5).setCellValue(1);
            row.createCell(6).setCellValue(2);
            row.createCell(7).setCellValue("210.4 EUR");
            row.createCell(8).setCellValue("doble");
            book.write(out);
            return out.toByteArray();
        }
    }

    private ResultActions load(byte[] file, boolean preview, String pairs) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.multipart("/api/v1" + base + "/imports").file(new MockMultipartFile("file", "x", null, file))
                .param("source", "BOOKING_COM").param("preview", String.valueOf(preview)).param("pairs", pairs).header("Authorization", "Bearer " + manager));
    }

    private ResultActions send(String reference, int from, int to, int total) throws Exception {
        return api("POST", "/bookings", key, """
                {"reference":"%s","firstName":"Ana","lastName":"Gil","email":"ana@example.com","checkIn":"%s","checkOut":"%s","adults":2,"roomType":"doble","total":%d,"paid":50}"""
                .formatted(reference, day.plusDays(from), day.plusDays(to), total));
    }

    private ResultActions api(String method, String path, String secret, String body) throws Exception {
        var r = MockMvcRequestBuilders.request(org.springframework.http.HttpMethod.valueOf(method), java.net.URI.create("/api/v1/intake" + path));
        if (secret != null) {
            r.header("X-Api-Key", secret);
        }
        if (body != null) {
            r.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(r);
    }
}
