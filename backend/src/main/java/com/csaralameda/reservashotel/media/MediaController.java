package com.csaralameda.reservashotel.media;

import com.csaralameda.reservashotel.auth.Access;
import com.csaralameda.reservashotel.common.ApiException;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class MediaController {

    private final EntityManager em;

    @PostMapping("/api/v1/properties/{propertyId}/media")
    @PreAuthorize(Access.MANAGEMENT)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, String> upload(@PathVariable Long propertyId, @RequestParam MultipartFile file) throws IOException {
        byte[] data = file.getBytes();
        Media media = new Media();
        media.setId(UUID.randomUUID());
        media.setPropertyId(propertyId);
        media.setContentType(sniff(data));
        media.setData(data);
        em.persist(media);
        return Map.of("url", "/api/v1/public/media/" + media.getId());
    }

    @GetMapping("/api/v1/public/media/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> get(@PathVariable UUID id) {
        Media media = em.find(Media.class, id);
        if (media == null) {
            throw ApiException.notFound("Image");
        }
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(media.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .body(media.getData());
    }

    /** Trusts the bytes, never the type the browser declares. */
    private static String sniff(byte[] d) {
        if (d.length > 12) {
            if ((d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8) {
                return "image/jpeg";
            }
            if ((d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') {
                return "image/png";
            }
            if (d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F' && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') {
                return "image/webp";
            }
        }
        throw ApiException.badRequest("invalid_image", "Upload a JPEG, PNG or WebP image");
    }
}
