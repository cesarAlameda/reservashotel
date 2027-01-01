package com.csaralameda.reservashotel.report;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.AvailabilityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

/** Hotel KPIs over the nights of [from, to]. Cancelled, no-show and pending bookings do not count. */
@RestController
@RequestMapping("/api/v1/properties/{propertyId}/reports")
@PreAuthorize(Access.MANAGEMENT)
@RequiredArgsConstructor
public class ReportController {

    private static final String SOLD = " b.property_id = :p and b.status in ('CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT') ";

    public record Day(LocalDate date, int sold, BigDecimal revenue) {
    }

    public record Slice(String key, int nights, BigDecimal revenue) {
    }

    public record Report(int roomNights, int soldNights, BigDecimal occupancy, BigDecimal adr, BigDecimal revpar, BigDecimal roomRevenue,
                         BigDecimal extrasRevenue, int bookings, int cancelled, List<Day> days, List<Slice> bySource, List<Slice> byRoomType) {
    }

    private final JdbcClient db;

    @GetMapping
    public Report report(@PathVariable Long propertyId, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        AvailabilityService.validateDates(from, to.plusDays(1));
        List<Day> days = query("""
                select d::date as date, count(n.night)::int as sold, coalesce(sum(n.price), 0) as revenue
                from generate_series(:from::date, :to::date, interval '1 day') d
                left join (booking_nights n join bookings b on b.id = n.booking_id and""" + SOLD + """
                ) on n.night = d::date group by d order by d""", propertyId, from, to).query(Day.class).list();
        int sold = days.stream().mapToInt(Day::sold).sum();
        BigDecimal revenue = days.stream().map(Day::revenue).reduce(BigDecimal.ZERO, BigDecimal::add);

        int activeRooms = db.sql("select count(*) from rooms where property_id = :p and active").param("p", propertyId).query(Integer.class).single();
        // An imported block is a night sold elsewhere, so only maintenance reduces what could be sold.
        int blocked = query("""
                select count(distinct (k.room_id, d))::int from room_blocks k join rooms r on r.id = k.room_id and r.active,
                generate_series(:from::date, :to::date, interval '1 day') d
                where k.property_id = :p and k.source = 'MANUAL' and d >= k.start_date and d < k.end_date""", propertyId, from, to).query(Integer.class).single();
        int roomNights = Math.max(0, activeRooms * (int) (ChronoUnit.DAYS.between(from, to) + 1) - blocked);

        BigDecimal extras = query("select coalesce(sum(c.amount), 0) from booking_charges c join bookings b on b.id = c.booking_id where" + SOLD
                + "and b.check_in between :from and :to", propertyId, from, to).query(BigDecimal.class).single();
        String slices = "select %s as key, count(*)::int as nights, sum(n.price) as revenue from booking_nights n join bookings b on b.id = n.booking_id "
                + "join rooms r on r.id = b.room_id join room_types t on t.id = r.room_type_id where" + SOLD
                + "and n.night between :from and :to group by 1 order by 3 desc";
        int bookings = query("select count(*) from bookings b where" + SOLD + "and b.check_in between :from and :to", propertyId, from, to).query(Integer.class).single();
        int cancelled = query("select count(*) from bookings b where b.property_id = :p and b.status in ('CANCELLED', 'NO_SHOW') and b.check_in between :from and :to",
                propertyId, from, to).query(Integer.class).single();

        return new Report(roomNights, sold, ratio(BigDecimal.valueOf(sold * 100L), roomNights), ratio(revenue, sold), ratio(revenue, roomNights),
                revenue, extras, bookings, cancelled, days,
                query(slices.formatted("b.source"), propertyId, from, to).query(Slice.class).list(),
                query(slices.formatted("t.name"), propertyId, from, to).query(Slice.class).list());
    }

    @GetMapping("/bookings.csv")
    public ResponseEntity<byte[]> csv(@PathVariable Long propertyId, @RequestParam LocalDate from, @RequestParam LocalDate to) {
        AvailabilityService.validateDates(from, to.plusDays(1));
        StringBuilder out = new StringBuilder("\uFEFFcode;status;source;guest;room;room_type;check_in;check_out;adults;children;room_total;charges;paid\n");
        query("""
                select b.code, b.status, b.source, g.first_name || ' ' || g.last_name, r.number, t.name, b.check_in, b.check_out, b.adults, b.children,
                       b.room_total, (select coalesce(sum(amount), 0) from booking_charges where booking_id = b.id),
                       (select coalesce(sum(amount), 0) from payments where booking_id = b.id)
                from bookings b join guests g on g.id = b.guest_id join rooms r on r.id = b.room_id join room_types t on t.id = r.room_type_id
                where b.property_id = :p and b.check_in between :from and :to order by b.check_in, b.id""", propertyId, from, to)
                .query((rs, i) -> {
                    for (int c = 1; c <= 13; c++) {
                        out.append(c > 1 ? ";" : "").append(csvField(rs.getString(c)));
                    }
                    return out.append('\n');
                }).list();
        return ResponseEntity.ok().contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"bookings-" + from + "-" + to + ".csv\"")
                .body(out.toString().getBytes(StandardCharsets.UTF_8));
    }

    /** Guests type their own names, so cells must not start a formula when opened in a spreadsheet. */
    static String csvField(String v) {
        if (v == null) {
            return "";
        }
        String safe = v.matches("^[=+@\\t\\r-].*") && !v.matches("-?[0-9.]+") ? "'" + v : v;
        return safe.matches("(?s).*[;\"\\n].*") ? '"' + safe.replace("\"", "\"\"") + '"' : safe;
    }

    private JdbcClient.StatementSpec query(String sql, Long propertyId, LocalDate from, LocalDate to) {
        return db.sql(sql).param("p", propertyId).param("from", from).param("to", to);
    }

    private static BigDecimal ratio(BigDecimal a, int b) {
        return b == 0 ? BigDecimal.ZERO : a.divide(BigDecimal.valueOf(b), 2, RoundingMode.HALF_UP);
    }
}
