package com.avo.screening.photo;

import java.net.URI;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import lombok.extern.slf4j.Slf4j;

/**
 * Recherche de photos sur internet, <b>à la demande d'un analyste</b>, pour la personne d'une correspondance.
 * <p>
 * Le SearXNG d'avo-maitrise (format JSON, catégorie « images ») renvoie des candidats. Chacun reçoit un <b>score de
 * contexte</b> calculé sur le texte qui accompagne l'image (titre, description, adresses) :
 * <ul>
 *   <li>tous les mots du nom présents : +50 (un candidat sans le nom est écarté) ;</li>
 *   <li>un mot significatif d'une fonction de la personne présent : +30 ;</li>
 *   <li>site officiel (gouv, europa.eu, public.lu, parlements…) : +20 ; Wikimedia : +10.</li>
 * </ul>
 * Ce score dit seulement que la page parle de quelqu'un qui porte ce nom : il ne prouve pas que le visage est le sien.
 * Rien n'est enregistré ici ; seules les images proposées récemment peuvent ensuite être relayées ou retenues.
 */
@Slf4j
@Service
public class PhotoSearchService {

    static final int MAX_CANDIDATES = 12;
    private static final long SHOWN_TTL_MS = 30 * 60 * 1000L;
    private static final Pattern OFFICIAL = Pattern.compile(
            "(\\.gouv\\.[a-z]{2,3}|\\.gov|\\.gov\\.[a-z]{2}|\\.public\\.lu|\\.gouvernement\\.lu|europa\\.eu"
                    + "|assemblee-nationale\\.fr|senat\\.fr|chd\\.lu|bundestag\\.de|parliament\\.uk|elysee\\.fr)$");
    /** Mots trop courants pour indiquer une fonction. */
    private static final java.util.Set<String> STOP_WORDS = java.util.Set.of("de", "du", "des", "la", "le", "les", "et",
            "en", "of", "the", "and", "for", "member", "membre", "ancien", "former", "president", "minister", "ministre");

    private final RestTemplate rest;
    private final ObjectMapper json = new ObjectMapper();
    private final String searxngUrl;
    /** Images proposées récemment (adresse → instant) : seules celles-là sont relayées ou retenues. */
    private final Map<String, Long> shown = new ConcurrentHashMap<>();

    public PhotoSearchService(@Value("${photo.search.searxng-url:http://localhost:8089/search}") String searxngUrl) {
        this.searxngUrl = searxngUrl;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5_000);
        factory.setReadTimeout(20_000);
        this.rest = new RestTemplate(factory);
    }

    /** Une image candidate, avec ce qui permet à l'analyste de juger. */
    public record Candidate(String imageUrl, String thumbnailUrl, String pageUrl, String title, String domain,
                            String engine, int score, List<String> reasons) {
    }

    public List<Candidate> search(String name, List<String> functions) {
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Nom obligatoire");
        }
        List<String> fns = functions == null ? List.of() : functions.stream()
                .filter(f -> f != null && !f.isBlank()).limit(3).toList();
        String query = name.trim() + (fns.isEmpty() ? "" : " " + shorten(fns.get(0)));
        String url = UriComponentsBuilder.fromHttpUrl(searxngUrl).queryParam("q", query).queryParam("format", "json")
                .queryParam("categories", "images").queryParam("safesearch", "1").build().toUriString();
        JsonNode results;
        try {
            results = json.readTree(rest.getForObject(url, String.class)).path("results");
        } catch (Exception e) {
            log.warn("Recherche de photos impossible ({}) : {}", searxngUrl, e.getMessage());
            throw new IllegalStateException("Le moteur de recherche de photos ne répond pas. Réessayez plus tard.");
        }
        Map<String, Candidate> byImage = new LinkedHashMap<>();
        for (JsonNode r : results) {
            Candidate c = score(name, fns, r);
            if (c != null) {
                byImage.merge(c.imageUrl(), c, (a, b) -> a.score() >= b.score() ? a : b);
            }
        }
        List<Candidate> best = byImage.values().stream()
                .sorted(Comparator.comparingInt(Candidate::score).reversed())
                .limit(MAX_CANDIDATES).toList();
        long now = System.currentTimeMillis();
        best.forEach(c -> {
            shown.put(c.thumbnailUrl(), now);
            shown.put(c.imageUrl(), now);
        });
        return best;
    }

    /** Vrai si l'adresse a été proposée par une recherche récente (relais et enregistrement réservés à celles-là). */
    public boolean recentlyShown(String url) {
        long now = System.currentTimeMillis();
        shown.values().removeIf(t -> now - t > SHOWN_TTL_MS);
        return url != null && shown.containsKey(url);
    }

    /** Score de contexte d'un résultat ; {@code null} si le nom n'apparaît pas autour de l'image. */
    static Candidate score(String name, List<String> functions, JsonNode r) {
        String imageUrl = r.path("img_src").asText("");
        String pageUrl = r.path("url").asText("");
        if (!imageUrl.startsWith("http")) {
            return null;
        }
        String context = fold(r.path("title").asText("") + " " + r.path("content").asText("") + " "
                + pageUrl.replaceAll("[-_/.%]", " ") + " " + imageUrl.replaceAll("[-_/.%]", " "));
        for (String word : words(name)) {
            if (!context.contains(word)) {
                return null;
            }
        }
        int score = 50;
        List<String> reasons = new ArrayList<>(List.of("nom présent"));
        for (String function : functions) {
            String hit = words(function).stream()
                    .filter(w -> w.length() > 3 && !STOP_WORDS.contains(w) && context.contains(w))
                    .findFirst().orElse(null);
            if (hit != null) {
                score += 30;
                reasons.add("fonction citée");
                break;
            }
        }
        String domain = domain(pageUrl.isBlank() ? imageUrl : pageUrl);
        if (OFFICIAL.matcher(domain).find()) {
            score += 20;
            reasons.add("site officiel");
        } else if (domain.endsWith("wikimedia.org") || domain.endsWith("wikipedia.org")) {
            score += 10;
            reasons.add("Wikimedia");
        }
        String thumbnail = r.path("thumbnail_src").asText("");
        if (!thumbnail.startsWith("http")) {
            thumbnail = imageUrl;
        }
        return new Candidate(imageUrl, thumbnail, pageUrl, r.path("title").asText(""), domain,
                r.path("engine").asText(""), Math.min(score, 100), reasons);
    }

    /** Minuscules sans accents ni marques de surlignage de SearXNG. */
    static String fold(String s) {
        return Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "").replaceAll("[\\ue000\\ue001]", "").toLowerCase(Locale.ROOT);
    }

    private static List<String> words(String s) {
        List<String> out = new ArrayList<>();
        for (String w : fold(s).replaceAll("[^a-z0-9 ]+", " ").trim().split("\\s+")) {
            if (w.length() > 1) {
                out.add(w);
            }
        }
        return out;
    }

    private static String shorten(String function) {
        String f = function.replaceAll("(?i)^(ancien|former)\\s*:?\\s*", "");
        return f.length() > 60 ? f.substring(0, 60) : f;
    }

    static String domain(String url) {
        try {
            String host = URI.create(url).getHost();
            return host == null ? "" : host.toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
        } catch (RuntimeException e) {
            return "";
        }
    }
}
