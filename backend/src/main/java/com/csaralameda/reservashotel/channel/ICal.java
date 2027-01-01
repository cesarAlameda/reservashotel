package com.csaralameda.reservashotel.channel;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The small part of RFC 5545 that booking channels exchange: all-day events, each one a stay or a closure. */
final class ICal {

    /** {@code reference}: the booking number, when the channel writes it in the description. */
    record Event(String uid, LocalDate start, LocalDate end, String summary, String reference) {

        String key() {
            String k = uid.isBlank() ? start + "/" + end : uid;
            return k.length() > 255 ? k.substring(0, 255) : k;
        }
    }

    private static final DateTimeFormatter DATE = DateTimeFormatter.BASIC_ISO_DATE;
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);

    private static final Pattern REFERENCE = Pattern.compile("reservations/details/([A-Za-z0-9]{4,40})");

    private ICal() {
    }

    static String write(String name, List<Event> events) {
        StringBuilder out = new StringBuilder("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//ReservaHotel//EN\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:")
                .append(escape(name)).append("\r\n");
        String now = STAMP.format(Instant.now());
        for (Event e : events) {
            out.append("BEGIN:VEVENT\r\nUID:").append(e.uid()).append("\r\nDTSTAMP:").append(now)
                    .append("\r\nDTSTART;VALUE=DATE:").append(DATE.format(e.start()))
                    .append("\r\nDTEND;VALUE=DATE:").append(DATE.format(e.end()))
                    .append("\r\nSUMMARY:").append(escape(e.summary())).append("\r\nEND:VEVENT\r\n");
        }
        return out.append("END:VCALENDAR\r\n").toString();
    }

    static List<Event> parse(String text) {
        if (!text.contains("BEGIN:VCALENDAR")) {
            throw new IllegalArgumentException("The address does not return an iCalendar file");
        }
        List<Event> events = new ArrayList<>();
        String uid = "";
        String summary = "";
        String reference = null;
        LocalDate start = null;
        LocalDate end = null;
        boolean cancelled = false;
        for (String line : text.replaceAll("\r?\n[ \t]", "").split("\r?\n")) {
            int colon = line.indexOf(':');
            if (colon < 0) {
                continue;
            }
            String name = line.substring(0, colon).split(";")[0].toUpperCase();
            String value = line.substring(colon + 1).trim();
            switch (name) {
                case "BEGIN" -> {
                    if (value.equals("VEVENT")) {
                        uid = summary = "";
                        start = end = null;
                        reference = null;
                        cancelled = false;
                    }
                }
                case "UID" -> uid = value;
                case "SUMMARY" -> summary = value.replace("\\,", ",").replace("\\;", ";");
                case "DESCRIPTION" -> {
                    Matcher m = REFERENCE.matcher(value);
                    reference = m.find() ? m.group(1) : null;
                }
                case "STATUS" -> cancelled = value.equalsIgnoreCase("CANCELLED");
                case "DTSTART" -> start = date(value);
                case "DTEND" -> end = date(value);
                case "END" -> {
                    if (value.equals("VEVENT") && start != null && !cancelled) {
                        events.add(new Event(uid, start, end == null || !end.isAfter(start) ? start.plusDays(1) : end, summary, reference));
                    }
                }
                default -> {
                }
            }
        }
        return events;
    }

    private static LocalDate date(String value) {
        return LocalDate.parse(value.substring(0, Math.min(8, value.length())), DATE);
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", " ");
    }
}
