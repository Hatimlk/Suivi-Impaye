import { useNavigate } from 'react-router-dom';
import { RefreshCw, Eye, CalendarClock, ChevronRight, UserRound, History } from 'lucide-react';
import { useAlerts } from '../hooks/useAlerts';
import type { Rappel } from '../types';
import { cn } from '../utils';
import {
  Card, Table, Thead, Tbody, Tr, Th, Td, Badge, Button, EmptyState,
  PageSpinner, PageHeader,
} from '../components/ui';

export default function AlertsPage() {
  const { rappels, rappelsPasses = [], loading, refresh } = useAlerts(true);

  return (
    <div className="space-y-4 pb-8 sm:space-y-5">
      <PageHeader
        title="Alertes"
        actions={
          <Button onClick={() => refresh()} loading={loading} className="w-full sm:w-auto">
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Actualiser
          </Button>
        }
      />

      {loading ? (
        <PageSpinner label="Chargement des alertes..." />
      ) : (
        <>
          <Card padding="none" className="overflow-hidden border-gray-200/80 shadow-sm">
            <div className="flex items-center gap-3 border-b border-amber-100 bg-amber-50/50 px-4 py-3 sm:px-6 sm:py-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-warning-600 shadow-xs"><CalendarClock className="h-5 w-5" /></div>
              <h2 className="text-base font-semibold text-gray-900 sm:text-lg">Relances du jour</h2>
              <Badge tone="warning">{rappels.length}</Badge>
            </div>
            {rappels.length === 0
              ? <EmptyState icon={<CalendarClock className="h-6 w-6 text-success-600" />} title="Aucune relance prévue aujourd’hui" />
              : <RappelsList rappels={rappels} tone="today" />}
          </Card>
          {rappelsPasses.length > 0 && (
            <Card padding="none" className="overflow-hidden border-gray-200/80 shadow-sm">
              <div className="flex items-center gap-3 border-b border-gray-100 bg-gray-50 px-4 py-3 sm:px-6 sm:py-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-gray-500 shadow-xs"><History className="h-5 w-5" /></div>
                <h2 className="text-base font-semibold text-gray-900 sm:text-lg">Relances passées</h2>
                <Badge tone="neutral">{rappelsPasses.length}</Badge>
              </div>
              <RappelsList rappels={rappelsPasses} tone="past" />
            </Card>
          )}
        </>
      )}
    </div>
  );
}

const formatRappelDate = (date: string) => new Date(date).toLocaleDateString('fr-FR', { timeZone: 'UTC' });

function RappelsList({ rappels, tone }: { rappels: Rappel[]; tone: 'today' | 'past' }) {
  const navigate = useNavigate();

  return (
    <>
      {/* Mobile : cartes */}
      <div className="space-y-2.5 bg-gray-50/60 p-2.5 md:hidden">
        {rappels.map((d) => (
          <button
            key={d.action_id}
            type="button"
            onClick={() => navigate(`/dossiers/${d.id}`)}
            className={cn(
              'block w-full rounded-2xl border border-gray-200/80 border-l-4 bg-white p-3.5 text-left shadow-xs transition active:scale-[0.99] active:bg-brand-50/40',
              tone === 'today' ? 'border-l-amber-400' : 'border-l-gray-300'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 flex-1 truncate text-[15px] font-bold leading-tight text-gray-950">{d.nom_tire}</p>
              <ChevronRight className="h-5 w-5 shrink-0 text-gray-300" />
            </div>
            <p className="mt-1.5 line-clamp-3 whitespace-pre-line break-words text-sm leading-5 text-gray-700">{d.action_contenu}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-gray-100 pt-2.5 text-xs text-gray-600">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold',
                  tone === 'today' ? 'bg-amber-50 text-amber-700' : 'bg-gray-100 text-gray-700'
                )}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                {formatRappelDate(d.date_rappel)}
              </span>
              {d.commercial_nom && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <UserRound className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <span className="truncate">{d.commercial_nom}</span>
                </span>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Ordinateur : tableau */}
      <div className="hidden md:block">
        <RappelsTable rappels={rappels} />
      </div>
    </>
  );
}

function RappelsTable({ rappels }: { rappels: Rappel[] }) {
  const navigate = useNavigate();

  return (
    <Table>
      <Thead className="sticky top-0 z-10"><tr><Th>Partenaire</Th><Th>Action</Th><Th>Date de relance</Th><Th>Commercial</Th><Th></Th></tr></Thead>
      <Tbody>
        {rappels.map((d) => (
          <Tr key={d.action_id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate(`/dossiers/${d.id}`)}>
            <Td className="font-semibold text-gray-950">{d.nom_tire}</Td>
            <Td className="max-w-[320px] truncate" title={d.action_contenu}>{d.action_contenu}</Td>
            <Td className="whitespace-nowrap">{formatRappelDate(d.date_rappel)}</Td>
            <Td>{d.commercial_nom || '-'}</Td>
            <Td>
              <Button variant="secondary" size="sm" onClick={(event) => {
                event.stopPropagation();
                navigate(`/dossiers/${d.id}`);
              }}><Eye className="h-3.5 w-3.5" />Voir</Button>
            </Td>
          </Tr>
        ))}
      </Tbody>
    </Table>
  );
}
