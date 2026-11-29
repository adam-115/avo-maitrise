package com.avo.yente.client;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import com.avo.yente.config.AmlScreeningConfigService;
import com.avo.yente.config.AmlScreeningConfigService.Settings;
import com.avo.yente.models.YenteMatchQuery;
import com.avo.yente.models.YenteMatchRequest;
import com.avo.yente.models.YenteMatchResponse;
import com.avo.yente.models.YenteMatchResult;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import lombok.extern.slf4j.Slf4j;

/**
 * Accès au service de filtrage sanctions et PEP (API client), et non plus directement au moteur de recherche.
 * <ul>
 *   <li>Paramètres lus à chaque appel dans {@link AmlScreeningConfigService} (Administration, sinon
 *       application.properties) : une modification à l'écran s'applique sans redémarrage.</li>
 *   <li>Authentification : jeton Keycloak {@code client_credentials} du realm du service (pas celui d'avo-maitrise),
 *       mis en cache et renouvelé 30 s avant son expiration, après un 401, ou quand la configuration change.</li>
 *   <li>{@link #match} et {@link #matchAsString} : une requête {@code POST /api/client/v1/verification} par requête du
 *       {@link YenteMatchRequest}. La réponse est remise au format {@code {"responses": {"<clé>": {...}}}}, attendu par
 *       {@code YenteAmlService}, {@code YenteClientVerificationJob} et le front.</li>
 *   <li>{@link #getEntity} : {@code GET /api/client/v1/entities/{id}} ; {@link #checkHealth} et
 *       {@link #testConnection} : {@code GET /api/client/v1/health}.</li>
 *   <li>Service indisponible (502, 503, 504, réseau) : deux nouvelles tentatives (1 s puis 2 s), puis une exception.
 *       Une panne n'est jamais rendue comme « aucun résultat ».</li>
 * </ul>
 */
@Slf4j
@Component
public class YenteApiClient {

    /** Clés de requête génériques, qui ne disent rien du dossier : elles ne sont pas envoyées comme référence. */
    private static final Pattern GENERIC_QUERY_KEY = Pattern.compile("(?i)q(uery)?[-_]?\\d*");
    private static final long[] RETRY_WAITS_MS = {0, 1000, 2000};
    private static final String ALL_DATASETS = "default";

    private final AmlScreeningConfigService config;
    private final ObjectMapper objectMapper = new ObjectMapper()
            .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);

    private String token;
    private Instant tokenExpiresAt = Instant.EPOCH;
    /** Version de la configuration pour laquelle {@link #token} a été obtenu. */
    private long tokenConfigVersion = -1;

    public YenteApiClient(AmlScreeningConfigService config) {
        this.config = config;
    }

    /** Le service de filtrage répond, reconnaît avo-maitrise et son moteur est prêt. */
    public boolean checkHealth() {
        try {
            ResponseEntity<String> response = call(config.settings(), HttpMethod.GET, "/api/client/v1/health", null);
            boolean healthy = response.getStatusCode().is2xxSuccessful();
            log.info("Screening service health check result: {}", healthy);
            return healthy;
        } catch (Exception e) {
            log.error("Screening service health check failed: {}", e.getMessage());
            return false;
        }
    }

    public YenteMatchResponse match(YenteMatchRequest request) {
        return objectMapper.convertValue(matchNode(request), YenteMatchResponse.class);
    }

    public String matchAsString(YenteMatchRequest request) {
        try {
            return objectMapper.writeValueAsString(matchNode(request));
        } catch (Exception e) {
            throw new IllegalStateException("Réponse de vérification impossible à écrire", e);
        }
    }

    /**
     * Fiche du service ; {@code null} si elle n'existe pas ou n'est pas dans les datasets accordés à avo-maitrise.
     */
    public YenteMatchResult getEntity(String yenteId) {
        try {
            ResponseEntity<String> response = call(config.settings(), HttpMethod.GET, "/api/client/v1/entities/" + yenteId, null);
            JsonNode entity = objectMapper.readTree(response.getBody()).path("entity");
            keepTextProperties(entity);
            return objectMapper.treeToValue(entity, YenteMatchResult.class);
        } catch (HttpStatusCodeException e) {
            if (e.getStatusCode().value() == 404) {
                log.info("Fiche {} introuvable dans le service de filtrage", yenteId);
                return null;
            }
            throw e;
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Fiche " + yenteId + " illisible : " + e.getMessage(), e);
        }
    }

    /** Une étape du test de connexion. */
    public record TestStep(String label, boolean ok, String message) {
    }

    /** Résultat du bouton « Tester la connexion » : chaque étape, et si tout est bon. */
    public record TestResult(boolean ok, List<TestStep> steps) {
    }

    /**
     * Teste les paramètres donnés, sans les enregistrer ni toucher au jeton en cache : jeton, reconnaissance de
     * l'application, moteur prêt, dataset accordé. Aucun appel de vérification n'est fait (rien dans l'historique
     * du service).
     */
    public TestResult testConnection(Settings settings) {
        List<TestStep> steps = new ArrayList<>();
        RestTemplate rest = restTemplate(settings);

        String candidateToken;
        try {
            candidateToken = requestToken(rest, settings).token();
            steps.add(new TestStep("Identification", true, "Jeton obtenu pour « " + settings.clientId() + " »"));
        } catch (Exception e) {
            steps.add(new TestStep("Identification", false, e.getMessage()));
            return new TestResult(false, steps);
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(candidateToken);
        headers.setAccept(List.of(MediaType.APPLICATION_JSON));
        JsonNode health;
        try {
            ResponseEntity<String> r = rest.exchange(settings.serviceUrl() + "/api/client/v1/health", HttpMethod.GET,
                    new HttpEntity<>(headers), String.class);
            health = readJson(r.getBody());
            steps.add(new TestStep("Application", true, "Application reconnue et active"
                    + (health.hasNonNull("application") ? " : " + health.path("application").asText() : "")));
            steps.add(new TestStep("Moteur de filtrage", true, "Prêt"));
        } catch (HttpStatusCodeException e) {
            int status = e.getStatusCode().value();
            JsonNode body = readJson(e.getResponseBodyAsString());
            String code = body.path("error").asText("");
            if (status == 503 && body.has("status")) {
                health = body;
                steps.add(new TestStep("Application", true, "Application reconnue et active"));
                steps.add(new TestStep("Moteur de filtrage", false, "Indisponible : le service répond mais son moteur n'est pas prêt"));
                return new TestResult(false, withDataset(steps, health, settings));
            }
            steps.add(new TestStep("Application", false, switch (status) {
                case 401 -> "Jeton refusé par le service : le client doit appartenir au realm du service de filtrage";
                case 403 -> switch (code) {
                    case "APPLICATION_UNKNOWN" -> "« " + settings.clientId() + " » n'est pas enregistré dans le service de filtrage";
                    case "APPLICATION_INACTIVE" -> "« " + settings.clientId() + " » est désactivé dans le service de filtrage";
                    default -> "Accès refusé par le service de filtrage (HTTP 403)";
                };
                case 404 -> "Adresse du service incorrecte : l'API client est introuvable (HTTP 404)";
                default -> "Réponse inattendue du service : HTTP " + status;
            }));
            return new TestResult(false, steps);
        } catch (ResourceAccessException e) {
            steps.add(new TestStep("Application", false, "Service injoignable à " + settings.serviceUrl() + " : " + e.getMessage()));
            return new TestResult(false, steps);
        }

        List<TestStep> all = withDataset(steps, health, settings);
        return new TestResult(all.stream().allMatch(TestStep::ok), all);
    }

    private static List<TestStep> withDataset(List<TestStep> steps, JsonNode health, Settings settings) {
        JsonNode datasets = health.path("datasets");
        if (!datasets.isArray()) {
            return steps;
        }
        List<String> granted = new ArrayList<>();
        datasets.forEach(d -> granted.add(d.asText()));
        boolean ok = granted.contains(settings.dataset()) || granted.contains(ALL_DATASETS);
        steps.add(new TestStep("Dataset", ok, ok
                ? "« " + settings.dataset() + " » est accordé"
                : "« " + settings.dataset() + " » n'est pas accordé (datasets accordés : " + String.join(", ", granted) + ")"));
        return steps;
    }

    private JsonNode readJson(String body) {
        try {
            return body == null || body.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(body);
        } catch (Exception e) {
            return objectMapper.createObjectNode();
        }
    }

    /**
     * Une fiche lue par {@code /entities/{id}} imbrique des fiches liées dans ses propriétés (sanctions, adresses,
     * proches…), alors que {@link YenteMatchResult#properties()} n'attend que des listes de textes : seules les
     * valeurs texte sont gardées, les objets imbriqués sont retirés.
     */
    private static void keepTextProperties(JsonNode entity) {
        JsonNode properties = entity.path("properties");
        if (!properties.isObject()) {
            return;
        }
        properties.fields().forEachRemaining(field -> {
            if (field.getValue().isArray()) {
                ArrayNode values = (ArrayNode) field.getValue();
                for (int i = values.size() - 1; i >= 0; i--) {
                    if (!values.get(i).isValueNode()) {
                        values.remove(i);
                    }
                }
            }
        });
    }

    /** Une vérification par requête, réponse au format {@code {"responses": {"<clé>": {...}}}}. */
    private ObjectNode matchNode(YenteMatchRequest request) {
        ObjectNode root = objectMapper.createObjectNode();
        ObjectNode responses = root.putObject("responses");
        if (request == null || request.queries() == null) {
            return root;
        }
        Settings settings = config.settings();
        for (Map.Entry<String, YenteMatchQuery> entry : request.queries().entrySet()) {
            responses.set(entry.getKey(), verify(settings, entry.getKey(), entry.getValue()));
        }
        return root;
    }

    private JsonNode verify(Settings settings, String key, YenteMatchQuery query) {
        ObjectNode body = objectMapper.createObjectNode();
        body.put("dataset", settings.dataset());
        body.put("schema", query.schema());
        body.set("properties", objectMapper.valueToTree(query.properties() == null ? Map.of() : query.properties()));
        body.put("threshold", settings.suspectThreshold());
        if (key != null && !GENERIC_QUERY_KEY.matcher(key).matches()) {
            body.put("externalReference", key.length() > 255 ? key.substring(0, 255) : key);
        }
        log.info("Sending verification request to screening service (schema {})", query.schema());
        log.debug("Verification payload: {}", body);
        try {
            ResponseEntity<String> response = call(settings, HttpMethod.POST, "/api/client/v1/verification", body.toString());
            JsonNode result = objectMapper.readTree(response.getBody());
            log.info("Screening verification {} : {} result(s)", result.path("requestId").asText(),
                    result.path("yente").path("results").size());
            return result.path("yente");
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Réponse de vérification illisible : " + e.getMessage(), e);
        }
    }

    /**
     * Appel authentifié de l'API client : nouveau jeton après un 401 (une fois), nouvelles tentatives si le service
     * est indisponible. Les autres erreurs HTTP sont levées telles quelles ({@link HttpStatusCodeException}).
     */
    private ResponseEntity<String> call(Settings settings, HttpMethod method, String path, String jsonBody)
            throws InterruptedException {
        RestTemplate rest = restTemplate(settings);
        boolean renewedToken = false;
        RuntimeException last = null;
        for (int attempt = 0; attempt < RETRY_WAITS_MS.length; attempt++) {
            Thread.sleep(RETRY_WAITS_MS[attempt]);
            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(token(rest, settings, false));
            headers.setAccept(List.of(MediaType.APPLICATION_JSON));
            if (jsonBody != null) {
                headers.setContentType(MediaType.APPLICATION_JSON);
            }
            try {
                return rest.exchange(settings.serviceUrl() + path, method, new HttpEntity<>(jsonBody, headers), String.class);
            } catch (HttpStatusCodeException e) {
                HttpStatusCode status = e.getStatusCode();
                if (status.value() == 401 && !renewedToken) {
                    token(rest, settings, true);
                    renewedToken = true;
                    attempt--;
                    continue;
                }
                if (status.value() == 502 || status.value() == 503 || status.value() == 504) {
                    log.warn("Service de filtrage indisponible (HTTP {}), tentative {}/{}", status.value(),
                            attempt + 1, RETRY_WAITS_MS.length);
                    last = e;
                    continue;
                }
                log.error("Le service de filtrage a refusé l'appel {} : HTTP {} {}", path, status.value(), e.getResponseBodyAsString());
                throw e;
            } catch (ResourceAccessException e) {
                log.warn("Service de filtrage injoignable, tentative {}/{} : {}", attempt + 1, RETRY_WAITS_MS.length, e.getMessage());
                last = e;
            }
        }
        throw new IllegalStateException("Vérification AML non faite : service de filtrage indisponible, à refaire plus tard", last);
    }

    private static RestTemplate restTemplate(Settings settings) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Math.min(settings.timeoutMs(), 10_000));
        factory.setReadTimeout(settings.timeoutMs());
        return new RestTemplate(factory);
    }

    /** Jeton en cache jusqu'à 30 s de son expiration, tant que la configuration ne change pas. */
    private synchronized String token(RestTemplate rest, Settings settings, boolean force) {
        if (!force && token != null && tokenConfigVersion == settings.version()
                && Instant.now().isBefore(tokenExpiresAt.minus(Duration.ofSeconds(30)))) {
            return token;
        }
        IssuedToken issued = requestToken(rest, settings);
        token = issued.token();
        tokenExpiresAt = issued.expiresAt();
        tokenConfigVersion = settings.version();
        return token;
    }

    private record IssuedToken(String token, Instant expiresAt) {
    }

    private IssuedToken requestToken(RestTemplate rest, Settings settings) {
        if (settings.tokenUrl() == null || settings.tokenUrl().isBlank()) {
            throw new IllegalStateException("Adresse des jetons non configurée");
        }
        if (settings.clientId() == null || settings.clientId().isBlank()
                || settings.clientSecret() == null || settings.clientSecret().isBlank()) {
            throw new IllegalStateException("Identifiant ou secret du client non configuré");
        }
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", settings.clientId());
        form.add("client_secret", settings.clientSecret());
        try {
            ResponseEntity<String> response = rest.postForEntity(settings.tokenUrl(), new HttpEntity<>(form, headers), String.class);
            JsonNode body = objectMapper.readTree(response.getBody());
            String accessToken = body.path("access_token").asText(null);
            if (accessToken == null) {
                throw new IllegalStateException("Réponse de Keycloak sans jeton");
            }
            return new IssuedToken(accessToken, Instant.now().plusSeconds(body.path("expires_in").asLong(60)));
        } catch (HttpStatusCodeException e) {
            int status = e.getStatusCode().value();
            throw new IllegalStateException(status == 401 || status == 400
                    ? "Identifiant ou secret du client refusé par Keycloak (HTTP " + status + ")"
                    : status == 404 ? "Adresse des jetons incorrecte : realm introuvable (HTTP 404)"
                    : "Keycloak a refusé la demande de jeton : HTTP " + status, e);
        } catch (ResourceAccessException e) {
            throw new IllegalStateException("Keycloak injoignable à " + settings.tokenUrl(), e);
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Réponse de Keycloak illisible : " + e.getMessage(), e);
        }
    }
}
