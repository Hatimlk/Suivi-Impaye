import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ChartTooltip } from './ui';
import { formatMontant } from '../utils';
import { CHART_INK } from '../utils/chartColors';
import { useIsMobile } from '../hooks/useMediaQuery';

function formatKAxis(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

const axisTick = { fontSize: 11, fill: CHART_INK.secondary };
const valueAxisTick = { fontSize: 12, fill: CHART_INK.muted };
const mobileTick = { fontSize: 10, fill: CHART_INK.muted };

/** Répartition des montants (banque, commercial...) : barres verticales, horizontales sur mobile. */
export function BreakdownBarChart({
  title,
  hint,
  data,
  categoryKey,
  color,
}: {
  title: string;
  hint: string;
  data: any[];
  categoryKey: string;
  color: string;
}) {
  const isMobile = useIsMobile();
  const tooltip = <Tooltip content={(p: any) => <ChartTooltip {...p} formatter={formatMontant} />} />;

  return (
    <Card className="p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">{title}</h2>
        <span className="shrink-0 text-xs text-gray-400">{hint}</span>
      </div>
      {isMobile ? (
        // Barres horizontales : les libellés restent lisibles sur petit écran.
        <ResponsiveContainer width="100%" height={Math.max(160, data.length * 34 + 20)}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={CHART_INK.gridline} strokeDasharray="3 3" />
            <XAxis type="number" tickFormatter={formatKAxis} tick={mobileTick} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey={categoryKey}
              width={96}
              tick={{ ...mobileTick, fill: CHART_INK.secondary }}
              tickFormatter={(v: string) => (v && v.length > 14 ? `${v.slice(0, 13)}…` : v)}
              axisLine={false}
              tickLine={false}
            />
            {tooltip}
            <Bar dataKey="total_montant" name="Montant" radius={[0, 6, 6, 0]} maxBarSize={20} fill={color} />
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ left: -10, right: 10, top: 10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART_INK.gridline} strokeDasharray="3 3" />
            <XAxis dataKey={categoryKey} tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={formatKAxis} tick={valueAxisTick} axisLine={false} tickLine={false} />
            {tooltip}
            <Bar dataKey="total_montant" name="Montant" radius={[6, 6, 0, 0]} maxBarSize={28} fill={color} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
