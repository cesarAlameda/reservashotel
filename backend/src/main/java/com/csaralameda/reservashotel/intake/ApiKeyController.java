package com.csaralameda.reservashotel.intake;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.booking.BookingSource;
import com.csaralameda.reservashotel.common.ApiException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

@RestController
@RequestMapping("/api/v1/properties/{propertyId}/api-keys")
@PreAuthorize(Access.MANAGEMENT)
@RequiredArgsConstructor
public class ApiKeyController {

    private static final SecureRandom RANDOM = new SecureRandom();

    public record KeyRequest(@NotBlank @Size(max = 80) String name, @NotNull BookingSource source) {
    }

    /** {@code secret} is only present in the answer that creates the key. */
    public record KeyView(Long id, String name, BookingSource source, String hint, Instant lastUsedAt, String secret) {
        static KeyView of(ApiKey k, String secret) {
            return new KeyView(k.getId(), k.getName(), k.getSource(), k.getHint(), k.getLastUsedAt(), secret);
        }
    }

    private final ApiKeyRepository keys;

    @GetMapping
    public List<KeyView> list(@PathVariable Long propertyId) {
        return keys.findByPropertyIdOrderByName(propertyId).stream().map(k -> KeyView.of(k, null)).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public KeyView create(@PathVariable Long propertyId, @Valid @RequestBody KeyRequest body) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String secret = "rh_" + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        ApiKey key = new ApiKey();
        key.setPropertyId(propertyId);
        key.setName(body.name().trim());
        key.setSource(body.source());
        key.setKeyHash(hash(secret));
        key.setHint(secret.substring(0, 8));
        return KeyView.of(keys.save(key), secret);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long propertyId, @PathVariable Long id) {
        keys.delete(keys.findByIdAndPropertyId(id, propertyId).orElseThrow(() -> ApiException.notFound("Key")));
    }

    /** The key is 256 random bits, so a plain digest is enough: there is nothing to guess. */
    static String hash(String secret) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(secret.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
