package com.avo.controller;

import com.avo.audit.AuditAccess;
import com.avo.audit.AuditAction;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.querydsl.binding.QuerydslPredicate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import com.avo.dtos.InvoiceDTO;
import com.avo.entities.Invoice;
import com.avo.services.InvoiceService;
import com.avo.services.ReportingService;
import com.querydsl.core.types.Predicate;

@RestController
@RequestMapping("/api/invoice")
public class InvoiceController {

    private final InvoiceService service;
    private final ReportingService reportingService;

    public InvoiceController(InvoiceService service, ReportingService reportingService) {
        this.service = service;
        this.reportingService = reportingService;
    }

    @GetMapping
    public ResponseEntity<Page<InvoiceDTO>> findAll(Pageable pageable) {
        return ResponseEntity.ok(service.findAll(pageable));
    }

    @GetMapping("/search")
    public ResponseEntity<Page<InvoiceDTO>> search(
            @QuerydslPredicate(root = Invoice.class) Predicate predicate,
            Pageable pageable) {
        return ResponseEntity.ok(service.search(predicate, pageable));
    }

    @AuditAccess(action = AuditAction.CONSULTATION, resource = "FACTURE")
    @GetMapping("/{id}")
    public ResponseEntity<InvoiceDTO> getById(@PathVariable Long id) {
        InvoiceDTO result = service.findById(id);
        if (result != null) {
            return ResponseEntity.ok(result);
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<InvoiceDTO> create(@Valid @RequestBody InvoiceDTO dto) {
        return ResponseEntity.ok(service.create(dto));
    }

    @PostMapping("/{id}/credit-note")
    public ResponseEntity<InvoiceDTO> createCreditNote(
            @PathVariable Long id,
            @RequestBody(required = false) java.util.Map<String, String> payload) {
        String reason = payload != null ? payload.get("reason") : null;
        return ResponseEntity.ok(service.createCreditNote(id, reason));
    }

    @PutMapping(value = {"", "/{id}"})
    public ResponseEntity<InvoiceDTO> update(@PathVariable(required = false) Long id, @Valid @RequestBody InvoiceDTO dto) {
        if (id != null && dto.getId() == null) {
            dto.setId(id);
        }
        return ResponseEntity.ok(service.update(dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.ok().build();
    }

    @AuditAccess(action = AuditAction.EXPORT, resource = "FACTURE", details = "Facture (PDF)")
    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> generatePdf(@PathVariable Long id) {
        byte[] pdfBytes = reportingService.generateInvoicePdf(id);
        org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
        headers.setContentType(org.springframework.http.MediaType.APPLICATION_PDF);
        headers.setContentDispositionFormData("inline", "facture_" + id + ".pdf");
        return new ResponseEntity<>(pdfBytes, headers, org.springframework.http.HttpStatus.OK);
    }

    @AuditAccess(action = AuditAction.EXPORT, resource = "FACTURE", idParam = "ids", details = "Export groupé de factures (PDF)")
    @GetMapping("/bulk-pdf")
    public ResponseEntity<byte[]> generateBulkPdf(@RequestParam java.util.List<Long> ids) {
        byte[] pdfBytes = reportingService.generateBulkInvoicePdf(ids);
        org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
        headers.setContentType(org.springframework.http.MediaType.APPLICATION_PDF);
        headers.setContentDispositionFormData("inline", "factures_selection.pdf");
        return new ResponseEntity<>(pdfBytes, headers, org.springframework.http.HttpStatus.OK);
    }
}
