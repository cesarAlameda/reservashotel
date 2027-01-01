package com.csaralameda.reservashotel;

import com.csaralameda.reservashotel.auth.Role;
import com.csaralameda.reservashotel.property.Property;
import com.csaralameda.reservashotel.room.Room;
import com.csaralameda.reservashotel.room.RoomType;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class SecurityTest extends IntegrationTest {

    @ParameterizedTest
    @CsvSource({
            // path, housekeeping, reception, manager
            "/dashboard, 403, 200, 200", "/bookings, 403, 200, 200", "/guests, 403, 200, 200", "/invoices, 403, 200, 200", "/extras, 403, 200, 200",
            "/rates, 403, 403, 200", "/reports?from=2030-01-01&to=2030-01-31, 403, 403, 200", "/housekeeping, 200, 200, 200", "/rooms, 200, 200, 200"})
    void permissionMatrix(String path, int housekeeping, int reception, int manager) throws Exception {
        Property p = hotel();
        String url = "/properties/" + p.getId() + path;
        call("GET", null, url, null).andExpect(status().isUnauthorized());
        call("GET", token(Role.HOUSEKEEPING, p), url, null).andExpect(status().is(housekeeping));
        call("GET", token(Role.RECEPTIONIST, p), url, null).andExpect(status().is(reception));
        call("GET", token(Role.MANAGER, p), url, null).andExpect(status().is(manager));
    }

    @Test
    void staffNeverReachAnotherHotel() throws Exception {
        Property mine = hotel();
        Property other = hotel();
        RoomType type = type(other, "Double", 100, 2);
        Room room = room(type, "1");
        String manager = token(Role.MANAGER, mine);
        call("GET", manager, "/properties/" + other.getId() + "/bookings", null).andExpect(status().isNotFound());
        call("GET", manager, "/properties", null).andExpect(jsonPath("$.length()").value(1));
        // Ids from another hotel under a permitted path.
        call("DELETE", manager, "/properties/" + mine.getId() + "/rooms/" + room.getId(), null).andExpect(status().isNotFound());
        call("PATCH", manager, "/properties/" + mine.getId() + "/rooms/" + room.getId() + "/housekeeping", "{\"status\": \"DIRTY\"}").andExpect(status().isNotFound());
        call("GET", token(Role.ADMIN), "/properties/" + other.getId() + "/bookings", null).andExpect(status().isOk());
    }

    @Test
    void onlyAdministratorsManageUsersAndPasswordsNeverLeave() throws Exception {
        Property p = hotel();
        call("GET", token(Role.MANAGER, p), "/users", null).andExpect(status().isForbidden());
        call("GET", token(Role.ADMIN), "/users", null).andExpect(status().isOk()).andExpect(content().string(not(containsString("$2a$"))));
    }

    @Test
    void refreshRotatesAndLogoutEndsTheSession() throws Exception {
        MvcResult login = call("POST", null, "/auth/login", "{\"email\": \"ADMIN@example.com\", \"password\": \"admin-password-1\"}").andExpect(status().isOk())
                .andExpect(cookie().httpOnly("rh_refresh", true)).andReturn();
        Cookie first = login.getResponse().getCookie("rh_refresh");
        Cookie second = refresh(first, 200);
        refresh(first, 401);
        mvc.perform(MockMvcRequestBuilders.post("/api/v1/auth/logout").cookie(second)).andExpect(status().isNoContent());
        refresh(second, 401);
    }

    private Cookie refresh(Cookie c, int expected) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post("/api/v1/auth/refresh").cookie(c)).andExpect(status().is(expected)).andReturn().getResponse().getCookie("rh_refresh");
    }

    @Test
    void deactivatedUserIsOutImmediately() throws Exception {
        Property p = hotel();
        String victim = token(Role.RECEPTIONIST, p);
        var me = read(call("GET", victim, "/auth/me", null).andExpect(status().isOk()));
        call("PUT", token(Role.ADMIN), "/users/" + me.get("id").asLong(), """
                {"email": "%s", "fullName": "X", "role": "RECEPTIONIST", "active": false, "propertyIds": []}""".formatted(me.get("email").asString())).andExpect(status().isOk());
        call("GET", victim, "/auth/me", null).andExpect(status().isUnauthorized());
    }

    @Test
    void loginIsRateLimited() throws Exception {
        String body = "{\"email\": \"brute@example.com\", \"password\": \"nope\"}";
        for (int i = 0; i < 8; i++) {
            call("POST", null, "/auth/login", body).andExpect(status().isUnauthorized());
        }
        call("POST", null, "/auth/login", body).andExpect(status().isTooManyRequests());
    }

    @Test
    void uploadsAreCheckedByContent() throws Exception {
        Property p = hotel();
        String manager = token(Role.MANAGER, p);
        var html = new MockMultipartFile("file", "x.png", MediaType.IMAGE_PNG_VALUE, "<script>alert(1)</script>".getBytes());
        mvc.perform(MockMvcRequestBuilders.multipart("/api/v1/properties/" + p.getId() + "/media").file(html).header("Authorization", "Bearer " + manager))
                .andExpect(status().isBadRequest());
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0, 0, 0, 0, 0, 0};
        String url = read(mvc.perform(MockMvcRequestBuilders.multipart("/api/v1/properties/" + p.getId() + "/media")
                .file(new MockMultipartFile("file", png)).header("Authorization", "Bearer " + manager)).andExpect(status().isCreated())).get("url").asString();
        byte[] served = mvc.perform(MockMvcRequestBuilders.get(url)).andExpect(status().isOk()).andExpect(content().contentType("image/png")).andReturn().getResponse().getContentAsByteArray();
        assertThat(served).isEqualTo(png);
    }
}
