import { extractNumeric } from './format';
import type { DimensionDef, ResearchItem, ScoredItem, SortMode, WorkspaceSchema } from './types';

interface MinMax {
  min: number;
  max: number;
}

function computeMinMax(items: ResearchItem[], dimensions: DimensionDef[]): Record<string, MinMax> {
  const bounds: Record<string, MinMax> = {};
  for (const dim of dimensions) {
    let min = Infinity;
    let max = -Infinity;
    for (const item of items) {
      const val = extractNumeric(item.metrics[dim.key]);
      if (val < min) min = val;
      if (val > max) max = val;
    }
    bounds[dim.key] = min === Infinity ? { min: 0, max: 0 } : { min, max };
  }
  return bounds;
}

/**
 * Normalizes a metric value to [0, 1] where 1.0 is always "better" according to polarity.
 */
function normalizeValue(raw: number, bounds: MinMax, polarity: DimensionDef['polarity']): number {
  const span = bounds.max - bounds.min;
  if (span === 0) return 1.0;
  const ratio = (raw - bounds.min) / span;
  return polarity === 'lower_is_better' ? 1 - ratio : ratio;
}

/**
 * Scores and ranks items objectively using schema dimensions and optional user weight overrides.
 * Returns items sorted descending by fitScore.
 */
export function scoreItems(
  items: ResearchItem[],
  schema: WorkspaceSchema,
  weightOverrides?: Record<string, number>
): ScoredItem[] {
  if (items.length === 0) return [];

  const bounds = computeMinMax(items, schema.dimensions);

  const scored = items.map((item): ScoredItem => {
    const dimensionScores: Record<string, number> = {};
    let totalWeight = 0;
    let weightedSum = 0;

    let costWeight = 0;
    let costBurdenSum = 0;
    let returnWeight = 0;
    let returnScoreSum = 0;

    for (const dim of schema.dimensions) {
      const w = weightOverrides?.[dim.key] ?? dim.weight;
      const raw = extractNumeric(item.metrics[dim.key]);
      const normGood = normalizeValue(raw, bounds[dim.key], dim.polarity);
      dimensionScores[dim.key] = Math.round(normGood * 100);

      if (w > 0) {
        weightedSum += normGood * w;
        totalWeight += w;

        if (dim.group === 'cost') {
          // Cost Index: 0 = very low cost/effort, 100 = very high cost/effort
          const burden = 1 - normGood;
          costBurdenSum += burden * w;
          costWeight += w;
        } else if (dim.group === 'return') {
          returnScoreSum += normGood * w;
          returnWeight += w;
        }
      }
    }

    const fitScore = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
    const costIndex = costWeight > 0 ? Math.round((costBurdenSum / costWeight) * 100) : 50;
    const returnIndex = returnWeight > 0 ? Math.round((returnScoreSum / returnWeight) * 100) : fitScore;

    // Optional Effective Hourly Rate (EHR) if workspace has monthly_net_idr & weekly_hours
    let ehrIdr: number | undefined;
    if (item.metrics.monthly_net_idr !== undefined && item.metrics.weekly_hours !== undefined) {
      const net = extractNumeric(item.metrics.monthly_net_idr);
      const hrs = extractNumeric(item.metrics.weekly_hours);
      if (hrs > 0) {
        ehrIdr = Math.round(net / (hrs * 4.33));
      }
    }

    return {
      item,
      fitScore,
      costIndex,
      returnIndex,
      dimensionScores,
      ehrIdr
    };
  });

  return scored.sort((a, b) => b.fitScore - a.fitScore);
}

export function sortScoredItems(items: ScoredItem[], mode: SortMode): ScoredItem[] {
  const copy = [...items];
  if (mode === 'newest') {
    return copy.sort((a, b) => {
      const ta = a.item.updated_at ? Date.parse(a.item.updated_at) : 0;
      const tb = b.item.updated_at ? Date.parse(b.item.updated_at) : 0;
      if (tb !== ta) return tb - ta;
      return b.fitScore - a.fitScore;
    });
  }
  if (mode === 'confidence') {
    return copy.sort((a, b) => b.item.confidence - a.item.confidence || b.fitScore - a.fitScore);
  }
  return copy.sort((a, b) => b.fitScore - a.fitScore);
}

export function parseJsonlItems(raw: string): ResearchItem[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('//'))
    .map((line) => JSON.parse(line) as ResearchItem);
}
