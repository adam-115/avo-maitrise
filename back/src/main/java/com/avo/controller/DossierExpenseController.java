package com.avo.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.core.io.InputStreamResource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.avo.dtos.DossierExpenseDTO;
import com.avo.services.DossierExpenseService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/dossier-expenses")
public class DossierExpenseController {

    private final DossierExpenseService expenseService;

    public DossierExpenseController(DossierExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @GetMapping("/dossier/{dossierId}")
    public ResponseEntity<List<DossierExpenseDTO>> getByDossier(@PathVariable Long dossierId) {
        return ResponseEntity.ok(expenseService.findByDossier(dossierId));
    }

    @GetMapping("/dossier/{dossierId}/unbilled")
    public ResponseEntity<List<DossierExpenseDTO>> getUnbilledByDossier(@PathVariable Long dossierId) {
        return ResponseEntity.ok(expenseService.findUnbilledBillableByDossier(dossierId));
    }

    @GetMapping("/invoice/{invoiceId}")
    public ResponseEntity<List<DossierExpenseDTO>> getByInvoice(@PathVariable Long invoiceId) {
        return ResponseEntity.ok(expenseService.findByInvoice(invoiceId));
    }

    @GetMapping("/reimbursements")
    public ResponseEntity<List<DossierExpenseDTO>> getForReimbursement(
            @RequestParam(required = false, defaultValue = "LAWYER") String paidByType,
            @RequestParam(required = false) String paidByUserId,
            @RequestParam(required = false) String reimbursementStatus,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return ResponseEntity.ok(expenseService.findForReimbursement(paidByType, paidByUserId, reimbursementStatus, startDate, endDate));
    }

    @PostMapping
    public ResponseEntity<DossierExpenseDTO> create(@Valid @RequestBody DossierExpenseDTO dto) {
        return ResponseEntity.ok(expenseService.create(dto));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DossierExpenseDTO> update(@PathVariable Long id, @Valid @RequestBody DossierExpenseDTO dto) {
        return ResponseEntity.ok(expenseService.update(id, dto));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        expenseService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(value = "/{id}/receipt", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DossierExpenseDTO> uploadReceipt(@PathVariable Long id,
                                                           @RequestParam("file") MultipartFile file) {
        return ResponseEntity.ok(expenseService.uploadReceipt(id, file));
    }

    @DeleteMapping("/{id}/receipt")
    public ResponseEntity<DossierExpenseDTO> deleteReceipt(@PathVariable Long id) {
        return ResponseEntity.ok(expenseService.deleteReceipt(id));
    }

    @GetMapping("/{id}/receipt")
    public ResponseEntity<InputStreamResource> downloadReceipt(@PathVariable Long id,
                                                               @RequestParam(required = false, defaultValue = "false") boolean inline) {
        DossierExpenseService.ReceiptDownload dl = expenseService.downloadReceipt(id);
        String disposition = (inline ? "inline" : "attachment") + "; filename=\"" + dl.fileName().replace("\"", "_") + "\"";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.parseMediaType(dl.contentType()))
                .body(new InputStreamResource(dl.stream()));
    }

    @PatchMapping("/{id}/reimbursement")
    public ResponseEntity<DossierExpenseDTO> updateReimbursement(@PathVariable Long id,
                                                                 @RequestBody Map<String, String> body) {
        String status = body != null ? body.getOrDefault("reimbursementStatus", "REIMBURSED") : "REIMBURSED";
        String comment = body != null ? body.get("comment") : null;
        return ResponseEntity.ok(expenseService.updateReimbursementStatus(id, status, comment, getCurrentReviewer()));
    }

    @PostMapping("/reimbursements/bulk")
    public ResponseEntity<List<DossierExpenseDTO>> bulkReimburse(@RequestBody Map<String, Object> body) {
        List<Long> ids = new java.util.ArrayList<>();
        if (body != null && body.get("ids") instanceof List<?> raw) {
            for (Object o : raw) {
                if (o instanceof Number n) ids.add(n.longValue());
            }
        }
        String comment = body != null && body.get("comment") != null ? String.valueOf(body.get("comment")) : null;
        return ResponseEntity.ok(expenseService.bulkMarkReimbursed(ids, comment, getCurrentReviewer()));
    }

    private String getCurrentReviewer() {
        try {
            var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && !"anonymousUser".equals(auth.getName())) {
                return auth.getName();
            }
        } catch (Exception ignored) {}
        return "Administrateur";
    }
}
