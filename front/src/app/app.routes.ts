import { Routes } from '@angular/router';

// ... existing imports ...



import { NavigationService } from './services/navigation-service';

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
        loadComponent: () => import('./dossier/dossier/dossier.component').then(m => m.DossierComponent)
      },
      {
        path: NavigationService.DOSSIER_FORM,
        loadComponent: () => import('./dossier/dossier-form/dossier-form').then(m => m.DossierForm)
      },
      {
        path: NavigationService.DOSSIER_EDIT,
        loadComponent: () => import('./dossier/dossier-form/dossier-form').then(m => m.DossierForm)
      },
      {
        path: NavigationService.DOSSIER_DETAIL,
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
        loadComponent: () => import('./crm/crm/crm').then(m => m.Crm),
      },
      {
        path: NavigationService.NEW_CLIENT,
        loadComponent: () => import('./crm/client-form/client-form.component').then(m => m.ClientFormComponent),
      },
      {
        path: NavigationService.NEW_PERSONNE,
        loadComponent: () => import('./crm/personne-physique-form/personne-physique-form.component').then(m => m.PersonnePhysiqueFormComponent),
      },
      {
        path: NavigationService.NEW_SOCIETE,
        loadComponent: () => import('./crm/client-moral-form/client-moral-form.component').then(m => m.ClientMoralFormComponent),
      },
      {
        path: NavigationService.NEW_ASSOCIATION,
        loadComponent: () => import('./crm/association-form/association-form.component').then(m => m.AssociationFormComponent),
      },
      {
        path: NavigationService.NEW_INSTITUTION,
        loadComponent: () => import('./crm/institution-form/institution-form.component').then(m => m.InstitutionFormComponent),
      },
      {
        path: NavigationService.CLIENT_EDIT,
        loadComponent: () => import('./crm/client-form/client-form.component').then(m => m.ClientFormComponent),
      },

      {
        path: NavigationService.CLIENT_CONFORMITY,
        loadComponent: () => import('./crm/client-conformity/client-conformity').then(m => m.ClientConformity)
      },
      {
        path: NavigationService.CLIENT_DETAILS,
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
        loadComponent: () => import('./messagerie/messagerie.component').then(m => m.MessagerieComponent)
      },
      {
        path: NavigationService.ADMINSTRATION,
        loadComponent: () => import('./administration/administration/administration').then(m => m.Administration)
      },
      {
        path: NavigationService.UTILISATEURS,
        loadComponent: () => import('./administration/utilisateurs/utilisateur/utilisateur').then(m => m.Utilisateur)
      },
      {
        path: NavigationService.PROFILE_CABINET,
        loadComponent: () => import('./administration/profile-cabinet/profile-cabinet/profile-cabinet').then(m => m.ProfileCabinet)
      },
      {
        path: NavigationService.ADMIN_PREFERENCE,
        loadComponent: () => import('./administration/preferences/preferences').then(m => m.Preferences)
      },
      {
        path: NavigationService.ADMIN_SECTEUR_ATIVITE,
        loadComponent: () => import('./administration/secteur-activite/secteur-activite').then(m => m.SecteurActiviteComponent)
      },

      // AML Compliance Paths can be found in NavigationService   
      {
        path: NavigationService.AML_COMPLIANCE,
        loadComponent: () => import('./due-diligence/aml-compliance/aml-compliance.component').then(m => m.AmlComplianceComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_BUILDER,
        loadComponent: () => import('./due-diligence/diligence-form-builder-component/diligence-form-builder-component').then(m => m.DiligenceFormBuilderComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_BUILDER_EDIT,
        loadComponent: () => import('./due-diligence/diligence-form-builder-component/diligence-form-builder-component').then(m => m.DiligenceFormBuilderComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_VIEWER,
        loadComponent: () => import('./due-diligence/diligence-form-viewer/diligence-form-viewer.component').then(m => m.DiligenceFormViewerComponent)
      },
      {
        path: NavigationService.CLIENT_DILIGENCE_RESULTS,
        loadComponent: () => import('./due-diligence/client-diligence-results/client-diligence-results.component').then(m => m.ClientDiligenceResultsComponent)
      },

      {
        path: NavigationService.DILIGENCE_FORM_RESULT_VIEWER,
        loadComponent: () => import('./due-diligence/diligence-form-result-viewer/diligence-form-result-viewer.component').then(m => m.DiligenceFormResultViewerComponent)
      },
      {
        path: NavigationService.DILIGENCE_FORM_LIST,
        loadComponent: () => import('./due-diligence/diligence-form-list/diligence-form-list.component').then(m => m.DiligenceFormListComponent)
      },
      {
        path: NavigationService.CLIENT_DILIGENCE_STATUS_LIST,
        loadComponent: () => import('./due-diligence/diligence-status-list/diligence-status-list.component').then(m => m.DiligenceStatusListComponent)
      },
      {
        path: NavigationService.DOSSIER_STATUS_FORM,
        loadComponent: () => import('./administration/dossier-status-form/dossier-status-form.component').then(m => m.DossierStatusFormComponent)
      },
      {
        path: NavigationService.DOSSIER_PRIORITE,
        loadComponent: () => import('./administration/dossier-priorite/dossier-priorite.component').then(m => m.DossierPrioriteComponent)
      },
      {
        path: NavigationService.DOMAINE_JURIDIQUE,
        loadComponent: () => import('./administration/domaine-juridique-form/domaine-juridique-form.component').then(m => m.DomaineJuridiqueFormComponent)
      },
      {
        path: NavigationService.TASK_CATEGORY,
        loadComponent: () => import('./administration/task-category-form/task-category-form.component').then(m => m.TaskCategoryFormComponent)
      },
      {
        path: NavigationService.TASK_STATUS,
        loadComponent: () => import('./administration/task-status-form/task-status-form.component').then(m => m.TaskStatusFormComponent)
      },
      {
        path: NavigationService.NOTE_CATEGORY,
        loadComponent: () => import('./administration/note-category/note-category.component').then(m => m.NoteCategoryComponent)
      },
      {
        path: NavigationService.EVENT_TYPE,
        loadComponent: () => import('./administration/event-type/event-type.component').then(m => m.EventTypeComponent)
      },
      {
        path: NavigationService.INVOICE_TYPE_OF_SERVICE_FORM,
        loadComponent: () => import('./administration/invoice-type-of-service-form/invoice-type-of-service-form.component').then(m => m.InvoiceTypeOfServiceFormComponent)
      },
      {
        path: 'administration/expense-categories',
        loadComponent: () => import('./administration/expense-category-form/expense-category-form.component').then(m => m.ExpenseCategoryFormComponent)
      },
      {
        path: NavigationService.JURISPRUDENCE_MANAGEMENT,
        loadComponent: () => import('./administration/jurisprudence-management/jurisprudence-management').then(m => m.JurisprudenceManagement)
      },


      // Routes      // Nouvelle Facturation
      {
        path: NavigationService.BILLING,
        loadComponent: () => import('./features/billing/components/invoice-list/invoice-list.component').then(m => m.InvoiceListComponent)
      },
      {
        path: NavigationService.BILLING_DASHBOARD,
        loadComponent: () => import('./features/billing/components/billing-dashboard/billing-dashboard.component').then(m => m.BillingDashboardComponent)
      },
      {
        path: NavigationService.BILLING_NEW,
        loadComponent: () => import('./features/billing/components/invoice-frm/invoice-frm.component').then(m => m.InvoiceFrmComponent)
      },
      {
        path: NavigationService.BILLING_EDITOR,
        loadComponent: () => import('./features/billing/components/invoice-editor/invoice-editor.component').then(m => m.InvoiceEditorComponent)
      },
      {
        path: NavigationService.BILLING_EDITOR_EDIT,
        loadComponent: () => import('./features/billing/components/invoice-editor/invoice-editor.component').then(m => m.InvoiceEditorComponent)
      },
      {
        path: NavigationService.BILLING_PREVIEW,
        loadComponent: () => import('./features/billing/components/invoice-preview/invoice-preview.component').then(m => m.InvoicePreviewComponent)
      },
      {
        path: 'billing/reimbursements',
        loadComponent: () => import('./features/billing/components/expense-reimbursements/expense-reimbursements.component').then(m => m.ExpenseReimbursementsComponent)
      },
      {
        path: 'billing/vat-summary',
        loadComponent: () => import('./features/billing/components/vat-summary/vat-summary.component').then(m => m.VatSummaryComponent)
      },
      {
        path: 'billing/prestations-tracking',
        loadComponent: () => import('./features/billing/components/prestations-tracking/prestations-tracking.component').then(m => m.PrestationsTrackingComponent)
      },
      {
        path: 'test',
        loadComponent: () => import('./test/test').then(m => m.Test),
      },
      {
        path: NavigationService.AI_ASSISTANT,
        loadComponent: () => import('./features/ai-tester/ai-tester.component').then(m => m.AiTesterComponent),
      },
      {
        path: 'ai-configuration',
        loadComponent: () => import('./administration/ai-configuration/ai-configuration').then(m => m.AiConfiguration),
      },
      {
        path: 'audit-journal',
        loadComponent: () => import('./administration/audit-journal/audit-journal').then(m => m.AuditJournal),
      },
      {
        path: 'aml-screening',
        loadComponent: () => import('./administration/aml-screening/aml-screening-config.component').then(m => m.AmlScreeningConfigComponent),
      },
      {
        path: 'mail-configuration',
        loadComponent: () => import('./administration/mail-configuration/mail-configuration.component').then(m => m.MailConfigurationComponent),
      },
      {
        path: 'dictee-rapide',
        loadComponent: () => import('./voice-note/voice-note-quick.component').then(m => m.VoiceNoteQuickComponent),
      }
    ]

  },

];
