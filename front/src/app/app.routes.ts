import { Routes } from '@angular/router';
import { NavigationService } from './services/navigation-service';
import { moduleRoleGuard } from './guards/module-role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: NavigationService.HOME
  },
  {
    path: NavigationService.LOGIN,
    loadComponent: () => import('./login/login/login').then(m => m.Login)
  },
  {
    path: NavigationService.HOME,
    loadComponent: () => import('./home/home').then(m => m.Home),
    children: [
      {
        path: '',
        loadComponent: () => import('./Bord/bord/bord').then(m => m.Bord)
      },
      {
        path: NavigationService.DOSSIER,
        canActivate: [moduleRoleGuard('DOSSIERS')],
        loadComponent: () => import('./dossier/dossier/dossier.component').then(m => m.DossierComponent)
      },
      {
        path: NavigationService.DOSSIER_FORM,
        canActivate: [moduleRoleGuard('DOSSIERS')],
        loadComponent: () => import('./dossier/dossier-form/dossier-form').then(m => m.DossierForm)
      },
      {
        path: NavigationService.DOSSIER_EDIT,
        canActivate: [moduleRoleGuard('DOSSIERS')],
        loadComponent: () => import('./dossier/dossier-form/dossier-form').then(m => m.DossierForm)
      },
      {
        path: NavigationService.DOSSIER_DETAIL,
        canActivate: [moduleRoleGuard('DOSSIERS')],
        loadComponent: () => import('./dossier/dossier-details/dossier-details').then(m => m.DossierDetails),
        children: [
          { path: '', redirectTo: 'vue-ensemble', pathMatch: 'full' },
          { path: 'vue-ensemble', loadComponent: () => import('./dossier/dossier-vue-ensemble/dossier-vue-ensemble').then(m => m.DossierVueEnsemble) },
          { path: 'documents', loadComponent: () => import('./document/document/document.component').then(m => m.DocumentComponent) },
          { path: 'evenements', loadComponent: () => import('./evenement/evenement/evenement.component').then(m => m.EvenementComponent) },
          { path: 'taches', loadComponent: () => import('./dossier/task-manager/task-manager.component').then(m => m.TaskManagerComponent) },
          { path: 'notes', loadComponent: () => import('./note/note/note.component').then(m => m.NoteComponent) },
          { path: 'contacts', loadComponent: () => import('./contact/contact/contact.component').then(m => m.ContactComponent) },
          { path: 'prestations', loadComponent: () => import('./dossier/invoice-dossier-service/invoice-dossier-service.component').then(m => m.InvoiceDossierServiceComponent) },
          { path: 'frais', loadComponent: () => import('./dossier/dossier-expenses/dossier-expenses.component').then(m => m.DossierExpensesComponent) },
          { path: 'journal', loadComponent: () => import('./dossier/matter-activity/matter-activity').then(m => m.MatterActivityComponent) },
          { path: 'audit', loadComponent: () => import('./shared/audit-timeline/audit-timeline.component').then(m => m.AuditTimelineComponent) },
          { path: 'emails', loadComponent: () => import('./dossier/dossier-emails/dossier-emails.component').then(m => m.DossierEmailsComponent) },
          { path: 'strategie', loadComponent: () => import('./dossier/dossier-strategie/dossier-strategie.component').then(m => m.DossierStrategieComponent) }
        ]
      },
      {
        path: NavigationService.CRM,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/crm/crm').then(m => m.Crm),
      },
      {
        path: NavigationService.NEW_CLIENT,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/client-form/client-form.component').then(m => m.ClientFormComponent),
      },
      {
        path: NavigationService.NEW_PERSONNE,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/personne-physique-form/personne-physique-form.component').then(m => m.PersonnePhysiqueFormComponent),
      },
      {
        path: NavigationService.NEW_SOCIETE,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/client-moral-form/client-moral-form.component').then(m => m.ClientMoralFormComponent),
      },
      {
        path: NavigationService.NEW_ASSOCIATION,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/association-form/association-form.component').then(m => m.AssociationFormComponent),
      },
      {
        path: NavigationService.NEW_INSTITUTION,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/institution-form/institution-form.component').then(m => m.InstitutionFormComponent),
      },
      {
        path: NavigationService.CLIENT_EDIT,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/client-form/client-form.component').then(m => m.ClientFormComponent),
      },

      {
        path: NavigationService.CLIENT_CONFORMITY,
        canActivate: [moduleRoleGuard('AML', 'CLIENTS')],
        loadComponent: () => import('./crm/client-conformity/client-conformity').then(m => m.ClientConformity)
      },
      {
        path: NavigationService.CLIENT_DETAILS,
        canActivate: [moduleRoleGuard('CLIENTS')],
        loadComponent: () => import('./crm/client-details/client-details.component').then(m => m.ClientDetailsComponent)
      },


      // gestion des documents models
      {
        path: NavigationService.MODEL,
        loadComponent: () => import('./model/model/model').then(m => m.Model)

      },

      // gestion de la facturation
      {
        path: NavigationService.CALENDRIER,
        loadComponent: () => import('./calendrier/calendrier/calendrier').then(m => m.Calendrier)
      },
      {
        path: NavigationService.MESSAGERIE,
        canActivate: [moduleRoleGuard('MESSAGERIE')],
        loadComponent: () => import('./messagerie/messagerie.component').then(m => m.MessagerieComponent)
      },
      {
        path: NavigationService.ADMINSTRATION,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/administration/administration').then(m => m.Administration)
      },
      {
        path: NavigationService.UTILISATEURS,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/utilisateurs/utilisateur/utilisateur').then(m => m.Utilisateur)
      },
      {
        path: NavigationService.PROFILE_CABINET,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/profile-cabinet/profile-cabinet/profile-cabinet').then(m => m.ProfileCabinet)
      },
      {
        path: NavigationService.ADMIN_PREFERENCE,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/preferences/preferences').then(m => m.Preferences)
      },
      {
        path: NavigationService.ADMIN_SECTEUR_ATIVITE,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/secteur-activite/secteur-activite').then(m => m.SecteurActiviteComponent)
      },

      // AML Compliance Paths can be found in NavigationService   
      {
        path: NavigationService.AML_COMPLIANCE,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/aml-compliance/aml-compliance.component').then(m => m.AmlComplianceComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_BUILDER,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-form-builder-component/diligence-form-builder-component').then(m => m.DiligenceFormBuilderComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_BUILDER_EDIT,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-form-builder-component/diligence-form-builder-component').then(m => m.DiligenceFormBuilderComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_VIEWER,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-form-viewer/diligence-form-viewer.component').then(m => m.DiligenceFormViewerComponent)
      },
      {
        path: NavigationService.CLIENT_DILIGENCE_RESULTS,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/client-diligence-results/client-diligence-results.component').then(m => m.ClientDiligenceResultsComponent)
      },

      {
        path: NavigationService.DILIGENCE_FORM_RESULT_VIEWER,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-form-result-viewer/diligence-form-result-viewer.component').then(m => m.DiligenceFormResultViewerComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_LIST,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-form-list/diligence-form-list.component').then(m => m.DiligenceFormListComponent)
      },
      {
        path: NavigationService.CLIENT_DILIGENCE_STATUS_LIST,
        canActivate: [moduleRoleGuard('AML')],
        loadComponent: () => import('./due-diligence/diligence-status-list/diligence-status-list.component').then(m => m.DiligenceStatusListComponent)
      },
      {
        path: NavigationService.DOSSIER_STATUS_FORM,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/dossier-status-form/dossier-status-form.component').then(m => m.DossierStatusFormComponent)
      },
      {
        path: NavigationService.DOSSIER_PRIORITE,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/dossier-priorite/dossier-priorite.component').then(m => m.DossierPrioriteComponent)
      },
      {
        path: NavigationService.DOMAINE_JURIDIQUE,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/domaine-juridique-form/domaine-juridique-form.component').then(m => m.DomaineJuridiqueFormComponent)
      },
      {
        path: NavigationService.TASK_CATEGORY,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/task-category-form/task-category-form.component').then(m => m.TaskCategoryFormComponent)
      },
      {
        path: NavigationService.TASK_STATUS,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/task-status-form/task-status-form.component').then(m => m.TaskStatusFormComponent)
      },
      {
        path: NavigationService.NOTE_CATEGORY,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/note-category/note-category.component').then(m => m.NoteCategoryComponent)
      },
      {
        path: NavigationService.EVENT_TYPE,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/event-type/event-type.component').then(m => m.EventTypeComponent)
      },
      {
        path: NavigationService.INVOICE_TYPE_OF_SERVICE_FORM,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/invoice-type-of-service-form/invoice-type-of-service-form.component').then(m => m.InvoiceTypeOfServiceFormComponent)
      },
      {
        path: 'administration/expense-categories',
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/expense-category-form/expense-category-form.component').then(m => m.ExpenseCategoryFormComponent)
      },
      {
        path: NavigationService.JURISPRUDENCE_MANAGEMENT,
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/jurisprudence-management/jurisprudence-management').then(m => m.JurisprudenceManagement)
      },


      // Routes      // Nouvelle Facturation
      {
        path: NavigationService.BILLING,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/invoice-list/invoice-list.component').then(m => m.InvoiceListComponent)
      },
      {
        path: NavigationService.BILLING_DASHBOARD,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/billing-dashboard/billing-dashboard.component').then(m => m.BillingDashboardComponent)
      },
      {
        path: NavigationService.BILLING_NEW,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/invoice-frm/invoice-frm.component').then(m => m.InvoiceFrmComponent)
      },
      {
        path: NavigationService.BILLING_EDITOR,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/invoice-editor/invoice-editor.component').then(m => m.InvoiceEditorComponent)
      },
      {
        path: NavigationService.BILLING_EDITOR_EDIT,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/invoice-editor/invoice-editor.component').then(m => m.InvoiceEditorComponent)
      },
      {
        path: NavigationService.BILLING_PREVIEW,
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/invoice-preview/invoice-preview.component').then(m => m.InvoicePreviewComponent)
      },
      {
        path: 'billing/reimbursements',
        canActivate: [moduleRoleGuard('EXPENSES_APPROVE', 'BILLING')],
        loadComponent: () => import('./features/billing/components/expense-reimbursements/expense-reimbursements.component').then(m => m.ExpenseReimbursementsComponent)
      },
      {
        path: 'billing/vat-summary',
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/vat-summary/vat-summary.component').then(m => m.VatSummaryComponent)
      },
      {
        path: 'billing/prestations-tracking',
        canActivate: [moduleRoleGuard('BILLING')],
        loadComponent: () => import('./features/billing/components/prestations-tracking/prestations-tracking.component').then(m => m.PrestationsTrackingComponent)
      },
      {
        path: 'test',
        loadComponent: () => import('./test/test').then(m => m.Test),
      },
      {
        path: NavigationService.AI_ASSISTANT,
        canActivate: [moduleRoleGuard('AI_ASSISTANT')],
        loadComponent: () => import('./features/ai-tester/ai-tester.component').then(m => m.AiTesterComponent),
      },
      {
        path: 'ai-configuration',
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/ai-configuration/ai-configuration').then(m => m.AiConfiguration),
      },
      {
        path: 'audit-journal',
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/audit-journal/audit-journal').then(m => m.AuditJournal),
      },
      {
        path: 'aml-screening',
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/aml-screening/aml-screening-config.component').then(m => m.AmlScreeningConfigComponent),
      },
      {
        path: 'mail-configuration',
        canActivate: [moduleRoleGuard('ADMIN')],
        loadComponent: () => import('./administration/mail-configuration/mail-configuration.component').then(m => m.MailConfigurationComponent),
      },
      {
        path: 'dictee-rapide',
        loadComponent: () => import('./voice-note/voice-note-quick.component').then(m => m.VoiceNoteQuickComponent),
      }
    ]

  },

];
