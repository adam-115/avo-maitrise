package com.avo.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

@Data
@AllArgsConstructor
@Builder
public class CabinetBillingRecipientDTO {
    public CabinetBillingRecipientDTO() {}

    private Long id;

    @NotBlank(message = "Le libellé est obligatoire")
    @Size(max = 150)
    private String label;

    @Size(max = 100)
    private String region;

    @Size(max = 30)
    private String category;

    @NotBlank(message = "Le nom du destinataire est obligatoire")
    @Size(max = 500)
    private String recipientName;

    @Size(max = 1000)
    private String recipientAddress;

    private Boolean isDefault;
    private Boolean actif;
}
