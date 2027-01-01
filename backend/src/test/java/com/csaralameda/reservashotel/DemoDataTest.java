package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.demo.DemoData;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.hamcrest.Matchers.greaterThan;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class DemoDataTest extends IntegrationTest {

    @Autowired
    DemoData demo;

    @Test
    void demoHotelLoadsAndEveryScreenHasData() throws Exception {
        demo.load();
        Long id = properties.findAll().stream().filter(p -> p.getSlug().equals("bahia-serena")).findFirst().orElseThrow().getId();
        // The booking website is off until a hotel asks for it.
        call("GET", null, "/public/properties/bahia-serena", null).andExpect(status().isNotFound());
        call("GET", null, "/public/properties", null).andExpect(jsonPath("$[?(@.slug == 'bahia-serena')]").isEmpty());
        call("GET", token(Role.ADMIN), "/properties/" + id + "/dashboard", null).andExpect(status().isOk()).andExpect(jsonPath("$.inHouseRooms").value(greaterThan(5)));
    }
}
