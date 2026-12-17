import type { ReactNode } from 'react';
import { CalendarDays, ChevronRight, Landmark, UserRound } from 'lucide-react';
import type { Dossier } from '../types';
import { cn, formatDate, formatMontant, joursDepuis } from '../utils';
import { StatusBadge } from './ui';

/** Carte d'un dossier pour les listes sur mobile. */
export function DossierMobileCard({
  dossier: d,
  onOpen,
  showCommercial = true,
  actions,
}: {
  dossier: Dossier;
  onOpen: () => void;
  showCommercial?: boolean;
  /** Boutons affichés sous la carte (hors de la zone cliquable). */
  actions?: ReactNode;
}) {
  const days = joursDepuis(d.date_echeance || d.date_saisie);
  const severity = days >= 30 ? 'high' : days >= 7 ? 'medium' : 'low';
  const montantTotal = d.total ?? d.montant;

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-gray-200/80 border-l-4 bg-white shadow-xs',
        severity === 'high' ? 'border-l-red-500' : severity === 'medium' ? 'border-l-amber-400' : 'border-l-gray-300'
      )}
    >
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ouvrir le dossier ${d.numero_valeur}`}
      className="block w-full p-3.5 text-left transition active:bg-brand-50/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold leading-tight text-gray-950">{d.nom_tire}</p>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-gray-500">
            <span
              className={cn(
                'rounded px-1.5 py-px font-semibold',
                d.type_valeur === 'LCN' ? 'bg-violet-100 text-violet-700' : 'bg-brand-50 text-brand-700'
              )}
            >
              {d.type_valeur}
            </span>
            <span className="truncate font-mono">{d.numero_valeur}</span>
          </div>
        </div>
        <ChevronRight className="mt-0.5 h-5 w-5 shrink-0 text-gray-300" />
      </div>

      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wide text-gray-400">Solde impayé</p>
          <p className="font-mono text-lg font-bold leading-tight text-gray-950">{formatMontant(d.montant)}</p>
          {Number(montantTotal) !== Number(d.montant) && (
            <p className="font-mono text-[11px] text-gray-400">sur {formatMontant(montantTotal)}</p>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 rounded-lg px-2 py-1 text-xs font-bold',
            severity === 'high'
              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
              : severity === 'medium'
              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
              : 'bg-gray-100 text-gray-700'
          )}
        >
          {days} j
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-gray-100 pt-2.5 text-xs text-gray-600">
        <StatusBadge statut={d.statut} />
        <span className="inline-flex items-center gap-1">
          <Landmark className="h-3.5 w-3.5 text-gray-400" />
          {d.banque || '-'}
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="h-3.5 w-3.5 text-gray-400" />
          {d.date_echeance ? formatDate(d.date_echeance) : d.date_facture ? formatDate(d.date_facture) : '-'}
        </span>
        {showCommercial && d.commercial_nom && (
          <span className="inline-flex min-w-0 items-center gap-1">
            <UserRound className="h-3.5 w-3.5 shrink-0 text-gray-400" />
            <span className="truncate">{d.commercial_nom}</span>
          </span>
        )}
      </div>
    </button>
    {actions && <div className="flex gap-2 border-t border-gray-100 bg-gray-50/60 px-3.5 py-2.5">{actions}</div>}
    </div>
  );
}
