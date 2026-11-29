package com.avo.screening.photo;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Locale;
import java.util.Set;

import org.springframework.stereotype.Component;

/**
 * Téléchargement d'une image trouvée sur internet, par le serveur (jamais par le navigateur de l'analyste).
 * Garde-fous : http(s) seulement, aucune adresse interne (boucle locale, réseau privé), redirections contrôlées une à
 * une, type image (JPEG, PNG, WebP, GIF), 5 Mo au plus, délai de 15 s.
 */
@Component
public class ImageDownloader {

    static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final int MAX_REDIRECTS = 3;
    private static final Set<String> TYPES = Set.of("image/jpeg", "image/png", "image/webp", "image/gif");

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    public record Image(byte[] bytes, String contentType) {
        public String extension() {
            return switch (contentType) {
                case "image/png" -> "png";
                case "image/webp" -> "webp";
                case "image/gif" -> "gif";
                default -> "jpg";
            };
        }
    }

    public Image download(String url) throws IOException, InterruptedException {
        URI uri = URI.create(url);
        for (int hop = 0; hop <= MAX_REDIRECTS; hop++) {
            checkPublic(uri);
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "Mozilla/5.0 (compatible; avo-maitrise photo check)")
                    .header("Accept", "image/*")
                    .GET().build();
            HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            int status = response.statusCode();
            if (status >= 300 && status < 400) {
                response.body().close();
                String location = response.headers().firstValue("Location")
                        .orElseThrow(() -> new IOException("Redirection sans adresse"));
                uri = uri.resolve(location);
                continue;
            }
            if (status != 200) {
                response.body().close();
                throw new IOException("Le site de l'image a répondu HTTP " + status);
            }
            String type = response.headers().firstValue("Content-Type").orElse("")
                    .split(";")[0].trim().toLowerCase(Locale.ROOT);
            if (!TYPES.contains(type)) {
                response.body().close();
                throw new IOException("Ce n'est pas une image JPEG, PNG, WebP ou GIF (" + type + ")");
            }
            try (InputStream in = response.body()) {
                return new Image(readLimited(in), type);
            }
        }
        throw new IOException("Trop de redirections");
    }

    private static byte[] readLimited(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        long total = 0;
        int n;
        while ((n = in.read(buffer)) != -1) {
            total += n;
            if (total > MAX_BYTES) {
                throw new IOException("Image trop lourde (plus de 5 Mo)");
            }
            out.write(buffer, 0, n);
        }
        return out.toByteArray();
    }

    /** Refuse les adresses qui viseraient le réseau interne du serveur. */
    static void checkPublic(URI uri) throws IOException {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        if (!scheme.equals("http") && !scheme.equals("https")) {
            throw new IOException("Adresse refusée : http ou https seulement");
        }
        if (uri.getHost() == null) {
            throw new IOException("Adresse refusée : hôte absent");
        }
        try {
            for (InetAddress address : InetAddress.getAllByName(uri.getHost())) {
                if (address.isLoopbackAddress() || address.isSiteLocalAddress() || address.isLinkLocalAddress()
                        || address.isAnyLocalAddress() || address.isMulticastAddress()
                        || isUniqueLocalV6(address)) {
                    throw new IOException("Adresse refusée : réseau interne");
                }
            }
        } catch (UnknownHostException e) {
            throw new IOException("Hôte inconnu : " + uri.getHost());
        }
    }

    private static boolean isUniqueLocalV6(InetAddress address) {
        byte[] b = address.getAddress();
        return b.length == 16 && (b[0] & 0xfe) == 0xfc;
    }
}
