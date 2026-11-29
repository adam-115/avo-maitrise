package com.avo.controller;

import com.avo.audit.AuditAccess;
import com.avo.audit.AuditAction;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.querydsl.binding.QuerydslPredicate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import com.avo.dtos.ScreeningExecutionDTO;
import com.avo.entities.ClientEntity;
import com.avo.entities.ScreeningExecution;
import com.avo.job.YenteClientVerificationJob;
import com.avo.repositories.ClientRepository;
import com.avo.yente.models.AmlAnalysisResult;
import com.avo.yente.service.ScreeningExecutionService;
import com.avo.yente.service.YenteAmlService;
import com.querydsl.core.types.Predicate;

@RestController
@RequestMapping("/api/screening/matches/execution")
public class ScreeningExecutionController {

    private final ScreeningExecutionService service;
    private final YenteClientVerificationJob verificationJob;
    private final YenteAmlService yenteAmlService;
    private final ClientRepository clientRepository;
    private final com.avo.services.ScreeningMatchService screeningMatchService;

    public ScreeningExecutionController(ScreeningExecutionService service, com.avo.job.YenteClientVerificationJob verificationJob, YenteAmlService yenteAmlService, ClientRepository clientRepository,
            com.avo.services.ScreeningMatchService screeningMatchService) {
        this.service = service;
        this.verificationJob = verificationJob;
        this.yenteAmlService = yenteAmlService;
        this.clientRepository = clientRepository;
        this.screeningMatchService = screeningMatchService;
    }

    @AuditAccess(action = AuditAction.DECLENCHEMENT_FILTRAGE, resource = "CLIENT", idParam = "", details = "Filtrage de tous les clients")
    @PostMapping("/trigger-clients")
    public ResponseEntity<Void> triggerClients() {
        verificationJob.executeMatchClient();
        verificationJob.executeMatchUbos();
        return ResponseEntity.ok().build();
    }

    @AuditAccess(action = AuditAction.DECLENCHEMENT_FILTRAGE, resource = "UBO", idParam = "", details = "Filtrage de tous les bénéficiaires effectifs")
    @PostMapping("/trigger-ubos")
    public ResponseEntity<Void> triggerUbos() {
        verificationJob.executeMatchUbos();
        return ResponseEntity.ok().build();
    }

    /**
     * Vérifie un client et dit ce qui a été trouvé, pour la fenêtre « Correspondance détectée » :
     * <ul>
     *   <li>200 {@code {"status": "ALERTS", "pendingMatches": [...]}} : des correspondances attendent une décision ;</li>
     *   <li>200 {@code {"status": "CLEAR", "pendingMatches": []}} : rien à examiner ;</li>
     *   <li>503 {@code {"status": "FAILED", "message": ...}} : la vérification n'a pas pu être faite.</li>
     * </ul>
     * La décision reste humaine : la fenêtre ouvre la revue existante (faux positif, PEP, diligence, sanction).
     */
    @AuditAccess(action = AuditAction.DECLENCHEMENT_FILTRAGE, resource = "CLIENT", idParam = "clientId")
    @PostMapping("/trigger-client/{clientId}")
    public ResponseEntity<java.util.Map<String, Object>> triggerClient(@PathVariable Long clientId) {
        ClientEntity client = clientRepository.findById(clientId)
                .orElseThrow(() -> new RuntimeException("Client not found"));
        if (client.isDeleted()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Impossible de lancer une vérification AML/KYC sur un client supprimé.");
        }
        List<Long> failed = verificationJob.processAMLForClient(List.of(client));
        if (failed.contains(clientId)) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE).body(java.util.Map.of(
                    "status", "FAILED",
                    "message", "La vérification n'a pas pu être faite : le service de filtrage est indisponible ou mal configuré. "
                            + "Réessayez plus tard ou vérifiez Administration > Filtrage sanctions et PEP."));
        }
        java.util.List<com.avo.dtos.ScreeningMatchDTO> pending = screeningMatchService.findPendingForClient(clientId);
        return ResponseEntity.ok(java.util.Map.of(
                "status", pending.isEmpty() ? "CLEAR" : "ALERTS",
                "pendingMatches", pending));
    }

    

    @GetMapping
    public ResponseEntity<Page<ScreeningExecutionDTO>> findAll(Pageable pageable) {
        return ResponseEntity.ok(service.findAll(pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<ScreeningExecutionDTO>> search(@QuerydslPredicate(root = ScreeningExecution.class) Predicate predicate, Pageable pageable) {
        return ResponseEntity.ok(service.search(predicate, pageable));
    }

    @AuditAccess(action = AuditAction.CONSULTATION, resource = "CLIENT", idParam = "clientId", details = "Historique des filtrages du client")
    @GetMapping("/by-client/{clientId}")
    public ResponseEntity<Page<ScreeningExecutionDTO>> findByClientId(@PathVariable Long clientId, Pageable pageable) {
        return ResponseEntity.ok(service.findByClientId(clientId, pageable));
    }

    /** Indique si le client a déjà été criblé au moins une fois avec succès (utilisé par le bandeau « non vérifié AML »). */
    @GetMapping("/screened/{clientId}")
    public ResponseEntity<java.util.Map<String, Boolean>> isScreened(@PathVariable Long clientId) {
        return ResponseEntity.ok(java.util.Map.of("screened", service.hasSuccessfulScreening(clientId)));
    }

    @AuditAccess(action = AuditAction.CONSULTATION, resource = "UBO", idParam = "uboId", details = "Historique des filtrages du bénéficiaire effectif")
    @GetMapping("/by-ubo/{uboId}")
    public ResponseEntity<Page<ScreeningExecutionDTO>> findByUboId(@PathVariable Long uboId, Pageable pageable) {
        return ResponseEntity.ok(service.findByUboId(uboId, pageable));
    }

    @AuditAccess(action = AuditAction.CONSULTATION, resource = "FILTRAGE_LCBFT")
    @GetMapping("/{id}")
    public ResponseEntity<ScreeningExecutionDTO> findById(@PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @PostMapping
    public ResponseEntity<ScreeningExecutionDTO> create(@Valid @RequestBody ScreeningExecutionDTO dto) {
        return ResponseEntity.ok(service.create(dto));
    }

    @PutMapping
    public ResponseEntity<ScreeningExecutionDTO> update(@Valid @RequestBody ScreeningExecutionDTO dto) {
        return ResponseEntity.ok(service.update(dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
