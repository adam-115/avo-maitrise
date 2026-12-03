package com.avo.entities;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Rôles modulaires de l'application (multi-rôles par utilisateur).
 * Le rôle ADMIN donne automatiquement accès à l'ensemble des modules.
 */
public enum ModuleRole {
    ADMIN,
    CLIENTS,
    DOSSIERS,
    BILLING,
    EXPENSES_APPROVE,
    AML,
    MESSAGERIE,
    AI_ASSISTANT,
    DELETE_DATA;

    private static final Set<String> LEGACY_ROLE_NAMES = Set.of(
            "SUPER_ADMIN", "ASSOCIE", "AVOCAT", "COLLABORATEUR",
            "SECRETARIAT", "COMPLIANCE_OFFICER", "STANDARD", "CONSULTANT"
    );

    public static Set<String> allModuleRoleNames() {
        return Arrays.stream(values())
                .map(Enum::name)
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public static Set<String> allManagedKeycloakRoleNames() {
        Set<String> all = allModuleRoleNames();
        all.addAll(LEGACY_ROLE_NAMES);
        return all;
    }

    public static boolean isModuleRole(String role) {
        if (role == null || role.isBlank()) return false;
        String normalized = role.trim().toUpperCase();
        for (ModuleRole r : values()) {
            if (r.name().equals(normalized)) return true;
        }
        return false;
    }

    /**
     * Retourne la liste par défaut de rôles modulaires pour un ancien profil métier
     * (utilisé lors du provisionnement JIT ou si aucun module n'a encore été coché).
     */
    public static List<String> defaultRolesForProfile(String profile) {
        String p = profile == null ? "" : profile.trim().toUpperCase();
        return switch (p) {
            case "ADMIN", "SUPER_ADMIN" -> List.of(ADMIN.name());
            case "ASSOCIE", "AVOCAT" -> List.of(
                    CLIENTS.name(), DOSSIERS.name(), BILLING.name(),
                    EXPENSES_APPROVE.name(), AML.name(), MESSAGERIE.name(),
                    AI_ASSISTANT.name(), DELETE_DATA.name()
            );
            case "COLLABORATEUR" -> List.of(
                    CLIENTS.name(), DOSSIERS.name(), MESSAGERIE.name(), AI_ASSISTANT.name()
            );
            case "SECRETARIAT" -> List.of(
                    CLIENTS.name(), DOSSIERS.name(), MESSAGERIE.name()
            );
            case "COMPLIANCE_OFFICER" -> List.of(
                    CLIENTS.name(), AML.name()
            );
            default -> List.of(CLIENTS.name(), DOSSIERS.name());
        };
    }
}
