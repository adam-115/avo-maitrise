package com.avo.services;

import java.io.IOException;
import java.util.Set;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import com.avo.dtos.IdentityCardExtractDTO;

@Service
public class IdentityCardOcrService {

    private static final Logger log = LoggerFactory.getLogger(IdentityCardOcrService.class);
    private static final long MAX_FILE_SIZE_BYTES = 15L * 1024L * 1024L;
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp", "image/bmp", "image/tiff", "application/pdf"
    );

    private final RestTemplate restTemplate;
    private final String ocrBaseUrl;

    public IdentityCardOcrService(
            @Value("${ocr.mrz.url:http://localhost:8091}") String ocrBaseUrl,
            @Value("${ocr.mrz.timeout-ms:15000}") int timeoutMs) {
        this.ocrBaseUrl = ocrBaseUrl.endsWith("/") ? ocrBaseUrl.substring(0, ocrBaseUrl.length() - 1) : ocrBaseUrl;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Math.min(timeoutMs, 5000));
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
    }

    public IdentityCardExtractDTO extractFromFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return error("Aucun fichier fourni.");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            return error("Le fichier dépasse la taille maximale autorisée (15 Mo).");
        }

        String contentType = file.getContentType();
        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.jpg";
        if (contentType != null && !contentType.isBlank()
                && !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase())
                && !contentType.toLowerCase().startsWith("image/")) {
            return error("Format non supporté. Utilisez une image (JPG, PNG, WebP) ou un PDF.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            log.warn("Impossible de lire le fichier CIN envoyé", e);
            return error("Impossible de lire le fichier envoyé.");
        }

        ByteArrayResource resource = new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return originalFilename;
            }
        };

        HttpHeaders fileHeaders = new HttpHeaders();
        MediaType mediaType = (contentType != null && !contentType.isBlank())
                ? MediaType.parseMediaType(contentType)
                : MediaType.APPLICATION_OCTET_STREAM;
        fileHeaders.setContentType(mediaType);

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", new HttpEntity<>(resource, fileHeaders));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);

        try {
            ResponseEntity<IdentityCardExtractDTO> response = restTemplate.postForEntity(
                    ocrBaseUrl + "/extract-mrz",
                    new HttpEntity<>(body, headers),
                    IdentityCardExtractDTO.class
            );
            IdentityCardExtractDTO dto = response.getBody();
            if (dto == null) {
                return error("Réponse vide du service d'extraction OCR.");
            }
            return dto;
        } catch (ResourceAccessException e) {
            log.warn("Service OCR-MRZ injoignable sur {}", ocrBaseUrl, e);
            return error("Service OCR-MRZ indisponible. Vérifiez que le conteneur ocr-mrz est démarré.");
        } catch (RestClientResponseException e) {
            log.warn("Erreur du service OCR-MRZ ({}): {}", e.getStatusCode(), e.getResponseBodyAsString());
            return error("Impossible d'analyser cette pièce d'identité (" + e.getStatusCode().value() + ").");
        } catch (Exception e) {
            log.error("Erreur inattendue lors de l'extraction CIN", e);
            return error("Erreur technique lors de l'extraction de la pièce d'identité.");
        }
    }

    private IdentityCardExtractDTO error(String message) {
        IdentityCardExtractDTO dto = new IdentityCardExtractDTO();
        dto.setSuccess(false);
        dto.setChecksumValid(false);
        dto.setMessage(message);
        return dto;
    }
}
