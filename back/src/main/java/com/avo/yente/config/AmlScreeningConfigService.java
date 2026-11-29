package com.avo.yente.config;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.avo.audit.AuditAction;
import com.avo.audit.AuditContext;
import com.avo.audit.AuditOutcome;
import com.avo.audit.AuditService;
import com.avo.entities.AmlScreeningConfig;
import com.avo.repositories.AmlScreeningConfigRepository;
import com.avo.services.mail.MailCredentialCrypto;

/**
 * Configuration à chaud du filtrage sanctions et PEP (Administration), avec repli sur application.properties.
 * <ul>
 *   <li>Le secret du client Keycloak est chiffré en base (AES-256-GCM) et n'est jamais renvoyé à l'écran.</li>
 *   <li>Chaque enregistrement incrémente {@link Settings#version()} : le client du service abandonne alors son jeton
 *       et utilise les nouvelles valeurs dès l'appel suivant.</li>
 *   <li>Le seuil « suspect » sert aussi de score minimal demandé au service (plancher 0,5 côté service).</li>
 * </ul>
 */
@Service
public class AmlScreeningConfigService {

    public static final double MIN_THRESHOLD = 0.5;
    private static final Pattern CLIENT_ID = Pattern.compile("[A-Za-z0-9._-]{1,255}");
    private static final Pattern DATASET = Pattern.compile("[A-Za-z0-9_-]{1,100}");

    private final AmlScreeningConfigRepository repository;
    private final MailCredentialCrypto crypto;
    private final AuditService auditService;
    private final AtomicLong version = new AtomicLong(1);

    @Value("${swiftcheck.api.url:http://localhost:8087}")
    private String defaultServiceUrl;
    @Value("${swiftcheck.api.token-url:}")
    private String defaultTokenUrl;
    @Value("${swiftcheck.api.client-id:}")
    private String defaultClientId;
    @Value("${swiftcheck.api.client-secret:}")
    private String defaultClientSecret;
    @Value("${swiftcheck.api.dataset:default}")
    private String defaultDataset;
    @Value("${aml.suspect.threshold:0.5}")
    private double defaultSuspectThreshold;
    @Value("${swiftcheck.api.timeout-ms:30000}")
    private int defaultTimeoutMs;

    private volatile AmlScreeningConfig cached;

    public AmlScreeningConfigService(AmlScreeningConfigRepository repository, MailCredentialCrypto crypto,
                                     AuditService auditService) {
        this.repository = repository;
        this.crypto = crypto;
        this.auditService = auditService;
    }

    /** Valeurs en vigueur (base, sinon application.properties). */
    public record Settings(String serviceUrl, String tokenUrl, String clientId, String clientSecret, String dataset,
                           double suspectThreshold, int timeoutMs, long version) {
    }

    /** Ce que l'écran affiche : jamais le secret, seulement s'il est renseigné. */
    public record View(String serviceUrl, String tokenUrl, String clientId, boolean secretConfigured, String dataset,
                       double suspectThreshold, int timeoutMs, boolean savedInDatabase, LocalDateTime updatedAt,
                       String updatedBy) {
    }

    /** Saisie de l'écran ; {@code clientSecret} vide = garder le secret actuel. */
    public record Update(String serviceUrl, String tokenUrl, String clientId, String clientSecret, String dataset,
                         Double suspectThreshold, Integer timeoutMs) {
    }

    public Settings settings() {
        AmlScreeningConfig c = entity();
        return new Settings(
                trimSlash(pick(c.getServiceUrl(), defaultServiceUrl)),
                pick(c.getTokenUrl(), defaultTokenUrl),
                pick(c.getClientId(), defaultClientId),
                secretOf(c),
                pick(c.getDataset(), defaultDataset),
                c.getSuspectThreshold() != null ? c.getSuspectThreshold() : defaultSuspectThreshold,
                c.getTimeoutMs() != null ? c.getTimeoutMs() : defaultTimeoutMs,
                version.get());
    }

    public double suspectThreshold() {
        return settings().suspectThreshold();
    }

    public View view() {
        AmlScreeningConfig c = entity();
        Settings s = settings();
        return new View(s.serviceUrl(), s.tokenUrl(), s.clientId(), s.clientSecret() != null && !s.clientSecret().isBlank(),
                s.dataset(), s.suspectThreshold(), s.timeoutMs(), repository.existsById(1L), c.getUpdatedAt(),
                c.getUpdatedBy());
    }

    /**
     * Valeurs saisies à l'écran, avant enregistrement (bouton « Tester la connexion ») : le secret actuel est repris
     * si le champ est vide.
     */
    public Settings candidate(Update u) {
        validate(u);
        Settings current = settings();
        String secret = u.clientSecret() != null && !u.clientSecret().isBlank() ? u.clientSecret().trim() : current.clientSecret();
        return new Settings(trimSlash(u.serviceUrl().trim()), u.tokenUrl().trim(), u.clientId().trim(), secret,
                u.dataset().trim(), u.suspectThreshold(), u.timeoutMs() != null ? u.timeoutMs() : current.timeoutMs(), -1);
    }

    @Transactional
    public View save(Update u) {
        validate(u);
        AmlScreeningConfig c = repository.findById(1L).orElseGet(AmlScreeningConfig::new);
        c.setId(1L);
        boolean secretChanged = u.clientSecret() != null && !u.clientSecret().isBlank();
        c.setServiceUrl(trimSlash(u.serviceUrl().trim()));
        c.setTokenUrl(u.tokenUrl().trim());
        c.setClientId(u.clientId().trim());
        if (secretChanged) {
            c.setClientSecretEnc(crypto.encrypt(u.clientSecret().trim()));
        }
        c.setDataset(u.dataset().trim());
        c.setSuspectThreshold(u.suspectThreshold());
        c.setTimeoutMs(u.timeoutMs() != null ? u.timeoutMs() : defaultTimeoutMs);
        c.setUpdatedAt(LocalDateTime.now());
        c.setUpdatedBy(AuditContext.currentUser());
        cached = repository.save(c);
        version.incrementAndGet();
        auditService.record(AuditAction.MODIFICATION_CONFIGURATION, "CONFIG_FILTRAGE", 1L, AuditOutcome.SUCCES,
                "Filtrage sanctions et PEP : client " + c.getClientId() + ", dataset " + c.getDataset()
                        + ", seuil suspect " + c.getSuspectThreshold() + (secretChanged ? ", secret remplacé" : ""));
        return view();
    }

    static void validate(Update u) {
        if (u == null) {
            throw new IllegalArgumentException("Configuration absente");
        }
        requireUrl(u.serviceUrl(), "Adresse du service");
        requireUrl(u.tokenUrl(), "Adresse des jetons");
        if (u.clientId() == null || !CLIENT_ID.matcher(u.clientId().trim()).matches()) {
            throw new IllegalArgumentException("Identifiant du client obligatoire (lettres, chiffres, . _ et - seulement)");
        }
        if (u.dataset() == null || !DATASET.matcher(u.dataset().trim()).matches()) {
            throw new IllegalArgumentException("Dataset obligatoire (lettres, chiffres, _ et - seulement)");
        }
        if (u.suspectThreshold() == null || u.suspectThreshold().isNaN()
                || u.suspectThreshold() < MIN_THRESHOLD || u.suspectThreshold() > 1) {
            throw new IllegalArgumentException("Le seuil « suspect » doit être compris entre 0,5 et 1");
        }
        if (u.timeoutMs() != null && (u.timeoutMs() < 1000 || u.timeoutMs() > 120_000)) {
            throw new IllegalArgumentException("Le délai doit être compris entre 1 000 et 120 000 ms");
        }
    }

    private static void requireUrl(String value, String label) {
        try {
            URI uri = URI.create(value == null ? "" : value.trim());
            if (uri.getHost() == null || !("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException(label + " invalide : adresse http(s) complète attendue");
        }
    }

    private AmlScreeningConfig entity() {
        AmlScreeningConfig c = cached;
        if (c == null) {
            c = repository.findById(1L).orElseGet(AmlScreeningConfig::new);
            cached = c;
        }
        return c;
    }

    private String secretOf(AmlScreeningConfig c) {
        String enc = c.getClientSecretEnc();
        if (enc != null && !enc.isBlank()) {
            return crypto.decrypt(enc);
        }
        return defaultClientSecret == null ? "" : defaultClientSecret;
    }

    private static String pick(String value, String fallback) {
        return value != null && !value.isBlank() ? value : fallback;
    }

    private static String trimSlash(String url) {
        return url != null && url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
