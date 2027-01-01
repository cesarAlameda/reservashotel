package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.*;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.property.PropertyRepository;
import com.csaralameda.reservashotel.room.*;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;

/** Runs against a real PostgreSQL: the overlap constraint and the locks are part of what is being tested. */
@SpringBootTest(properties = {"app.admin-password=admin-password-1", "app.demo-data=false"})
@AutoConfigureMockMvc
abstract class IntegrationTest {

    private static final EmbeddedPostgres DB = start();
    private static final AtomicInteger SEQ = new AtomicInteger();
    static final String PASSWORD = "a-long-password";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    PropertyRepository properties;
    @Autowired
    RoomTypeRepository types;
    @Autowired
    RoomRepository rooms;
    @Autowired
    UserRepository users;
    @Autowired
    AuthService auth;

    /** Full-strength hashing would take most of the time of the suite. */
    @TestConfiguration
    static class FastHashing {
        @Bean
        @Primary
        PasswordEncoder fastEncoder() {
            return new BCryptPasswordEncoder(4);
        }
    }

    private static EmbeddedPostgres start() {
        try {
            return EmbeddedPostgres.start();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", () -> DB.getJdbcUrl("postgres", "postgres"));
        r.add("spring.datasource.username", () -> "postgres");
        r.add("spring.datasource.password", () -> "postgres");
    }

    Property hotel() {
        Property p = new Property();
        p.setSlug("hotel-" + SEQ.incrementAndGet());
        p.setName("Test hotel");
        p.setOnlineBooking(true);
        return properties.save(p);
    }

    RoomType type(Property p, String name, int price, int capacity) {
        RoomType t = new RoomType();
        t.setPropertyId(p.getId());
        t.setName(name);
        t.setBasePrice(BigDecimal.valueOf(price));
        t.setCapacity(capacity);
        return types.save(t);
    }

    Room room(RoomType t, String number) {
        Room r = new Room();
        r.setPropertyId(t.getPropertyId());
        r.setRoomType(t);
        r.setNumber(number);
        r.setFloor(1);
        return rooms.save(r);
    }

    String token(Role role, Property... access) {
        User u = new User();
        u.setEmail("user" + SEQ.incrementAndGet() + "@example.com");
        u.setFullName(role.name());
        u.setRole(role);
        u.setPropertyIds(Set.of(java.util.Arrays.stream(access).map(Property::getId).toArray(Long[]::new)));
        auth.setPassword(u, PASSWORD);
        return auth.login(u.getEmail(), PASSWORD).accessToken();
    }

    ResultActions call(String method, String token, String url, String body) throws Exception {
        MockHttpServletRequestBuilder r = MockMvcRequestBuilders.request(org.springframework.http.HttpMethod.valueOf(method), java.net.URI.create("/api/v1" + url));
        if (token != null) {
            r.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            r.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mvc.perform(r);
    }

    JsonNode read(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
}
