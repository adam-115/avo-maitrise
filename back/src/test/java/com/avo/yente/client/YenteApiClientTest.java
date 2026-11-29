package com.avo.yente.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.avo.yente.models.YenteMatchQuery;
import com.avo.yente.models.YenteMatchRequest;
import com.avo.yente.models.YenteMatchResponse;
import com.avo.yente.models.YenteMatchResult;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/** Client de l'API SwiftCheck contre un faux Keycloak et un faux SwiftCheck locaux. */
class YenteApiClientTest {

    private static final String VERIFICATION_OK = "{\"requestId\":\"rid-1\",\"calledAt\":\"2026-11-28T10:00:00\","
            + "\"dataset\":\"default\",\"yente\":{\"status\":200,\"results\":[{\"id\":\"Q1\",\"caption\":\"Jean Dupont\","
            + "\"schema\":\"Person\",\"score\":0.55,\"match\":true,\"datasets\":[\"fr_pep\"],\"properties\":"
            + "{\"topics\":[\"role.pep\"]},\"last_change\":\"2026-11-20T10:00:00\"}],\"total\":{\"value\":1}}}";

    private final ObjectMapper json = new ObjectMapper();
    private HttpServer server;
    private final AtomicInteger tokenCalls = new AtomicInteger();
    private final List<String> verificationBodies = new CopyOnWriteArrayList<>();
    private final List<String> authorizations = new CopyOnWriteArrayList<>();
    private volatile int verificationStatus = 200;
    private volatile int failuresBeforeSuccess = 0;
    private volatile int entityStatus = 200;
    private volatile int healthStatus = 200;
    private volatile String healthBody = "{\"status\":\"UP\",\"application\":\"avo-maitrise\",\"datasets\":[\"default\"]}";

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/token", ex -> {
            int n = tokenCalls.incrementAndGet();
            String form = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (!form.contains("grant_type=client_credentials") || !form.contains("client_secret=s3cret")) {
                send(ex, 401, "{\"error\":\"invalid_client\"}");
                return;
            }
            send(ex, 200, "{\"access_token\":\"token-" + n + "\",\"expires_in\":300,\"token_type\":\"Bearer\"}");
        });
        server.createContext("/api/client/v1/verification", ex -> {
            authorizations.add(ex.getRequestHeaders().getFirst("Authorization"));
            verificationBodies.add(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            if (failuresBeforeSuccess > 0) {
                failuresBeforeSuccess--;
                send(ex, verificationStatus, "{\"error\":\"X\"}");
                return;
            }
            send(ex, 200, VERIFICATION_OK);
        });
        server.createContext("/api/client/v1/entities/", ex -> send(ex, entityStatus, entityStatus == 200
                ? "{\"requestId\":\"rid-2\",\"entity\":{\"id\":\"Q1\",\"caption\":\"Jean Dupont\",\"last_change\":\"2026-11-20T10:00:00\","
                        + "\"properties\":{\"name\":[\"Jean Dupont\"],\"sanctions\":[{\"id\":\"S1\",\"schema\":\"Sanction\","
                        + "\"properties\":{\"authority\":[\"OFAC\"]}}]}}}"
                : "{\"error\":\"ENTITY_NOT_FOUND\"}"));
        server.createContext("/api/client/v1/health", ex -> send(ex, healthStatus, healthBody));
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private static void send(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    private com.avo.yente.config.AmlScreeningConfigService.Settings settings(String secret, String dataset) {
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        return new com.avo.yente.config.AmlScreeningConfigService.Settings(base, base + "/token", "avo-maitrise-test",
                secret, dataset, 0.5, 5000, 1);
    }

    private YenteApiClient client(String secret) {
        com.avo.yente.config.AmlScreeningConfigService config =
                org.mockito.Mockito.mock(com.avo.yente.config.AmlScreeningConfigService.class);
        org.mockito.Mockito.when(config.settings()).thenReturn(settings(secret, "default"));
        return new YenteApiClient(config);
    }

    @Test
    void testDeConnexionReussi() {
        YenteApiClient.TestResult result = client("s3cret").testConnection(settings("s3cret", "default"));

        assertTrue(result.ok(), result.toString());
        assertEquals(List.of("Identification", "Application", "Moteur de filtrage", "Dataset"),
                result.steps().stream().map(YenteApiClient.TestStep::label).toList());
        assertTrue(verificationBodies.isEmpty(), "aucune vérification pendant le test");
    }

    @Test
    void testDeConnexionSecretRefuse() {
        YenteApiClient.TestResult result = client("s3cret").testConnection(settings("mauvais", "default"));

        assertFalse(result.ok());
        assertEquals(1, result.steps().size());
        assertTrue(result.steps().get(0).message().contains("refusé"), result.steps().get(0).message());
    }

    @Test
    void testDeConnexionApplicationInconnue() {
        healthStatus = 403;
        healthBody = "{\"error\":\"APPLICATION_UNKNOWN\",\"message\":\"x\"}";

        YenteApiClient.TestResult result = client("s3cret").testConnection(settings("s3cret", "default"));

        assertFalse(result.ok());
        assertTrue(result.steps().get(1).message().contains("n'est pas enregistré"), result.steps().get(1).message());
    }

    @Test
    void testDeConnexionDatasetNonAccorde() {
        healthBody = "{\"status\":\"UP\",\"application\":\"avo\",\"datasets\":[\"eu_fsf\"]}";

        YenteApiClient.TestResult result = client("s3cret").testConnection(settings("s3cret", "fr_pep"));

        assertFalse(result.ok());
        YenteApiClient.TestStep dataset = result.steps().get(result.steps().size() - 1);
        assertEquals("Dataset", dataset.label());
        assertFalse(dataset.ok());
    }

    @Test
    void testDeConnexionMoteurArrete() {
        healthStatus = 503;
        healthBody = "{\"status\":\"DOWN\",\"application\":\"avo\",\"datasets\":[\"default\"]}";

        YenteApiClient.TestResult result = client("s3cret").testConnection(settings("s3cret", "default"));

        assertFalse(result.ok());
        assertFalse(result.steps().get(2).ok());
    }

    private static YenteMatchRequest request(String key) {
        return new YenteMatchRequest(Map.of(key, new YenteMatchQuery("Person", Map.of("name", List.of("Jean Dupont")))));
    }

    @Test
    void verificationRemiseAuFormatYente() throws Exception {
        YenteMatchResponse response = client("s3cret").match(request("query-1"));

        assertEquals(1, response.responses().get("query-1").results().size());
        YenteMatchResult result = response.responses().get("query-1").results().get(0);
        assertEquals("Q1", result.id());
        assertEquals(0.55, result.score(), 1e-9);

        JsonNode sent = json.readTree(verificationBodies.get(0));
        assertEquals("default", sent.path("dataset").asText());
        assertEquals("Person", sent.path("schema").asText());
        assertEquals(0.5, sent.path("threshold").asDouble(), 1e-9);
        assertTrue(sent.path("externalReference").isMissingNode(), "clé générique : pas de référence");
        assertEquals("Bearer token-1", authorizations.get(0));
    }

    @Test
    void reponseTexteGardeLaCleDuClientEtLEnvoieCommeReference() throws Exception {
        String text = client("s3cret").matchAsString(request("CLIENT-42"));

        JsonNode parsed = json.readTree(text);
        assertEquals("Jean Dupont", parsed.path("responses").path("CLIENT-42").path("results").get(0).path("caption").asText());
        assertEquals("CLIENT-42", json.readTree(verificationBodies.get(0)).path("externalReference").asText());
    }

    @Test
    void jetonReutiliseEntreLesAppels() {
        YenteApiClient client = client("s3cret");
        client.match(request("query-1"));
        client.match(request("query-1"));

        assertEquals(1, tokenCalls.get());
    }

    @Test
    void nouveauJetonApresUn401() {
        verificationStatus = 401;
        failuresBeforeSuccess = 1;

        client("s3cret").match(request("query-1"));

        assertEquals(2, tokenCalls.get());
        assertEquals("Bearer token-2", authorizations.get(1));
    }

    @Test
    void moteurIndisponibleReessaiePuisLeveUneException() {
        verificationStatus = 503;
        failuresBeforeSuccess = 10;

        IllegalStateException e = assertThrows(IllegalStateException.class, () -> client("s3cret").match(request("query-1")));

        assertTrue(e.getMessage().contains("non faite"), e.getMessage());
        assertEquals(3, verificationBodies.size());
    }

    @Test
    void moteurDeNouveauDisponibleApresUneTentative() {
        verificationStatus = 503;
        failuresBeforeSuccess = 1;

        YenteMatchResponse response = client("s3cret").match(request("query-1"));

        assertEquals(1, response.responses().get("query-1").results().size());
        assertEquals(2, verificationBodies.size());
    }

    @Test
    void ficheEtFicheIntrouvable() {
        YenteMatchResult entity = client("s3cret").getEntity("Q1");
        assertEquals("2026-11-20T10:00:00", entity.lastChange());
        assertEquals(List.of("Jean Dupont"), entity.properties().get("name"));
        assertTrue(entity.properties().get("sanctions").isEmpty(), "fiches imbriquées retirées");

        entityStatus = 404;
        assertNull(client("s3cret").getEntity("Q404"));
    }

    @Test
    void sante() {
        assertTrue(client("s3cret").checkHealth());
        healthStatus = 503;
        assertFalse(client("s3cret").checkHealth());
    }

    @Test
    void secretRefuseParKeycloak() {
        assertThrows(IllegalStateException.class, () -> client("mauvais").match(request("query-1")));
        assertTrue(verificationBodies.isEmpty());
    }
}
