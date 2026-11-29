package com.avo.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.avo.yente.client.YenteApiClient;
import com.avo.yente.config.AmlScreeningConfigService;
import com.avo.yente.config.AmlScreeningConfigService.Update;

/**
 * Administration > Filtrage sanctions et PEP (réservé aux administrateurs, voir SecurityConfig).
 * <pre>
 * GET  /api/admin/aml-screening        configuration en vigueur (jamais le secret)
 * PUT  /api/admin/aml-screening        enregistrer ; secret vide = garder l'actuel
 * POST /api/admin/aml-screening/test   tester les valeurs saisies, sans les enregistrer
 * </pre>
 */
@RestController
@RequestMapping("/api/admin/aml-screening")
public class AmlScreeningConfigController {

    private final AmlScreeningConfigService config;
    private final YenteApiClient client;

    public AmlScreeningConfigController(AmlScreeningConfigService config, YenteApiClient client) {
        this.config = config;
        this.client = client;
    }

    @GetMapping
    public AmlScreeningConfigService.View get() {
        return config.view();
    }

    @PutMapping
    public ResponseEntity<?> save(@RequestBody Update update) {
        try {
            return ResponseEntity.ok(config.save(update));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/test")
    public ResponseEntity<?> test(@RequestBody Update update) {
        try {
            return ResponseEntity.ok(client.testConnection(config.candidate(update)));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
