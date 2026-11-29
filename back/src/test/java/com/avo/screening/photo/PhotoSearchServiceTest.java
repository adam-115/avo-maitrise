package com.avo.screening.photo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.net.URI;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Score de contexte des photos trouvées sur internet, et garde-fou réseau du téléchargement. */
class PhotoSearchServiceTest {

    private final ObjectMapper json = new ObjectMapper();

    private JsonNode result(String title, String page, String image) throws Exception {
        return json.readTree("{\"title\":" + json.writeValueAsString(title) + ",\"url\":" + json.writeValueAsString(page)
                + ",\"img_src\":" + json.writeValueAsString(image) + ",\"engine\":\"bing images\"}");
    }

    @Test
    void sansLeNomCompletLeCandidatEstEcarte() throws Exception {
        assertNull(PhotoSearchService.score("Jean Dupont", List.of(),
                result("Jean Martin au conseil", "https://exemple.fr/a", "https://exemple.fr/a.jpg")));
    }

    @Test
    void nomFonctionEtSiteOfficielAugmententLeScore() throws Exception {
        PhotoSearchService.Candidate c = PhotoSearchService.score("Élise Dupont", List.of("Députée de la Somme"),
                result("Elise DUPONT, députée", "https://www.assemblee-nationale.fr/dyn/deputes/x", "https://www.assemblee-nationale.fr/x.jpg"));

        assertEquals(100, c.score());
        assertEquals(List.of("nom présent", "fonction citée", "site officiel"), c.reasons());
        assertEquals("assemblee-nationale.fr", c.domain());
    }

    @Test
    void wikimediaEtMotsVidesDeLaFonction() throws Exception {
        PhotoSearchService.Candidate c = PhotoSearchService.score("Jean Dupont", List.of("Former minister of the"),
                result("Jean Dupont minister portrait", "https://commons.wikimedia.org/wiki/File:x", "https://upload.wikimedia.org/x.jpg"));

        assertEquals(60, c.score(), "« minister » et « former » ne comptent pas comme fonction");
        assertTrue(c.reasons().contains("Wikimedia"));
    }

    @Test
    void imageSansAdresseHttpEcartee() throws Exception {
        assertNull(PhotoSearchService.score("Jean Dupont", List.of(), result("Jean Dupont", "https://x.fr", "/relative.jpg")));
    }

    @Test
    void adressesInternesRefusees() {
        assertThrows(IOException.class, () -> ImageDownloader.checkPublic(URI.create("http://127.0.0.1/a.jpg")));
        assertThrows(IOException.class, () -> ImageDownloader.checkPublic(URI.create("http://localhost:9000/a.jpg")));
        assertThrows(IOException.class, () -> ImageDownloader.checkPublic(URI.create("http://192.168.1.10/a.jpg")));
        assertThrows(IOException.class, () -> ImageDownloader.checkPublic(URI.create("http://10.0.0.5/a.jpg")));
        assertThrows(IOException.class, () -> ImageDownloader.checkPublic(URI.create("file:///etc/passwd")));
    }
}
