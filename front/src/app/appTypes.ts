export enum UserRole {
  ADMIN = 'ADMIN',             // Accès complet : configuration AML, gestion utilisateurs
  ASSOCIE = 'ASSOCIE',         // Accès total aux dossiers, validation des diligences
  AVOCAT = 'AVOCAT',           // Gestion de ses propres dossiers et dossiers partagés
  COLLABORATEUR = 'COLLABORATEUR', // Travail sur les dossiers assignés
  SECRETARIAT = 'SECRETARIAT', // Création clients, upload documents, pas d'accès AML critique
  COMPLIANCE_OFFICER = 'COMPLIANCE_OFFICER' // Focus exclusif sur le scoring et les risques
}

export enum ModuleRole {
  ADMIN = 'ADMIN',
  CLIENTS = 'CLIENTS',
  DOSSIERS = 'DOSSIERS',
  BILLING = 'BILLING',
  EXPENSES_APPROVE = 'EXPENSES_APPROVE',
  AML = 'AML',
  MESSAGERIE = 'MESSAGERIE',
  AI_ASSISTANT = 'AI_ASSISTANT',
  DELETE_DATA = 'DELETE_DATA'
}

export interface ModuleRoleOption {
  code: ModuleRole;
  label: string;
  desc: string;
  shortLabel: string;
}

export const MODULE_ROLE_OPTIONS: ModuleRoleOption[] = [
  { code: ModuleRole.ADMIN, label: 'Administration (Accès total)', shortLabel: 'Admin', desc: 'Tous les modules + utilisateurs, paramètres, audit & OAuth' },
  { code: ModuleRole.CLIENTS, label: 'Clients (CRM)', shortLabel: 'Clients', desc: 'Consultation, création et modification des fiches clients' },
  { code: ModuleRole.DOSSIERS, label: 'Dossiers & Agenda', shortLabel: 'Dossiers', desc: 'Dossiers, tâches, documents, calendrier & saisie notes de frais' },
  { code: ModuleRole.BILLING, label: 'Facturation & TVA', shortLabel: 'Facturation', desc: 'Factures, tableau de bord financier, TVA & suivi prestations' },
  { code: ModuleRole.EXPENSES_APPROVE, label: 'Validation Notes de frais', shortLabel: 'Notes de frais', desc: 'Accepter, refuser et rembourser les notes de frais avocats' },
  { code: ModuleRole.AML, label: 'Conformité AML / KYC', shortLabel: 'AML', desc: 'Vigilance LCB-FT, diligences et filtrage sanctions/PEP' },
  { code: ModuleRole.MESSAGERIE, label: 'Messagerie intégrée', shortLabel: 'Messagerie', desc: 'Boîte mail cabinet et classement des emails dans les dossiers' },
  { code: ModuleRole.AI_ASSISTANT, label: 'Avocat Assistant IA', shortLabel: 'Assistant IA', desc: 'Recherche sémantique, analyse de pièces et synthèse IA' },
  { code: ModuleRole.DELETE_DATA, label: 'Suppression définitive', shortLabel: 'Suppression', desc: 'Autorise la suppression / restauration de clients et dossiers' }
];

export const PROFILE_MODULE_PRESETS: Record<string, ModuleRole[]> = {
  ADMIN: [ModuleRole.ADMIN],
  ASSOCIE: [
    ModuleRole.CLIENTS, ModuleRole.DOSSIERS, ModuleRole.BILLING,
    ModuleRole.EXPENSES_APPROVE, ModuleRole.AML, ModuleRole.MESSAGERIE,
    ModuleRole.AI_ASSISTANT, ModuleRole.DELETE_DATA
  ],
  AVOCAT: [
    ModuleRole.CLIENTS, ModuleRole.DOSSIERS, ModuleRole.BILLING,
    ModuleRole.EXPENSES_APPROVE, ModuleRole.AML, ModuleRole.MESSAGERIE,
    ModuleRole.AI_ASSISTANT, ModuleRole.DELETE_DATA
  ],
  COLLABORATEUR: [
    ModuleRole.CLIENTS, ModuleRole.DOSSIERS, ModuleRole.MESSAGERIE, ModuleRole.AI_ASSISTANT
  ],
  SECRETARIAT: [
    ModuleRole.CLIENTS, ModuleRole.DOSSIERS, ModuleRole.MESSAGERIE
  ],
  COMPLIANCE_OFFICER: [
    ModuleRole.CLIENTS, ModuleRole.AML
  ]
};

export interface User {
  id: string | number;
  email: string;
  username: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  roles?: string[];

  photo?: Document;
  photoBlob?: string; // Représente la photo en base64 ou sous forme de blob textuel

  // Spécificités Cabinet
  barreauId?: string;          // Numéro de toque ou identifiant au barreau
  phoneNumber?: string;
  gsm?: string;
  address?: string;
  isPartner: boolean;          // Indique si l'utilisateur est associé

  // Paramètres Système
  isActive: boolean;
  avatarUrl?: string;
  lastLogin?: Date;

  // Sécurité
  twoFactorEnabled: boolean;
  createdAt: Date;
  keycloakId?: string;
  tempPassword?: string;
}

// tab dossier type for dossier details component
export enum DossierTabType {
  VUE_ENSEMBLE = 'VUE_ENSEMBLE',
  Document = 'DOCUMENT',
  // TEMP_FACTURATION = 'TEMP_FACTURATION',
  EVENEMENT = 'EVENEMENT',
  TACHE = 'TACHE',
  NOTE = 'NOTE',
  CONTACT = 'CONTACT',
  PRESTATION = 'PRESTATION',
  ACTIVITY = 'ACTIVITY'
}
// contact type for contact Dialog component
export enum ContactTypeCreation {
  NOUVEAU = 'NOUVEAU',
  EXISTANT = 'EXISITANT'
}




// Interface pour définir la structure d'une Audience Judiciaire
export interface Appointement {
  id: number | string;
  title: string;
  clientCase: string; // Keep for backward compatibility or simple display
  clientId?: number | string;      // ID of the related client
  client?: Client;
  dossierId?: number | string; // ID of the related dossier
  dossier?: Dossier;
  time: string; // Heure de début "HH:mm"
  endTime: string; // Heure de fin "HH:mm"
  location: string;
  status: 'Urgent' | 'Standard' | 'Reporté';
  date: Date;
  style?: any; // Contient les styles calculés: { top: '...', height: '...', width: '...', left: '...' }
}

// icon type for alert service
export type IconType = "success" | "error" | "warning" | "info" | "question";



//### partie configuration
// configuration du type client

export interface TypeClient {
  id?: number,
  libelle: string,
  code?: string,
  ordre_affichage: number,
  actif: boolean,
  created_at: Date,
}

export enum ClientTypeEnum {
  PERSONNE = 'PERSONNE',
  SOCIETE = 'SOCIETE',
  INSTITUTION = 'INSTITUTION',
  ASSOCIATION = 'ASSOCIATION'
}

export interface SecteurActivite {
  id?: number;
  code: string;           // ex: 'IMMOBILIER', 'FINTECH'
  libelle: string;        // ex: 'Promotion Immobilière'
  ordreAffichage: number;
  actif: boolean;
  createdAt?: Date;
}

export interface UBO {
  id?: number;
  fullName: string;
  dateOfBirth?: Date;
  nationality?: string;
  roleInCompany?: string;
  percentageOfOwnership?: number;
  amlAnalysisStatus?: string | ClientStatus | 'TODO' | 'OK' | 'SUSPECT' | 'BLOCKED';
  amlTargetEntityName?: string;
  clientMoralId?: number;

  // Compatibility fields
  nom?: string;
  prenom?: string;
  partDetention?: number;
  isPPE?: boolean;
}

export interface ContactPoint {
  id?: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  occupation: string;
  adresse?: string;
}

export interface Client {
  id?: number;
  type?: ClientTypeEnum;
  email?: string;
  telephone?: string;
  adresse?: string;
  pays?: string;
  paysResidance?: string; // Alias for pays (deprecated)

  // Common collections
  documents?: Document[];
  ubos?: UBO[]; // For compatibility with ClientFormComponent
  
  // Additional fields for frontend logic
  clientStatus?: ClientStatus;
  secteurActivite?: string;
  contacts?: ContactPoint[];
  createdAt?: Date;
  version?: number;
  deleted?: boolean;
  deletedAt?: Date | string;
  deletedBy?: string;
}

export interface ClientPersonnePhysique extends Client {
  nom?: string;
  prenom?: string;
  nationalite?: string;
  cin?: string;
  dateNaissance?: Date;
}

export interface ClientMoral extends Client {
  nomCommercial?: string;
  formeJuridique?: string;
  numeroRegistreCommerce?: string;
  numeroIdFiscal?: string;
  nomRepresentantLegal?: string;
  prenomRepresentantLegal?: string;
  nationaliteRepresentantLegal?: string;
  cinRepresentantLegal?: string;
  dateNaissanceRepresentantLegal?: Date;
  ubos?: UBO[];
}

export interface Association extends Client {
  nom?: string;
  numeroRegistreNational?: string;
  numeroIdFiscal?: string;
  nomRepresentantLegal?: string;
  prenomRepresentantLegal?: string;
  nationaliteRepresentantLegal?: string;
  cinRepresentantLegal?: string;
  dateNaissanceRepresentantLegal?: Date;
}

export interface Institution extends Client {
  nom?: string;
  numeroRegistreNational?: string;
  numeroIdFiscal?: string;
  nomRepresentantLegal?: string;
  prenomRepresentantLegal?: string;
  nationaliteRepresentantLegal?: string;
  cinRepresentantLegal?: string;
  dateNaissanceRepresentantLegal?: Date;
}

export interface TypeOrganisme {
  id?: number;
  code: string;
  libelle: string;
  ordre_affichage: number;
  actif: boolean;
  created_at?: Date;
}


export interface Document {
  id?: number;
  nomFichier?: string;
  typeDocument?: string;
  urlStockage?: string;
  dateUpload?: Date;
  estValide?: boolean;
  filename?: string; // For compatibility
  pays?: string; // Jurisprudence classification
  
  // Frontend specific fields (for file upload & compatibility)
  title?: string;
  name?: string;
  label?: string; // For DocumentComponent
  description?: string;
  file?: File;
  tags?: string; // For DocumentDialog
  date?: Date; // For legacy DocumentComponent
  fileData?: string; // Base64 content for backend BLOB
  clientId?: number;
  dossierId?: string | number;
  // Fiche décision (jurisprudence) : présentée avec la source citée par l'IA
  juridiction?: string;
  dateDecision?: string; // AAAA-MM-JJ
  numeroDecision?: string; // n° de pourvoi ou de RG
  ecli?: string;
  sourceUrl?: string; // lien vers le texte officiel (Judilibre, Légifrance...)
}



export enum ClientStatus {
  // Phase de Création
  AML_REQUIRED = 'AML_REQUIRED', // Client créé, mais questionnaire AML non rempli.

  // Phase de Traitement AML
  VERIFICATION_AML_REQUIRED = 'VERIFICATION_AML_REQUIRED', // Formulaire rempli, score calculé, en attente de revue.
  AML_VALIDATED = 'AML_VALIDATED',               // Conformité validée (standard).

  // Phase d'Indulgence (Dérogation)
  INDULGENCE_REQUIRED = 'INDULGENCE_REQUIRED',   // Le client nécessite une validation spéciale (ex: risque élevé).
  VALIDATED = 'VALIDATED',                       // Dossier complet et accepté. Le client est opérationnel.
  BLOCKED = 'BLOCKED'                            // Client rejeté ou gelé pour non-conformité majeure.
}


//ScreeningMatches

export enum ScreeningExecutionStatus {
  PASSED = 'PASSED',
  FAILED = 'FAILED'
}

export enum ScreeningMatchStatus {
  PENDING = 'PENDING',
  FALSE_POSITIVE = 'FALSE_POSITIVE',
  TRUE_POSITIVE = 'TRUE_POSITIVE',
  TRUE_POSITIVE_SANCTION = 'TRUE_POSITIVE_SANCTION',
  TRUE_POSITIVE_PEP = 'TRUE_POSITIVE_PEP',
  DILIGENCE_REQUIRED = 'DILIGENCE_REQUIRED',
  NO_LONGER_SANCTIONED = 'NO_LONGER_SANCTIONED'
}

export interface Notification {
  id?: number;
  title: string;
  message: string;
  clientId?: number;
  createdAt: Date;
  isRead: boolean;
}

export interface ScreeningExecutionDTO {
  id?: number;
  clientEntityDTO?: Client;
  uboDTO?: UBO;
  rawResponse?: any;
  createdAt?: Date | string;
  executionMessage?: string;
  status?: ScreeningExecutionStatus;
}

export interface ScreeningMatchDTO {
  id?: number;
  clientEntityDTO?: Client;
  uboDTO?: UBO;
  screeningExecutionDTO?: ScreeningExecutionDTO;
  yenteId?: string;
  score?: number;
  targetName?: string;
  matchReason?: string;
  rawResponse?: any;
  createdAt?: Date | string;
  status?: ScreeningMatchStatus;
  reviewerComment?: string;
  reviewedAt?: Date | string;
  reviewedBy?: string;
  yenteLastUpdate?: string;
  clientVersionAtReview?: number;
  /** Photo retenue pour cette revue (servie par /api/screening/matches/{id}/photo). */
  photoImageUrl?: string;
  photoPageUrl?: string;
  photoSelectedBy?: string;
  photoSelectedAt?: Date | string;
}

/** Photo candidate trouvée sur internet pour la personne d'une correspondance (non vérifiée). */
export interface PhotoCandidate {
  imageUrl: string;
  thumbnailUrl: string;
  pageUrl: string;
  title: string;
  domain: string;
  engine: string;
  score: number;
  reasons: string[];
}

export enum FormType {
  INDULGENCE = 'INDULGENCE',
}


export interface FormConfig {
  id?: string;
  type: FormType;
  targetClientType?: ClientTypeEnum;
  name: string;
  title: string;
  description: string;
  fields: FieldConfig[];
  creationDate: Date;
  lastUpdateDate: Date;
}



// field-config.model.ts
export interface FieldConfig {
  id?: string;
  name?: string;
  type: 'text' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'file';
  label: string;
  required: boolean;
  errorMessage: string;
  placeholder?: string;
  options?: FieldOption[]; // Pour select et radio
}


export interface FieldOption {
  id?: string;
  name?: string;
  fieldConfigId?: number;
  value: any;
}

export interface FieldResult {
  id?: number;
  fieldConfigId: string;
  fieldOptionId?: string;
  value: any;
}



export interface DiligenceFormResult {
    id?: string;
    formConfigId: string;
    clientId: number;
    uboId?: number;
    uboName?: string;
    creationDate?: string;
    lastUpdateDate?: string;
    fieldResults: FieldResult[];
}

export interface ClientDiligenceStatus {
    id?: string;
    clientId: number;
    formConfigId: string;
    uboId?: number;
    status: 'PENDING' | 'SUBMITTED' | 'VALIDATED';
    resultId?: string;
    creationDate?: string;
    lastUpdateDate?: string;
    enabled: boolean;
    // UI Helpers
    clientName?: string;
    uboName?: string;
    formTitle?: string;
    clientType?: string;
}


// gestion ds dossier

export interface StatutDossier {
  id: string;
  label: string;
  code: string;   // OUVERT, EN_COURS, etc.
  color?: string; // Optional for UI display
  active: boolean;
  order: number;
}


export interface DossierPriorite {
  id: string;
  label: string;
  code: string;
  color?: string;
  active: boolean;
  order: number;
}


export interface DomaineJuridique {
  id: string;
  label: string;
  code: string;
  color?: string;
  active: boolean;
  order: number;
}


export interface Dossier {
  id?: string;
  referenceInterne: string;    // Ex: 2026-0045 (Généré automatiquement)
  titre: string;               // Nom du dossier (ex: Litige Commercial Dupont vs Durand)
  description?: string;
  descriptionAudioDocumentId?: number | null;

  // Relations
  client?: Client;   // Client rattaché (remplace clientId)
  clientId?: number; // Maintenu pour rétrocompatibilité dans certains formulaires
  responsableId: User;       // L'avocat responsable (associé)
  intervenantsIds: User[];   // Liste des collaborateurs travaillant sur le dossier

  // Classification
  domaineJuridique: DomaineJuridique;    // Ex: Droit des Affaires, Droit Social, Immobilier
  paysJuridiction?: string | null;       // Droit applicable au litige (base légale utilisée par l'IA), null = à définir
  prioriteID: DossierPriorite; // Relies on DossierPriorite
  statutID: StatutDossier; // Relies on StatutDossier
  assistanceJudiciaire?: boolean;
  referenceAssistanceJudiciaire?: string | null;

  // Compliance AML (Removed)
  documents: Document[]; // les documents du dossier

  // Dates
  dateOuverture: Date;
  dateCloture?: Date;
  updated_at: Date;

  // Métadonnées
  tags?: string[];             // Pour la recherche rapide
  aiStrategy?: string;         // Analyse stratégique générée par l'IA

  // Tiers & Adversaires
  autresParties?: any[];

  // Suppression logique
  deleted?: boolean;
  deletedAt?: Date | string;
  deletedBy?: string;
}


// gestion des taches

// Représente une catégorie de tâche (ex: Procédure, Recherche)
export interface TaskCategory {
  id:  number;
  code: string;
  libelle: string;      // Ex: "Actes et Procédures"
  couleur: string;      // Code Hexa ou classe Tailwind pour l'UI
  icone?: string;       // Nom de l'icône (Lucide, Heroicons...)
  actif: boolean;
}

// Représente l'état d'avancement d'une tâche
export interface TaskStatus {
  id: number;
  code: string;
  libelle: string;      // Ex: "En attente"
  ordre_affichage: number;
  isClosingStatus: boolean; // Si vrai, la tâche est considérée comme finie
}

export interface Task {
  id?: number;
  dossierId: number;
  titre: string;
  description?: string;

  // Relations par objets ou IDs
  category?: TaskCategory;
  status?: TaskStatus;
  categoryId?: number | string;
  statusId?: number | string;

  priorite: 'BASSE' | 'NORMALE' | 'HAUTE' | 'URGENTE';
  assignees?: User[];
  dateEcheance: Date | string;
  isCompleted: boolean;
  createdAt: Date | string;
  createdBy?: User;

  // Facturation
  invoiceId?: string;

  estimatedTimeMinutes?: number;
  audioDocumentId?: number | null;
}

export interface TaskLog {
  id?: number;
  taskId?: string;
  action: string;
  description?: string;
  createdAt: Date;
  createdBy?: User;
}


// note par 
export interface NoteCategory {
  id: string | number;
  label: string;
  code: string;
  color?: string;
  active: boolean;
  order: number;
}

export interface Note {
  id?: number;
  dossierId: number | string;  // Le dossier auquel la note est liée
  auteurId: number | string;   // L'utilisateur (avocat/collaborateur) qui a écrit la note

  title: string;
  description: string;         // Le corps de la note

  categoryId: string | number;

  // Temporalité
  createdAt: Date | string;
  updatedAt?: Date | string;

  // Pièces jointes (optionnel)
  attachmentIds?: string[];
}

export enum ContactRole {
  AVOCAT_ADVERSE = 'AVOCAT_ADVERSE',
  NOTAIRE = 'NOTAIRE',
  EXPERT = 'EXPERT',
  HUISSIER = 'HUISSIER',
  TEMOIN = 'TEMOIN',
  JUGE = 'JUGE',
  PARTIE_ADVERSE = 'PARTIE_ADVERSE',
  CONSEIL_JURIDIQUE = 'CONSEIL_JURIDIQUE',
  AUTRE = 'AUTRE'
}

export interface DossierContact {
  id?: number | string;
  dossierId: number | string; // Relation avec le dossier

  // Identité
  civilite?: 'M.' | 'Mme' | 'Me';
  nom: string;
  prenom: string;
  type?: ContactRole;

  entreprise?: string;         // Nom du cabinet ou de l'étude

  // Coordonnées
  email: string;
  telephoneFixe?: string;
  telephoneMobile?: string;
  adresse?: string;

  // Précisions métiers
  numToque?: string;           // Pour les avocats (Toque au barreau)
  siteWeb?: string;
  pays?: string;
  profession?: string;

  // Métadonnées
  notes?: string;              // Commentaire libre sur ce contact (Role in UI)
  observation?: string;        // Observations complémentaires
  createdAt: Date;
  updatedAt: Date;
}


export interface EventType {
  id: number;
  label: string;
  code: string;
  color?: string;
  active: boolean;
  order: number;
}

export interface MatterEvent {
  id?: number | string;
  dossierId: number | string;      // Référence au dossier
  titre: string;                   // Ex: "Audience de plaidoirie - JAF"
  description?: string;

  categorie: EventType;         // Identifiant de l'EventType

  // Temps
  startDate: Date;                 // Date et heure de début
  endDate: Date;                   // Date et heure de fin
  isAllDay: boolean;               // Pour les événements sur toute la journée

  // Lieu
  lieu?: string;                   // Adresse ou nom du Tribunal/Salle

  // Participants
  participantsIds: string[];       // Liste des IDs (Collaborateurs ou Contacts)

  // Rappels & Alertes
  reminderMinutesBefore?: number;  // Notification (ex: 30, 60, 1440)

  // État
  statut: 'CONFIRME' | 'ANNULE' | 'REPORTE' | 'TERMINE';

  createdAt: Date;
  updatedAt: Date;
}

// Modèles de Facturation
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;      // Heures ou Unités
  hourlyRate: number;    // Taux unitaire
  vatRate: number;       // TVA (ex: 20)
  totalHT: number;
  totalTTC: number;

  // Liens avec les prestations
  relatedTaskId?: number | string;
  relatedEventId?: number | string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // N° facture
  date: Date;
  clientId: number;      // Référence au client
  clientAddress?: string; // Adresse du client au moment de la facture
  dossierId?: string;    // Référence au dossier (optionnel pour rétrocompatibilité)

  status: InvoiceStatus;

  lineItems: InvoiceLineItem[];

  // Footer / Totaux globaux
  disbursements: number; // Débours/Frais supplémentaires
  totalHT: number;
  totalVAT: number;
  totalTTC: number;

  createdAt: Date;
  updatedAt: Date;
}

// for opensanctions :
export interface YenteMatchQuery {
  schema: string;
  properties: Record<string, string[]>;
}

export interface YenteMatchRequest {
  queries: Record<string, YenteMatchQuery>;
}

export interface YenteEntity {
  id: string;
  schema: string; // 'Person', 'Company', 'Organization', etc.
  properties: Record<string, string[]>;
  datasets: string[];
  referents?: string[];
  target?: boolean;
  first_seen?: string;
  last_seen?: string;
  last_change?: string;
}

export interface YenteMatchResult extends YenteEntity {
  score: number;
  match: boolean;
}

export interface YenteQueryResponse {
  query: YenteMatchQuery;
  results: YenteMatchResult[];
}

export interface YenteMatchResponse {
  responses: Record<string, YenteQueryResponse>;
}

export interface MatterActivity {
    id?: number;
    dossierId: number | string;
    author: string;
    action: string;
    targetType: string;
    targetId?: number | string;
    description: string;
    createdAt: Date | string;
}

export interface InvoiceTypeOfService {
  id?: number;
  code: string;
  description: string;
  actif: boolean;
  price5min: number;
  creationDate?: Date;
  updateDate?: Date;
}

export enum InvoiceDossierServiceStatusEnum {
  A_FACTURE = 'A_FACTURE',
  EN_COURS_DE_FACTURATION = 'EN_COURS_DE_FACTURATION',
  FACTUREE = 'FACTUREE',
  PAS_PRISE_EN_CHARGE = 'PAS_PRISE_EN_CHARGE',
  ANNULEE = 'ANNULEE'
}

export interface InvoiceDossierService {
  id?: number;
  info?: string;
  creationDate?: Date;
  serviceDate?: string | Date;
  nbrOfMinutes?: number;
  dossier?: Dossier;
  invoiceTypeOfService?: InvoiceTypeOfService;
  status?: InvoiceDossierServiceStatusEnum;
  createdBy?: User;
  doneBy?: User;
  invoiceTitle?: string | null;
  invoiceDescription?: string | null;
  showDescriptionOnInvoice?: boolean;
  showDurationOnInvoice?: boolean;
  showCodeOnInvoice?: boolean;
  invoiceDate?: string | null;
  showDateOnInvoice?: boolean;
  displayOrder?: number | null;
}

export enum InvoiceStatusEnum {
  DRAFT = 'DRAFT',
  ISSUED = 'ISSUED',
  PARTIALLY_PAID = 'PARTIALLY_PAID',
  PAID = 'PAID',
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
  WRITTEN_OFF = 'WRITTEN_OFF'
}

export interface InvoiceEntity {
  id?: number;
  numeroFacture?: string;
  status: InvoiceStatusEnum;
  issueDate?: Date | string;
  dueDate: Date | string;
  invoiceTimeEntries?: InvoiceTimeEntry[];
  subtotalAmount: number;
  taxRate: number;
  totalAmount: number;
  dunningLevel: number;
  isDisputed: boolean;
  dossier?: Dossier;
  note?: string;
  recipientType?: 'CLIENT' | 'BATONNIER' | 'INSTITUTION' | 'CUSTOM' | string;
  recipientName?: string | null;
  recipientAddress?: string | null;
  ourReference?: string | null;
  externalReference?: string | null;
  documentTitle?: string | null;
  invoiceType?: 'FACTURE' | 'CREDIT_NOTE' | string;
  parentInvoiceId?: number | null;
  creditNoteReason?: string | null;
  expenseIds?: number[];
  expenses?: any[];
}

export interface InvoiceTimeEntry {
  id?: number;
  invoice?: InvoiceEntity;
  invoiceDossierService?: InvoiceDossierService;
  nbrOfMinutes: number;
  price5min: number;
  isForfait?: boolean;
  forfaitAmount?: number | null;
  invoiceTitle?: string | null;
  invoiceDescription?: string | null;
  showDescriptionOnInvoice?: boolean;
  showDurationOnInvoice?: boolean;
  showCodeOnInvoice?: boolean;
  invoiceDate?: string | null;
  showDateOnInvoice?: boolean;
  displayOrder?: number | null;
}

export interface CabinetBillingRecipient {
  id?: number;
  label: string;
  region?: string;
  category: 'BATONNIER' | 'ASSURANCE' | 'AUTRE' | string;
  recipientName: string;
  recipientAddress?: string;
  isDefault?: boolean;
  actif?: boolean;
}

export interface CabinetProfile {
  id?: number;
  name?: string;
  badge?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
  email?: string;
  website?: string;
  siret?: string;
  vatNumber?: string;
  iban?: string;
  bic?: string;
  logo?: string | null; // base64 encoded byte[]
  logoContentType?: string | null;
  removeLogo?: boolean;
  currency?: string;
  tvaRate?: number;
  batonnierName?: string;
  batonnierAddress?: string;
  billingRecipients?: CabinetBillingRecipient[];
}

export interface AiConfigurationDTO {
  id?: number;
  provider: string;
  modelName: string;
  apiKey: string;
  baseUrl?: string;
  temperature?: number;
  timeoutMinutes?: number;
  enableThinking?: boolean;
  isActive: boolean;
}

export interface ConflictDetail {
  dossierId: number;
  dossierTitre: string;
  dossierReference: string;
  role: string;
}

export interface ConflictCheckResult {
  hasConflict: boolean;
  message: string;
  details: ConflictDetail[];
}
