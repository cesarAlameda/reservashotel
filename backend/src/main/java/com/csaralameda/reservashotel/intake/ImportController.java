package com.csaralameda.reservashotel.intake;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.Booking;
import com.csaralameda.reservashotel.booking.BookingSource;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.room.RoomType;
import com.csaralameda.reservashotel.room.RoomTypeRepository;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.*;

/** Booking lists exported from a channel, from another program or kept in a spreadsheet. */
@RestController
@RequestMapping("/api/v1/properties/{propertyId}/imports")
@PreAuthorize(Access.MANAGEMENT)
@RequiredArgsConstructor
public class ImportController {

    private static final int MAX_ROWS = 5000;

    /** Headers we recognise for each field, without accents or punctuation. Includes the ones Booking.com and Airbnb export. */
    private static final Map<String, List<String>> COLUMNS = Map.ofEntries(
            Map.entry("reference", List.of("referencia", "reference", "localizador", "numero de reserva", "n de reserva", "book number", "booking number", "confirmation code", "codigo de confirmacion", "codigo", "id")),
            Map.entry("firstName", List.of("nombre", "first name")),
            Map.entry("lastName", List.of("apellidos", "apellido", "last name", "surname")),
            Map.entry("fullName", List.of("huesped", "cliente", "titular", "nombre del huesped", "nombre y apellidos", "nombre del cliente", "guest name s", "guest name", "guest", "booked by", "reservado por")),
            Map.entry("email", List.of("correo", "email", "e mail", "correo electronico")),
            Map.entry("phone", List.of("telefono", "phone", "phone number", "contact", "numero de telefono")),
            Map.entry("checkIn", List.of("llegada", "entrada", "fecha de entrada", "fecha de llegada", "check in", "checkin", "start date", "arrival")),
            Map.entry("checkOut", List.of("salida", "fecha de salida", "check out", "checkout", "end date", "departure")),
            Map.entry("adults", List.of("adultos", "adults", "of adults", "n de adultos", "personas", "persons")),
            Map.entry("children", List.of("ninos", "children", "of children", "n de ninos")),
            Map.entry("roomType", List.of("tipo de habitacion", "habitacion", "tipo", "room type", "unit type", "tipo de unidad", "tipo de alojamiento", "listing", "anuncio")),
            Map.entry("total", List.of("precio", "total", "importe", "price", "amount", "earnings")),
            Map.entry("paid", List.of("pagado", "cobrado", "paid")),
            Map.entry("status", List.of("estado", "status")),
            Map.entry("rooms", List.of("habitaciones", "rooms")),
            Map.entry("requests", List.of("peticiones", "observaciones", "comentarios", "remarks", "notas", "notes")));

    /** {@code roomType} is the text of the file, so that an unknown one can be paired with a type of the hotel. */
    public record Line(int row, String reference, String guest, String checkIn, String checkOut, String roomType, IntakeService.Outcome outcome,
                       String code, String problem) {
    }

    public record Report(boolean preview, int created, int updated, int cancelled, int unchanged, int rejected, List<String> unknownTypes, List<Line> lines) {
    }

    private final IntakeService intake;
    private final RoomTypeRepository types;
    private final TransactionTemplate tx;
    private final Validator validator;
    private final JsonMapper json;

    /**
     * Each row is saved on its own, so a bad one does not stop the rest, and the same file can be sent again after fixing it.
     *
     * @param preview checks every row and saves nothing
     * @param pairs   JSON object that pairs room type names of the file with room type ids of the hotel
     */
    @PostMapping
    public Report load(@PathVariable Long propertyId, @RequestParam MultipartFile file, @RequestParam BookingSource source,
                       @RequestParam(defaultValue = "true") boolean preview, @RequestParam(defaultValue = "{}") String pairs) throws IOException {
        List<List<String>> table;
        Map<String, Long> paired;
        try {
            table = TableReader.read(file.getBytes()).stream().filter(r -> r.stream().anyMatch(c -> !c.isBlank())).toList();
            paired = json.readValue(pairs, new TypeReference<>() {
            });
        } catch (IOException | RuntimeException e) {
            throw ApiException.badRequest("unreadable_file", "The file is not a readable CSV or Excel file");
        }
        if (table.size() < 2) {
            throw ApiException.badRequest("empty_file", "The file has no bookings");
        }
        if (table.size() > MAX_ROWS + 1) {
            throw ApiException.badRequest("too_many_rows", "Split the file: up to " + MAX_ROWS + " bookings at a time");
        }
        Map<String, Integer> columns = columns(table.getFirst());
        if (!columns.containsKey("checkIn") || !columns.containsKey("checkOut") || !(columns.containsKey("fullName") || columns.containsKey("lastName") || columns.containsKey("firstName"))) {
            throw ApiException.badRequest("missing_columns", "The first row needs at least guest, arrival and departure");
        }

        List<RoomType> hotelTypes = types.findByPropertyIdOrderByBasePrice(propertyId).stream().filter(RoomType::isActive).toList();
        Set<String> unknown = new LinkedHashSet<>();
        Map<String, Integer> repeated = new HashMap<>();
        List<Line> lines = new ArrayList<>();
        for (int i = 1; i < table.size(); i++) {
            List<String> cells = table.get(i);
            Map<String, String> row = new HashMap<>();
            columns.forEach((field, at) -> {
                String v = at < cells.size() ? cells.get(at) : "";
                if (!v.isBlank()) {
                    row.put(field, v);
                }
            });
            String typeName = row.getOrDefault("roomType", hotelTypes.size() == 1 ? hotelTypes.getFirst().getName() : "");
            Long typeId = paired.getOrDefault(typeName, hotelTypes.stream().filter(t -> t.getName().equalsIgnoreCase(typeName)).map(RoomType::getId).findFirst().orElse(null));
            String[] name = name(row);
            String reference = row.get("reference");
            if (reference == null) {
                // The same file again must not duplicate anything, and two equal rows are two rooms.
                String key = String.join("|", name[0], name[1], row.getOrDefault("checkIn", ""), row.getOrDefault("checkOut", ""), typeName).toLowerCase(Locale.ROOT);
                int n = repeated.merge(key, 1, Integer::sum);
                reference = "F-" + UUID.nameUUIDFromBytes((key + "|" + n).getBytes(StandardCharsets.UTF_8)).toString().substring(0, 13);
            }
            IntakeService.Outcome outcome = IntakeService.Outcome.REJECTED;
            String code = null;
            String problem = null;
            try {
                IntakeService.Result r = save(propertyId, source, row, name, reference, typeId, preview);
                outcome = r.outcome();
                code = preview || r.booking() == null ? null : r.booking().getCode();
            } catch (ApiException e) {
                problem = e.getCode();
                if (problem.equals("unknown_room_type")) {
                    unknown.add(typeName);
                }
            } catch (DataIntegrityViolationException e) {
                problem = "room_unavailable";
            }
            lines.add(new Line(i + 1, row.get("reference"), (name[0] + " " + name[1]).trim(), row.get("checkIn"), row.get("checkOut"), typeName, outcome, code, problem));
        }
        return new Report(preview, count(lines, IntakeService.Outcome.CREATED), count(lines, IntakeService.Outcome.UPDATED), count(lines, IntakeService.Outcome.CANCELLED),
                count(lines, IntakeService.Outcome.UNCHANGED) + count(lines, IntakeService.Outcome.SKIPPED), count(lines, IntakeService.Outcome.REJECTED), List.copyOf(unknown), lines);
    }

    private IntakeService.Result save(Long propertyId, BookingSource source, Map<String, String> row, String[] name, String reference, Long typeId, boolean preview) {
        String status = plain(row.getOrDefault("status", ""));
        boolean dropped = status.contains("cancel") || status.contains("anulad") || status.contains("no show");
        if (dropped && intake.find(propertyId, source, reference).map(Booking::getStatus).filter(s -> !s.voided()).isEmpty()) {
            return new IntakeService.Result(IntakeService.Outcome.SKIPPED, null);
        }
        if (row.containsKey("rooms") && !row.get("rooms").equals("1") && row.get("rooms").matches("\\d+")) {
            throw ApiException.badRequest("several_rooms", "Write one row for each room");
        }
        if (name[1].isBlank()) {
            throw ApiException.badRequest("guest_required", "The guest's name is missing");
        }
        IncomingBooking in = new IncomingBooking(reference, name[0], name[1], row.get("email"), row.get("phone"), null, date(row.get("checkIn")), date(row.get("checkOut")),
                number(row.get("adults")), number(row.get("children")), typeId == null ? -1L : typeId, null, money(row.get("total")), money(row.get("paid")),
                row.get("requests"), null);
        for (ConstraintViolation<IncomingBooking> v : validator.validate(in)) {
            throw ApiException.badRequest("bad_" + v.getPropertyPath(), v.getMessage());
        }
        return tx.execute(s -> {
            if (preview) {
                s.setRollbackOnly();
            }
            return dropped ? intake.cancel(propertyId, source, reference) : intake.register(propertyId, source, in);
        });
    }

    private static int count(List<Line> lines, IntakeService.Outcome o) {
        return (int) lines.stream().filter(l -> l.outcome() == o).count();
    }

    static Map<String, Integer> columns(List<String> header) {
        List<String> names = header.stream().map(ImportController::plain).toList();
        Map<String, Integer> found = new HashMap<>();
        COLUMNS.forEach((field, aliases) -> aliases.stream().map(names::indexOf).filter(i -> i >= 0).findFirst().ifPresent(i -> found.put(field, i)));
        return found;
    }

    static String plain(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }

    /** First name and surnames. A single column may hold "Surname, Name" or "Name Surname". */
    static String[] name(Map<String, String> row) {
        if (row.containsKey("lastName")) {
            return new String[]{row.getOrDefault("firstName", "-"), row.get("lastName")};
        }
        String full = row.getOrDefault("fullName", row.getOrDefault("firstName", "")).trim();
        int comma = full.indexOf(',');
        if (comma > 0 && comma < full.length() - 1) {
            return new String[]{full.substring(comma + 1).trim(), full.substring(0, comma).trim()};
        }
        int space = full.indexOf(' ');
        return space < 0 ? new String[]{full, full.isEmpty() ? "" : "-"} : new String[]{full.substring(0, space), full.substring(space + 1).trim()};
    }

    /** Day first when written with numbers, as in Europe. */
    static LocalDate date(String s) {
        if (s == null) {
            throw ApiException.badRequest("bad_date", "A date is missing");
        }
        String[] p = s.trim().split("[T ]")[0].split("[-/.]");
        try {
            int a = Integer.parseInt(p[0]);
            int month = Integer.parseInt(p[1]);
            int c = Integer.parseInt(p[2]);
            return p[0].length() == 4 ? LocalDate.of(a, month, c) : LocalDate.of(c < 100 ? 2000 + c : c, month, a);
        } catch (DateTimeException | NumberFormatException | ArrayIndexOutOfBoundsException e) {
            throw ApiException.badRequest("bad_date", "Unknown date: " + s);
        }
    }

    /** Accepts 1.234,50 € and 1,234.50 EUR. */
    static BigDecimal money(String s) {
        if (s == null) {
            return null;
        }
        String n = s.replaceAll("[^0-9.,-]", "");
        int mark = Math.max(n.lastIndexOf(','), n.lastIndexOf('.'));
        if (mark >= 0) {
            boolean single = n.indexOf(n.charAt(mark)) == mark && (n.indexOf(',') < 0 || n.indexOf('.') < 0);
            boolean thousands = single && n.length() - mark - 1 == 3 || !single && n.indexOf(n.charAt(mark)) != mark;
            n = thousands ? n.replaceAll("[.,]", "") : n.substring(0, mark).replaceAll("[.,]", "") + "." + n.substring(mark + 1);
        }
        try {
            return new BigDecimal(n).setScale(2, java.math.RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("bad_total", "Unknown amount: " + s);
        }
    }

    private static Integer number(String s) {
        try {
            return s == null ? null : new BigDecimal(s.trim()).intValue();
        } catch (NumberFormatException e) {
            throw ApiException.badRequest("bad_adults", "Unknown number of people: " + s);
        }
    }
}
