package com.avo.screening.photo;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDateTime;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.avo.audit.AuditContext;
import com.avo.entities.ScreeningMatch;
import com.avo.repositories.ScreeningMatchRepository;
import com.avo.services.MinioService;

import lombok.extern.slf4j.Slf4j;

/**
 * Photo retenue par l'analyste pour la personne d'une correspondance, une par correspondance (choix de l'utilisateur :
 * chaque revue a sa propre photo). Téléchargée par le serveur, archivée dans MinIO, avec son adresse d'origine, la page
 * source, l'analyste et la date. Les changements sont historisés par Envers (table screening_matches_aud).
 */
@Slf4j
@Service
public class ScreeningPhotoService {

    private final ScreeningMatchRepository repository;
    private final PhotoSearchService search;
    private final ImageDownloader downloader;
    private final MinioService minio;

    public ScreeningPhotoService(ScreeningMatchRepository repository, PhotoSearchService search,
                                 ImageDownloader downloader, MinioService minio) {
        this.repository = repository;
        this.search = search;
        this.downloader = downloader;
        this.minio = minio;
    }

    public record PhotoFile(InputStream stream, String contentType) {
    }

    /**
     * Retient une image proposée par une recherche récente : elle est téléchargée, archivée, puis rattachée à la
     * correspondance (remplace la photo précédente de cette revue).
     */
    @Transactional
    public ScreeningMatch retain(Long matchId, String imageUrl, String pageUrl) throws IOException, InterruptedException {
        ScreeningMatch match = repository.findById(matchId)
                .orElseThrow(() -> new IllegalArgumentException("Correspondance introuvable : " + matchId));
        if (imageUrl == null || !search.recentlyShown(imageUrl)) {
            throw new IllegalArgumentException("Cette image ne vient pas d'une recherche récente : relancez la recherche.");
        }
        ImageDownloader.Image image = downloader.download(imageUrl);
        String objectName = minio.uploadFile("screening-photo-" + matchId + "." + image.extension(),
                new ByteArrayInputStream(image.bytes()), image.bytes().length, image.contentType());
        String previous = match.getPhotoObjectName();
        match.setPhotoObjectName(objectName);
        match.setPhotoContentType(image.contentType());
        match.setPhotoImageUrl(truncate(imageUrl));
        match.setPhotoPageUrl(truncate(pageUrl));
        match.setPhotoSelectedBy(AuditContext.currentUser());
        match.setPhotoSelectedAt(LocalDateTime.now());
        ScreeningMatch saved = repository.save(match);
        deleteQuietly(previous);
        log.info("Photo retenue par {} pour la correspondance {} : {}", saved.getPhotoSelectedBy(), matchId, imageUrl);
        return saved;
    }

    /** Retire la photo de la revue (le fichier archivé est supprimé ; l'historique garde la trace du choix). */
    @Transactional
    public ScreeningMatch remove(Long matchId) {
        ScreeningMatch match = repository.findById(matchId)
                .orElseThrow(() -> new IllegalArgumentException("Correspondance introuvable : " + matchId));
        String previous = match.getPhotoObjectName();
        match.setPhotoObjectName(null);
        match.setPhotoContentType(null);
        match.setPhotoImageUrl(null);
        match.setPhotoPageUrl(null);
        match.setPhotoSelectedBy(null);
        match.setPhotoSelectedAt(null);
        ScreeningMatch saved = repository.save(match);
        deleteQuietly(previous);
        return saved;
    }

    /** Le fichier de la photo retenue ; {@code null} s'il n'y en a pas. */
    public PhotoFile photo(Long matchId) {
        ScreeningMatch match = repository.findById(matchId).orElse(null);
        if (match == null || match.getPhotoObjectName() == null) {
            return null;
        }
        return new PhotoFile(minio.getFileStream(match.getPhotoObjectName()), match.getPhotoContentType());
    }

    private void deleteQuietly(String objectName) {
        if (objectName == null) {
            return;
        }
        try {
            minio.deleteFile(objectName);
        } catch (RuntimeException e) {
            log.warn("Ancienne photo {} non supprimée de MinIO : {}", objectName, e.getMessage());
        }
    }

    private static String truncate(String s) {
        return s == null ? null : s.length() > 2048 ? s.substring(0, 2048) : s;
    }
}
