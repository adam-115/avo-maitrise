package com.avo.config;

import static org.springframework.security.config.Customizer.withDefaults;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import com.avo.entities.AppUser;
import com.avo.entities.ModuleRole;
import com.avo.services.UserService;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
@Profile("!dev & !test")
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtAuthenticationConverter jwtAuthenticationConverter) throws Exception {
        return http
                .cors(withDefaults())
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        // 1. Public API endpoints & OAuth2 provider callbacks (protected by signed one-time state)
                        .requestMatchers("/api/public/**", "/api/mail-integration/oauth/*/callback").permitAll()

                        // 2. Health & Info probes for reverse proxy / monitoring
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()

                        // 3. Administration & supervision (ADMIN uniquement)
                        .requestMatchers("/actuator/**").hasRole("ADMIN")
                        .requestMatchers("/api/audit/**", "/api/mail-integration/config", "/api/admin/**").hasRole("ADMIN")

                        // 4. Règles modulaires par domaine
                        .requestMatchers(HttpMethod.POST, "/api/clients/**").hasAnyRole("ADMIN", "CLIENTS")
                        .requestMatchers(HttpMethod.PUT, "/api/clients/**").hasAnyRole("ADMIN", "CLIENTS")
                        .requestMatchers(HttpMethod.PATCH, "/api/clients/**").hasAnyRole("ADMIN", "CLIENTS")
                        .requestMatchers("/api/invoices/**", "/api/dashboard/billing/**").hasAnyRole("ADMIN", "BILLING")
                        .requestMatchers(
                                "/api/dossier-expenses/reimbursements/**",
                                "/api/dossier-expenses/*/approve",
                                "/api/dossier-expenses/*/reject",
                                "/api/dossier-expenses/*/reimburse",
                                "/api/dossier-expenses/reimburse-bulk"
                        ).hasAnyRole("ADMIN", "EXPENSES_APPROVE", "BILLING")
                        .requestMatchers("/api/aml/**", "/api/diligence/**", "/api/diligences/**").hasAnyRole("ADMIN", "AML")
                        .requestMatchers("/api/ai/**").hasAnyRole("ADMIN", "AI_ASSISTANT")

                        // 5. All other business API endpoints require authentication
                        .requestMatchers("/api/**").authenticated()

                        // 6. Frontend SPA static routes & assets
                        .requestMatchers(
                                "/", "/index.html", "/favicon.ico",
                                "/*.js", "/*.css", "/*.map",
                                "/*.jpg", "/*.jpeg", "/*.png", "/*.gif", "/*.webp", "/*.svg", "/*.ico", "/*.mp4",
                                "/*.woff", "/*.woff2", "/*.ttf", "/*.json", "/*.webmanifest",
                                "/assets/**",
                                "/error",
                                "/home/**", "/test/**",
                                "/{path:[^\\.]*}"
                        ).permitAll()

                        // 7. Any other request requires authentication
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter)))
                .build();
    }

    @Bean
    @SuppressWarnings("unchecked")
    public JwtAuthenticationConverter jwtAuthenticationConverter(UserService userService) {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Set<String> normalizedRoles = new LinkedHashSet<>();
            String detectedAppRole = null;
            Set<String> knownRoles = ModuleRole.allManagedKeycloakRoleNames();

            // 1. Rôles Realm Keycloak (realm_access.roles) - normalisés en MAJUSCULES
            Map<String, Object> realmAccess = jwt.getClaim("realm_access");
            if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
                for (Object r : roles) {
                    if (r != null) {
                        String upper = r.toString().trim().toUpperCase();
                        if (!upper.isEmpty()) {
                            normalizedRoles.add(upper);
                            if (detectedAppRole == null && knownRoles.contains(upper)) {
                                detectedAppRole = upper;
                            }
                        }
                    }
                }
            }

            // 2. Rôles Client Keycloak (resource_access.<client>.roles) - normalisés en MAJUSCULES
            Map<String, Object> resourceAccess = jwt.getClaim("resource_access");
            if (resourceAccess != null) {
                for (Object clientEntry : resourceAccess.values()) {
                    if (clientEntry instanceof Map<?, ?> clientMap && clientMap.get("roles") instanceof Collection<?> clientRoles) {
                        for (Object r : clientRoles) {
                            if (r != null) {
                                String upper = r.toString().trim().toUpperCase();
                                if (!upper.isEmpty()) {
                                    normalizedRoles.add(upper);
                                    if (detectedAppRole == null && knownRoles.contains(upper)) {
                                        detectedAppRole = upper;
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 3. Liaison automatique & JIT provisioning sur app_users (injecte les rôles modulaires DB)
            try {
                userService.linkOrProvisionFromJwt(
                        jwt.getSubject(),
                        jwt.getClaimAsString("preferred_username"),
                        jwt.getClaimAsString("email"),
                        jwt.getClaimAsString("given_name"),
                        jwt.getClaimAsString("family_name"),
                        detectedAppRole
                ).ifPresent(user -> {
                    if (user.getRoles() != null && !user.getRoles().isEmpty()) {
                        user.getRoles().stream()
                                .filter(r -> r != null && !r.isBlank())
                                .map(r -> r.trim().toUpperCase())
                                .forEach(normalizedRoles::add);
                    } else if (user.getRole() != null && !user.getRole().isBlank()) {
                        ModuleRole.defaultRolesForProfile(user.getRole()).forEach(normalizedRoles::add);
                    }
                });
            } catch (Exception ignored) {
                // Ne jamais bloquer l'authentification si la lookup/JIT DB échoue
            }

            // 4. SUPER_ADMIN équivaut à ADMIN, et ADMIN donne automatiquement accès à tous les modules
            if (normalizedRoles.contains("SUPER_ADMIN") || normalizedRoles.contains("ADMIN")) {
                normalizedRoles.add("ADMIN");
                normalizedRoles.addAll(ModuleRole.allModuleRoleNames());
            }

            Set<GrantedAuthority> authorities = new LinkedHashSet<>();
            for (String role : normalizedRoles) {
                authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
            }
            return authorities;
        });
        return converter;
    }
}
