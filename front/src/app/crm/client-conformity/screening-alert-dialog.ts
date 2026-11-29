import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ScreeningMatchDTO } from '../../appTypes';

/** Nature d'une correspondance, lue dans la fiche trouvée (thèmes et listes). */
interface AlertRow {
  match: ScreeningMatchDTO;
  name: string;
  scorePercent: number;
  nature: 'SANCTION' | 'PEP' | 'PROCHE_PEP' | 'AUTRE';
  lists: string[];
}

const NATURES: Record<AlertRow['nature'], { label: string; css: string }> = {
  SANCTION: { label: 'Sanctions', css: 'bg-red-50 text-red-700 border-red-200' },
  PEP: { label: 'Personne politiquement exposée', css: 'bg-amber-50 text-amber-800 border-amber-200' },
  PROCHE_PEP: { label: 'Proche d’une PEP', css: 'bg-amber-50 text-amber-800 border-amber-200' },
  AUTRE: { label: 'Autre liste', css: 'bg-slate-100 text-slate-700 border-slate-200' },
};

/**
 * Fenêtre « Correspondance détectée » : s'ouvre quand une vérification trouve des correspondances qui attendent une
 * décision (ou à l'ouverture d'une fiche qui en a). Elle ne décide rien : « Examiner » ouvre la revue existante
 * (faux positif, PEP, diligence, sanction, avec commentaire obligatoire) ; « Décider plus tard » laisse le client
 * en « vérification AML requise ».
 */
@Component({
  selector: 'app-screening-alert-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './screening-alert-dialog.html',
})
export class ScreeningAlertDialog {
  @Input() clientName = '';
  @Input() set matches(value: ScreeningMatchDTO[]) {
    this.rows = (value || []).map(m => this.toRow(m));
  }
  @Output() examine = new EventEmitter<ScreeningMatchDTO>();
  @Output() later = new EventEmitter<void>();

  rows: AlertRow[] = [];
  readonly natures = NATURES;

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.later.emit();
  }

  private toRow(match: ScreeningMatchDTO): AlertRow {
    const result = this.findResult(match);
    const topics: string[] = (result?.properties?.topics || []).map((t: string) => String(t).toLowerCase());
    const lists: string[] = result?.datasets || [];
    const lowerLists = lists.map(d => String(d).toLowerCase());
    let nature: AlertRow['nature'] = 'AUTRE';
    if (topics.some(t => t.includes('sanction')) || lowerLists.some(d => d.includes('sanction'))) {
      nature = 'SANCTION';
    } else if (topics.some(t => t.includes('rca') || t.includes('family') || t.includes('rel'))) {
      nature = 'PROCHE_PEP';
    } else if (topics.some(t => t.includes('pep')) || lowerLists.some(d => d.includes('pep'))) {
      nature = 'PEP';
    }
    return {
      match,
      name: match.targetName || result?.caption || match.yenteId || '—',
      scorePercent: Math.round((match.score ?? result?.score ?? 0) * 100),
      nature,
      lists,
    };
  }

  /** La fiche trouvée dans la réponse enregistrée ({responses: {clé: {results: [...]}}}), retrouvée par son identifiant. */
  private findResult(match: ScreeningMatchDTO): any {
    let raw = match.rawResponse;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { return null; }
    }
    const responses = raw?.responses;
    if (!responses) {
      return raw?.id ? raw : null;
    }
    for (const key of Object.keys(responses)) {
      const found = (responses[key]?.results || []).find((r: any) => r?.id === match.yenteId);
      if (found) {
        return found;
      }
    }
    return null;
  }
}
