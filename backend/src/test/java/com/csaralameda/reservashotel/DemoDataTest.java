package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.demo.DemoData;
import com.csaralameda.reservashotel.property.Property;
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
        Long id = properties.findBySlugAndOnlineBookingTrue("bahia-serena").orElseThrow().getId();
        Property empty = new Property();
        empty.setSlug("still-empty");
        empty.setName("Still empty");
        properties.save(empty);
        call("GET", null, "/public/properties", null).andExpect(jsonPath("$[?(@.slug == 'bahia-serena')]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.slug == 'still-empty')]").isEmpty());
        call("GET", token(Role.ADMIN), "/properties/" + id + "/dashboard", null).andExpect(status().isOk()).andExpect(jsonPath("$.inHouseRooms").value(greaterThan(5)));
    }
}
