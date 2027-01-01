package com.csaralameda.reservashotel.channel;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/** Downloads calendars from addresses typed by staff, without letting them reach the internal network. */
@Component
public class CalendarFetcher {

    private static final int MAX_BYTES = 1_000_000;
    private static final int MAX_REDIRECTS = 3;

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(8)).build();

    public String fetch(String address) throws IOException, InterruptedException {
        URI uri = URI.create(address);
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            requirePublic(uri);
            HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15)).header("User-Agent", "ReservaHotel-iCal").build();
            HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream in = response.body()) {
                if (response.statusCode() / 100 == 3) {
                    uri = uri.resolve(response.headers().firstValue("Location").orElseThrow(() -> new IOException("Invalid redirect")));
                    continue;
                }
                if (response.statusCode() != 200) {
                    throw new IOException("The calendar answered with HTTP " + response.statusCode());
                }
                byte[] data = in.readNBytes(MAX_BYTES + 1);
                if (data.length > MAX_BYTES) {
                    throw new IOException("The calendar is too large");
                }
                return new String(data, StandardCharsets.UTF_8);
            }
        }
        throw new IOException("Too many redirects");
    }

    static void requirePublic(URI uri) throws IOException {
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null) {
            throw new IOException("Only https addresses are allowed");
        }
        for (InetAddress a : InetAddress.getAllByName(uri.getHost())) {
            byte first = a.getAddress()[0];
            boolean uniqueLocalV6 = a.getAddress().length == 16 && (first & 0xFE) == 0xFC;
            boolean carrierNat = a.getAddress().length == 4 && first == 100 && (a.getAddress()[1] & 0xC0) == 64;
            if (a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || a.isAnyLocalAddress() || a.isMulticastAddress()
                    || uniqueLocalV6 || carrierNat) {
                throw new IOException("The address points to a private network");
            }
        }
    }
}
