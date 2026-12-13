import { describe, expect, test } from 'bun:test';
import { scoreItems, sortScoredItems } from './scoring';
import { formatCompactIdr } from './format';
import type { ResearchItem, WorkspaceSchema } from './types';

const mockSchema: WorkspaceSchema = {
  workspace_id: 'test',
  title: 'Test',
  primary_cost_key: 'cost',
  primary_return_key: 'profit',
  dimensions: [
    {
      key: 'cost',
      label: 'Cost',
      short_label: 'Cost',
      group: 'cost',
      type: 'currency_idr',
      polarity: 'lower_is_better',
      weight: 0.5
    },
    {
      key: 'profit',
      label: 'Profit',
      short_label: 'Profit',
      group: 'return',
      type: 'currency_range_idr',
      polarity: 'higher_is_better',
      weight: 0.5
    }
  ]
};

describe('Objective Scoring Engine', () => {
  test('ranks lower cost + higher return first', () => {
    const items: ResearchItem[] = [
      {
        id: 'expensive-low',
        title: 'Bad',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.5,
        metrics: { cost: 1000, profit: { p25: 100, p50: 200, p75: 300 } },
        evidence: []
      },
      {
        id: 'cheap-high',
        title: 'Best',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.9,
        metrics: { cost: 100, profit: { p25: 500, p50: 1000, p75: 1500 } },
        evidence: []
      }
    ];

    const scored = scoreItems(items, mockSchema);
    expect(scored[0].item.id).toBe('cheap-high');
    expect(scored[0].fitScore).toBe(100);
    expect(scored[0].costIndex).toBe(0);
    expect(scored[0].returnIndex).toBe(100);

    expect(scored[1].item.id).toBe('expensive-low');
    expect(scored[1].fitScore).toBe(0);
    expect(scored[1].costIndex).toBe(100);
    expect(scored[1].returnIndex).toBe(0);
  });

  test('handles identical values without NaN', () => {
    const items: ResearchItem[] = [
      {
        id: 'only',
        title: 'Only',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.8,
        metrics: { cost: 500, profit: { p25: 500, p50: 500, p75: 500 } },
        evidence: []
      }
    ];

    const scored = scoreItems(items, mockSchema);
    expect(scored[0].fitScore).toBe(100);
    expect(Number.isNaN(scored[0].costIndex)).toBe(false);
  });

  test('respects dynamic weight overrides', () => {
    const items: ResearchItem[] = [
      {
        id: 'zero-cost-low-profit',
        title: 'Free',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.8,
        metrics: { cost: 0, profit: { p25: 100, p50: 100, p75: 100 } },
        evidence: []
      },
      {
        id: 'high-cost-high-profit',
        title: 'Rich',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.8,
        metrics: { cost: 1000, profit: { p25: 1000, p50: 1000, p75: 1000 } },
        evidence: []
      }
    ];

    // If user cares 100% about profit and 0% about cost
    const profitFocused = scoreItems(items, mockSchema, { cost: 0, profit: 1 });
    expect(profitFocused[0].item.id).toBe('high-cost-high-profit');

    // If user cares 100% about cost and 0% about profit
    const costFocused = scoreItems(items, mockSchema, { cost: 1, profit: 0 });
    expect(costFocused[0].item.id).toBe('zero-cost-low-profit');
  });

  test('formats IDR compactly', () => {
    expect(formatCompactIdr(0)).toBe('Rp 0');
    expect(formatCompactIdr(350000)).toBe('Rp 350 rb');
    expect(formatCompactIdr(4500000)).toBe('Rp 4.5 jt');
  });

  test('sorts by newest updated_at when sort mode is newest', () => {
    const items: ResearchItem[] = [
      {
        id: 'older-best',
        title: 'Older Best',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.9,
        updated_at: '2026-12-10T10:00:00Z',
        metrics: { cost: 100, profit: { p25: 500, p50: 1000, p75: 1500 } },
        evidence: []
      },
      {
        id: 'newer-mid',
        title: 'Newer Mid',
        summary: '',
        tags: [],
        status: 'candidate',
        confidence: 0.7,
        updated_at: '2026-12-13T15:00:00Z',
        metrics: { cost: 500, profit: { p25: 200, p50: 400, p75: 600 } },
        evidence: []
      }
    ];

    const scored = scoreItems(items, mockSchema);
    const byNewest = sortScoredItems(scored, 'newest');
    expect(byNewest[0].item.id).toBe('newer-mid');
    expect(byNewest[1].item.id).toBe('older-best');
  });
});
