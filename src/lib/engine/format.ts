import type { DimensionDef, MetricValue, RangeValue } from './types';

export function isRangeValue(v: MetricValue | undefined): v is RangeValue {
  return typeof v === 'object' && v !== null && 'p50' in v;
}

export function extractNumeric(v: MetricValue | undefined): number {
  if (v === undefined) return 0;
  return isRangeValue(v) ? v.p50 : v;
}

export function formatCompactIdr(amount: number): string {
  if (amount === 0) return 'Rp 0';
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}Rp ${Math.round(abs)}`;
}

export function formatMetric(value: MetricValue | undefined, dim: DimensionDef): string {
  if (value === undefined) return '—';

  if (dim.type === 'currency_range_idr' && isRangeValue(value)) {
    return `${formatCompactIdr(value.p50)} (${formatCompactIdr(value.p25)}–${formatCompactIdr(value.p75).replace('Rp ', '')})`;
  }

  const num = extractNumeric(value);

  switch (dim.type) {
    case 'currency_idr':
    case 'currency_range_idr':
      return formatCompactIdr(num);
    case 'currency_usd':
      return `$${num}${dim.unit?.includes('/bln') ? '/bln' : ''}`;
    case 'hours':
      return `${num} ${dim.unit ?? 'jam'}`;
    case 'percent':
      return `${num}%`;
    case 'score_1_5': {
      const label = dim.scale_labels?.[Math.round(num)];
      return label ? `${label} (${num}/5)` : `${num}/5`;
    }
    default:
      return dim.unit ? `${num} ${dim.unit}` : `${num}`;
  }
}

export function formatMetricShort(value: MetricValue | undefined, dim: DimensionDef): string {
  if (value === undefined) return '—';
  const num = extractNumeric(value);
  switch (dim.type) {
    case 'currency_idr':
    case 'currency_range_idr':
      return formatCompactIdr(num);
    case 'currency_usd':
      return `$${num}`;
    case 'hours':
      return `${num} ${dim.unit ?? 'jam'}`;
    case 'percent':
      return `${num}%`;
    case 'score_1_5':
      return dim.scale_labels?.[Math.round(num)] ?? `${num}/5`;
    default:
      return dim.unit ? `${num} ${dim.unit}` : `${num}`;
  }
}
