import type { ReactNode } from 'react';
import { cn } from '../../utils';
import type { SemanticTone } from '../../utils';
import { Card } from './Card';

interface KpiCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  tone?: SemanticTone | 'brand';
  className?: string;
}

const toneClasses: Record<string, { bg: string; text: string }> = {
  brand: { bg: 'bg-brand-50', text: 'text-brand-600' },
  danger: { bg: 'bg-danger-50', text: 'text-danger-600' },
  warning: { bg: 'bg-warning-50', text: 'text-warning-600' },
  success: { bg: 'bg-success-50', text: 'text-success-600' },
  info: { bg: 'bg-info-50', text: 'text-info-600' },
  neutral: { bg: 'bg-neutral-100', text: 'text-neutral-700' },
};

export function KpiCard({ label, value, icon, tone = 'brand', className }: KpiCardProps) {
  const { bg, text } = toneClasses[tone];
  return (
    <Card className={cn('flex items-center gap-3 p-3 transition-shadow hover:shadow-md hover:shadow-gray-900/5 sm:gap-4 sm:p-5', className)}>
      <div className={cn('shrink-0 rounded-lg p-2 sm:p-3', bg, text)}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs text-gray-500 sm:text-sm">{label}</p>
        <p className={cn('truncate text-lg font-bold sm:text-2xl', tone === 'brand' ? 'text-gray-900' : text)}>{value}</p>
      </div>
    </Card>
  );
}
