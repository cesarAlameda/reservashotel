package com.csaralameda.reservashotel.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Tells the desktop client that there is a ReservaHotel server at this address. */
@RestController
public class ServerInfoController {

    public record ServerInfo(String app) {
    }

    @GetMapping("/api/v1/public/server")
    public ServerInfo info() {
        return new ServerInfo("reservahotel");
    }
}
