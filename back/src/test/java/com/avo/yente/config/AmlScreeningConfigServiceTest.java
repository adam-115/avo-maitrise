package com.avo.yente.config;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import com.avo.yente.config.AmlScreeningConfigService.Update;

/** Contrôle des valeurs saisies dans Administration > Filtrage sanctions et PEP. */
class AmlScreeningConfigServiceTest {

    private static Update valid() {
        return new Update("http://localhost:8087", "https://kc.example/realms/r/protocol/openid-connect/token",
                "avo-maitrise-igri", null, "default", 0.5, 30000);
    }

    private static Update with(String url, String clientId, String dataset, Double threshold, Integer timeout) {
        return new Update(url, "https://kc.example/realms/r/protocol/openid-connect/token", clientId, null, dataset,
                threshold, timeout);
    }

    @Test
    void saisieValide() {
        assertDoesNotThrow(() -> AmlScreeningConfigService.validate(valid()));
        assertDoesNotThrow(() -> AmlScreeningConfigService.validate(with("https://x.fr", "c", "default", 1.0, null)));
    }

    @Test
    void saisiesRefusees() {
        assertThrows(IllegalArgumentException.class, () -> AmlScreeningConfigService.validate(null));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("localhost:8087", "c", "default", 0.5, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("ftp://x.fr", "c", "default", 0.5, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("http://x.fr", "", "default", 0.5, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("http://x.fr", "c", "../updatez", 0.5, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("http://x.fr", "c", "default", 0.49, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("http://x.fr", "c", "default", 1.2, null)));
        assertThrows(IllegalArgumentException.class,
                () -> AmlScreeningConfigService.validate(with("http://x.fr", "c", "default", 0.6, 500)));
    }
}
