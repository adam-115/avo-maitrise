package com.avo.screening.photo;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;

import org.springframework.core.io.InputStreamResource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.avo.mappers.ScreeningMatchMapper;

/**
 * Photos de la fenêtre de revue d'une correspondance. Le navigateur de l'analyste ne parle qu'à avo-maitrise :
 * recherche, vignettes et photo retenue passent par le serveur.
 * <pre>
 * POST   /api/screening/photos/search          {name, functions} → candidats (rien n'est enregistré)
 * GET    /api/screening/photos/thumbnail?url=  vignette d'un candidat proposé récemment
 * GET    /api/screening/matches/{id}/photo     photo retenue pour cette revue
 * POST   /api/screening/matches/{id}/photo     {imageUrl, pageUrl} : retenir un candidat
 * DELETE /api/screening/matches/{id}/photo     retirer la photo de cette revue
 * </pre>
 */
@RestController
public class ScreeningPhotoController {

    private final PhotoSearchService search;
    private final ImageDownloader downloader;
    private final ScreeningPhotoService photos;
    private final ScreeningMatchMapper mapper;

    public ScreeningPhotoController(PhotoSearchService search, ImageDownloader downloader, ScreeningPhotoService photos,
                                    ScreeningMatchMapper mapper) {
        this.search = search;
        this.downloader = downloader;
        this.photos = photos;
        this.mapper = mapper;
    }

    public record SearchRequest(String name, List<String> functions) {
    }

    public record RetainRequest(String imageUrl, String pageUrl) {
    }

    @PostMapping("/api/screening/photos/search")
    public ResponseEntity<?> search(@RequestBody SearchRequest request) {
        try {
            return ResponseEntity.ok(search.search(request == null ? null : request.name(),
                    request == null ? List.of() : request.functions()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(503).body(Map.of("message", e.getMessage()));
        }
    }

    /** Vignette relayée par le serveur ; seules les images d'une recherche récente passent (pas de relais ouvert). */
    @GetMapping("/api/screening/photos/thumbnail")
    public ResponseEntity<byte[]> thumbnail(@RequestParam String url) throws InterruptedException {
        if (!search.recentlyShown(url)) {
            return ResponseEntity.notFound().build();
        }
        try {
            ImageDownloader.Image image = downloader.download(url);
            return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType()))
                    .cacheControl(CacheControl.maxAge(Duration.ofMinutes(30)).cachePrivate())
                    .body(image.bytes());
        } catch (IOException e) {
            return ResponseEntity.status(502).build();
        }
    }

    @GetMapping("/api/screening/matches/{id}/photo")
    public ResponseEntity<InputStreamResource> photo(@PathVariable Long id) {
        ScreeningPhotoService.PhotoFile file = photos.photo(id);
        if (file == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .body(new InputStreamResource(file.stream()));
    }

    @PostMapping("/api/screening/matches/{id}/photo")
    public ResponseEntity<?> retain(@PathVariable Long id, @RequestBody RetainRequest request) throws InterruptedException {
        try {
            return ResponseEntity.ok(mapper.toDto(photos.retain(id, request == null ? null : request.imageUrl(),
                    request == null ? null : request.pageUrl())));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.status(502).body(Map.of("message", "Image non récupérée : " + e.getMessage()));
        }
    }

    @DeleteMapping("/api/screening/matches/{id}/photo")
    public ResponseEntity<?> remove(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(mapper.toDto(photos.remove(id)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
