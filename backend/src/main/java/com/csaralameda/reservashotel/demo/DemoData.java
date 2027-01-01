package com.csaralameda.reservashotel.demo;

import com.csaralameda.reservashotel.billing.InvoiceService;
import com.csaralameda.reservashotel.booking.*;
import com.csaralameda.reservashotel.common.ApiException;
import com.csaralameda.reservashotel.extra.Extra;
import com.csaralameda.reservashotel.extra.ExtraRepository;
import com.csaralameda.reservashotel.guest.Guest;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.rate.RateRule;
import com.csaralameda.reservashotel.rate.RateRuleRepository;
import com.csaralameda.reservashotel.room.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** A believable invented hotel, built around today so every screen has something to show. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DemoData {

    /** Country, first names and surnames; each list is combined with itself to make different people. */
    private static final String[][] GUESTS = {
            {"ES", "Lucía,Mateo,Carmen,Hugo,Marta,Álvaro,Irene,Pablo", "Herrero Campos,Ferrer Vidal,Ibáñez Soto,Navarro Gil,Quintana León,Pons Serra,Castaño Rubio,Bermejo Lara"},
            {"FR", "Sophie,Julien,Camille,Antoine,Élise", "Laurent,Moreau,Garnier,Chevalier,Roux"},
            {"GB", "Emma,Oliver,Harriet,Callum,Imogen", "Whitfield,Hartley,Pemberton,Ashworth,Langley"},
            {"DE", "Lars,Greta,Jonas,Annika", "Bergmann,Hoffmann,Vogel,Lindner"},
            {"IT", "Giulia,Marco,Chiara,Lorenzo", "Romano,De Santis,Ferrara,Galli"},
            {"PT", "Inês,Tiago,Beatriz", "Carvalho,Almeida,Teixeira"},
            {"NL", "Nora,Pieter,Sanne", "van Dijk,Jansen,de Boer"},
            {"SE", "Anna,Elias", "Lindqvist,Nyström"},
            {"MX", "Valeria,Diego,Ximena", "Montes Rey,Salinas Cruz,Arriaga Luna"},
            {"IE", "Aoife,Cormac", "Brennan,Gallagher"},
            {"JP", "Kenji,Haruka", "Watanabe,Fujimoto"}};

    private static final BookingSource[] SOURCES = {BookingSource.WEBSITE, BookingSource.BOOKING_COM, BookingSource.AIRBNB, BookingSource.BOOKING_COM,
            BookingSource.BOOKING_COM, BookingSource.PHONE, BookingSource.EXPEDIA, BookingSource.DIRECT, BookingSource.AGENCY};

    private final PropertyRepository properties;
    private final RoomTypeRepository types;
    private final RoomRepository rooms;
    private final RoomBlockRepository blocks;
    private final RateRuleRepository rates;
    private final ExtraRepository extras;
    private final BookingService bookings;
    private final InvoiceService invoices;

    @Transactional
    public void load() {
        Random random = new Random(7);
        Property p = new Property();
        p.setSlug("bahia-serena");
        p.setName("Hotel Bahía Serena");
        p.setTagline("Veintidós habitaciones frente al puerto viejo");
        p.setDescription("Un edificio de 1926 a cuatro pasos del muelle. Balcones al mar, desayuno hasta las once y bicicletas en la puerta.");
        p.setAddress("Paseo del Muelle, 14");
        p.setCity("Puerto Alba");
        p.setPhone("+34 900 000 000");
        p.setEmail("hola@bahiaserena.example");
        p.setLegalName("Bahía Serena Hoteles, S.L.");
        p.setTaxId("B00000000");
        properties.save(p);
        Long pid = p.getId();
        LocalDate today = p.today();

        RoomType single = type(pid, "Individual", "Tranquila y luminosa, da al patio de los limoneros.", 62, 1, "1 cama de 105 cm", 14, "Wifi,Escritorio,Aire acondicionado");
        RoomType dbl = type(pid, "Doble", "Balcón francés sobre la plaza y una cama en la que apetece quedarse.", 94, 2, "1 cama de 160 cm", 20, "Wifi,Balcón,Aire acondicionado,Cafetera");
        RoomType sea = type(pid, "Doble con vistas al mar", "El puerto entero desde la ventana. Pide la 304 si te gusta madrugar.", 128, 3, "1 cama de 180 cm y sofá cama", 26, "Wifi,Vistas al mar,Balcón,Bañera,Cafetera");
        RoomType suite = type(pid, "Suite del faro", "La última planta, con terraza propia y el faro enfrente.", 215, 4, "1 cama de 200 cm y 2 individuales", 48, "Wifi,Terraza,Vistas al mar,Bañera,Salón,Minibar");

        List<Room> all = new ArrayList<>();
        for (int floor = 1; floor <= 4; floor++) {
            for (int n = 1; n <= (floor == 4 ? 4 : 6); n++) {
                Room r = new Room();
                r.setPropertyId(pid);
                r.setFloor(floor);
                r.setNumber(floor + "0" + n);
                r.setRoomType(floor == 4 ? suite : n == 1 ? single : n <= 3 ? dbl : sea);
                all.add(rooms.save(r));
            }
        }

        rate(pid, null, "Fin de semana", today.minusDays(120), today.plusDays(400), 0b0110000, "18", 1, 0);
        LocalDate summer = LocalDate.of(today.getMonthValue() > 9 ? today.getYear() + 1 : today.getYear(), 7, 1);
        rate(pid, null, "Temporada alta", summer, summer.plusDays(61), 127, "35", 2, 10);
        rate(pid, suite.getId(), "Suite en temporada alta", summer, summer.plusDays(61), 127, "45", 3, 10);

        Extra breakfast = extra(pid, "Desayuno", "Bufé con fruta, bollería y huevos al momento", "14", Extra.ChargeMode.PER_PERSON_NIGHT);
        Extra parking = extra(pid, "Aparcamiento", "Plaza cubierta a 50 metros", "16", Extra.ChargeMode.PER_NIGHT);
        extra(pid, "Traslado al aeropuerto", "Coche privado, hasta 4 personas", "45", Extra.ChargeMode.PER_STAY);
        extra(pid, "Bicicletas", "Dos horas o toda la estancia", "12", Extra.ChargeMode.PER_PERSON);

        List<Guest> people = new ArrayList<>();
        for (String[] g : GUESTS) {
            String[] first = g[1].split(",");
            String[] last = g[2].split(",");
            for (int i = 0; i < first.length * 3; i++) {
                Guest guest = new Guest();
                guest.setPropertyId(pid);
                guest.setFirstName(first[i % first.length]);
                guest.setLastName(last[(i + i / first.length) % last.length]);
                guest.setNationality(g[0]);
                guest.setCountry(g[0]);
                guest.setEmail("guest" + (people.size() + 1) + "@example.com");
                guest.setPhone("+34 600 000 " + (100 + people.size()));
                guest.setVip(people.size() % 17 == 0);
                people.add(guest);
            }
        }
        Map<Guest, LocalDate> lastStay = new HashMap<>();
        List<Booking> finished = new ArrayList<>();

        int created = 0;
        for (Room room : all) {
            LocalDate day = today.minusDays(45 + random.nextInt(4));
            while (day.isBefore(today.plusDays(45))) {
                // Fuller around today, thinner further ahead, as real books are.
                long ahead = Math.max(0, ChronoUnit.DAYS.between(today, day));
                if (random.nextInt(100) < 22 + ahead) {
                    day = day.plusDays(1 + random.nextInt(3));
                    continue;
                }
                int nights = 1 + random.nextInt(5);
                int capacity = room.getRoomType().getCapacity();
                int adults = Math.min(capacity, 1 + random.nextInt(2));
                int children = capacity > 2 && random.nextInt(4) == 0 ? 1 : 0;
                Guest guest = pick(people, lastStay, day, random);
                List<Long> picks = random.nextInt(3) == 0 ? List.of() : random.nextInt(3) == 0 ? List.of(breakfast.getId(), parking.getId()) : List.of(breakfast.getId());
                boolean pending = day.isAfter(today.plusDays(2)) && random.nextInt(12) == 0;
                BookingSource source = SOURCES[random.nextInt(SOURCES.length)];
                try {
                    Booking b = bookings.create(pid, new BookingService.NewBooking(null, room.getId(), guest, day, day.plusDays(nights), adults, children,
                            pending ? BookingStatus.PENDING : BookingStatus.CONFIRMED, source, picks, null, null,
                            random.nextInt(8) == 0 ? "Llegaremos después de las 22:00" : null, null, "ES".equals(guest.getCountry()) ? "es" : "en",
                            source.intermediary() ? new BookingService.Origin(String.valueOf(3_000_000_000L + random.nextInt(900_000_000)), false, null, null) : null,
                            false, false));
                    age(pid, b, p, today, random);
                    created++;
                    lastStay.merge(guest, b.getCheckIn(), (x, y) -> x.isAfter(y) ? x : y);
                    if (b.getStatus() == BookingStatus.CHECKED_OUT) {
                        finished.add(b);
                    }
                } catch (ApiException e) {
                    log.debug("Skipped a sample booking: {}", e.getMessage());
                }
                day = day.plusDays(nights);
            }
        }

        finished.stream().sorted(Comparator.comparing(Booking::getCheckOut).reversed()).limit(9).forEach(b -> {
            b.getGuest().setDocumentType("PASSPORT");
            b.getGuest().setDocumentNumber("X" + (1000000 + random.nextInt(8999999)));
            invoices.issue(pid, b.getId(), new InvoiceService.Customer(null, null, null));
        });

        for (int i : new int[]{1, 9, 15}) {
            all.get(i).setHousekeeping(i == 9 ? Housekeeping.CLEANING : Housekeeping.DIRTY);
        }
        Set<Long> busy = rooms.findBusyIds(pid, today.plusDays(6), today.plusDays(10), 0L);
        all.stream().filter(r -> !busy.contains(r.getId())).findFirst().ifPresent(r -> {
            RoomBlock block = new RoomBlock();
            block.setPropertyId(pid);
            block.setRoomId(r.getId());
            block.setStartDate(today.plusDays(6));
            block.setEndDate(today.plusDays(10));
            block.setReason("Pintura");
            blocks.save(block);
        });
        log.info("Demo hotel ready with {} rooms and {} bookings", all.size(), created);
    }

    /** Someone without another stay close to that day: nobody sleeps in two rooms on the same night. */
    private Guest pick(List<Guest> people, Map<Guest, LocalDate> lastStay, LocalDate day, Random random) {
        Guest guest;
        do {
            guest = people.get(random.nextInt(people.size()));
        } while (lastStay.containsKey(guest) && Math.abs(ChronoUnit.DAYS.between(lastStay.get(guest), day)) < 14);
        return guest;
    }

    /** Takes a sample booking to the state it would have today. */
    private void age(Long pid, Booking b, Property p, LocalDate today, Random random) {
        b.setCreatedAt(b.getCheckIn().minusDays(3 + random.nextInt(25)).atTime(11, 0).atZone(p.zone()).toInstant());
        if (b.getCreatedAt().isAfter(Instant.now())) {
            b.setCreatedAt(Instant.now());
        }
        boolean past = !b.getCheckOut().isAfter(today);
        boolean leavingToday = b.getCheckOut().equals(today) && random.nextInt(3) > 0;
        if (past && !leavingToday && random.nextInt(14) == 0) {
            b.setStatus(random.nextInt(3) == 0 ? BookingStatus.NO_SHOW : BookingStatus.CANCELLED);
            b.getCharges().clear();
            return;
        }
        if (b.getCheckIn().isBefore(today)) {
            b.setStatus(past && !leavingToday ? BookingStatus.CHECKED_OUT : BookingStatus.CHECKED_IN);
            b.setCheckedInAt(b.getCheckIn().atTime(16, 0).atZone(p.zone()).toInstant());
            if (b.getStatus() == BookingStatus.CHECKED_OUT) {
                b.setCheckedOutAt(b.getCheckOut().atTime(11, 0).atZone(p.zone()).toInstant());
            }
        }
        if (b.getStatus() == BookingStatus.CHECKED_OUT || random.nextInt(3) == 0) {
            bookings.pay(pid, b.getId(), b.total(), random.nextInt(4) == 0 ? Payment.Method.CASH : Payment.Method.CARD, null);
        } else if (random.nextInt(2) == 0) {
            bookings.pay(pid, b.getId(), b.getNights().getFirst().price(), Payment.Method.CARD, "Depósito");
        }
    }

    private RoomType type(Long pid, String name, String description, int price, int capacity, String beds, int size, String amenities) {
        RoomType t = new RoomType();
        t.setPropertyId(pid);
        t.setName(name);
        t.setDescription(description);
        t.setBasePrice(BigDecimal.valueOf(price));
        t.setCapacity(capacity);
        t.setBeds(beds);
        t.setSizeSqm(size);
        t.setAmenities(amenities);
        return types.save(t);
    }

    private void rate(Long pid, Long typeId, String name, LocalDate from, LocalDate to, int weekdays, String percent, int minNights, int priority) {
        RateRule r = new RateRule();
        r.setPropertyId(pid);
        r.setRoomTypeId(typeId);
        r.setName(name);
        r.setStartDate(from);
        r.setEndDate(to);
        r.setWeekdays(weekdays);
        r.setAdjustment(RateRule.Adjustment.PERCENT);
        r.setAmount(new BigDecimal(percent));
        r.setMinNights(minNights);
        r.setPriority(priority);
        rates.save(r);
    }

    private Extra extra(Long pid, String name, String description, String price, Extra.ChargeMode mode) {
        Extra e = new Extra();
        e.setPropertyId(pid);
        e.setName(name);
        e.setDescription(description);
        e.setPrice(new BigDecimal(price));
        e.setChargeMode(mode);
        return extras.save(e);
    }
}
