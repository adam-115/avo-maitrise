import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { KeycloakService } from '../services/keycloak.service';
import { AlertService } from '../services/alert-service';

/**
 * Guard de route par rôle modulaire (ex: moduleRoleGuard('BILLING'), moduleRoleGuard('AML')).
 * Un utilisateur ayant le rôle ADMIN accède automatiquement à toutes les routes.
 */
export function moduleRoleGuard(...requiredRoles: string[]): CanActivateFn {
  return () => {
    const keycloak = inject(KeycloakService);
    const router = inject(Router);
    const alertService = inject(AlertService);

    if (keycloak.hasAnyRole(requiredRoles)) {
      return true;
    }

    alertService.displayMessage(
      'Accès restreint',
      'Vous ne disposez pas des droits nécessaires pour accéder à ce module. Contactez un administrateur du cabinet.',
      'warning'
    );
    return router.createUrlTree(['/home']);
  };
}
