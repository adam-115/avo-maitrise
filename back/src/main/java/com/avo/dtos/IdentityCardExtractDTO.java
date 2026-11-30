package com.avo.dtos;

import java.util.List;
import lombok.Data;

@Data
public class IdentityCardExtractDTO {
    private boolean success;
    private String format;
    private String nom;
    private String prenom;
    private String dateNaissance;
    private String sexe;
    private String nationalite;
    private String nationaliteCode;
    private String pays;
    private String paysCode;
    private String numeroDocument;
    private String dateExpiration;
    private boolean checksumValid;
    private Long processingTimeMs;
    private List<String> mrzLines;
    private String message;
}
