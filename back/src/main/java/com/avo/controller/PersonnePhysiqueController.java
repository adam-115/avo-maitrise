package com.avo.controller;

import com.avo.audit.AuditAccess;
import com.avo.audit.AuditAction;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.querydsl.binding.QuerydslPredicate;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.avo.dtos.ClientPersonnePhysiqueDTO;
import com.avo.dtos.IdentityCardExtractDTO;
import com.avo.entities.ClientPersonnePhysique;
import com.avo.services.IdentityCardOcrService;
import com.avo.services.PersonnePhysiqueService;
import com.querydsl.core.types.Predicate;

@RestController
@RequestMapping("/api/clients/physique")
public class PersonnePhysiqueController {

    private final PersonnePhysiqueService service;
    private final IdentityCardOcrService identityCardOcrService;

    public PersonnePhysiqueController(PersonnePhysiqueService service, IdentityCardOcrService identityCardOcrService) {
        this.service = service;
        this.identityCardOcrService = identityCardOcrService;
    }

    @PostMapping(value = "/extract-cin", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<IdentityCardExtractDTO> extractCin(@RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(identityCardOcrService.extractFromFile(file));
    }

    @GetMapping
    public ResponseEntity<Page<ClientPersonnePhysiqueDTO>> findAll(Pageable pageable) {
        return ResponseEntity.ok(service.findAll(pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<ClientPersonnePhysiqueDTO>> search(@QuerydslPredicate(root = ClientPersonnePhysique.class) Predicate predicate, Pageable pageable) {
        return ResponseEntity.ok(service.search(predicate, pageable));
    }

    @AuditAccess(action = AuditAction.CONSULTATION, resource = "CLIENT")
    @GetMapping("/{id}")
    public ResponseEntity<ClientPersonnePhysiqueDTO> findById(@PathVariable Long id) {
        return ResponseEntity.ok(service.findById(id));
    }

    @PostMapping
    public ResponseEntity<ClientPersonnePhysiqueDTO> create(@Valid @RequestBody ClientPersonnePhysiqueDTO dto) {
        return ResponseEntity.ok(service.create(dto));
    }

    @PutMapping(value = {"", "/{id}"})
    public ResponseEntity<ClientPersonnePhysiqueDTO> update(@PathVariable(required = false) Long id, @Valid @RequestBody ClientPersonnePhysiqueDTO dto) {
        if (id != null && dto.getId() == null) {
            dto.setId(id);
        }
        return ResponseEntity.ok(service.update(dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
