export type DimensionType =
  | 'currency_idr'
  | 'currency_range_idr'
  | 'currency_usd'
  | 'hours'
  | 'percent'
  | 'score_1_5'
  | 'number';

export type Polarity = 'lower_is_better' | 'higher_is_better';
export type DimensionGroup = 'cost' | 'return' | 'risk' | 'context';
export type ItemStatus = 'candidate' | 'shortlisted' | 'rejected' | 'active';
export type EvidenceStance = 'claim' | 'reality_check' | 'warning';

export interface RangeValue {
  p25: number;
  p50: number;
  p75: number;
}

export type MetricValue = number | RangeValue;

export interface DimensionDef {
  key: string;
  label: string;
  short_label: string;
  group: DimensionGroup;
  type: DimensionType;
  unit?: string;
  polarity: Polarity;
  weight: number;
  show_in_list?: boolean;
  scale_labels?: string[];
}

export interface DerivedMetricDef {
  id: string;
  label: string;
  formula: string;
  type: DimensionType;
  unit?: string;
}

export type SortMode = 'newest' | 'fit_score' | 'confidence';

export interface WorkspaceSchema {
  workspace_id: string;
  title: string;
  default_sort?: SortMode;
  primary_cost_key: string;
  secondary_cost_key?: string;
  primary_return_key: string;
  derived_metrics?: DerivedMetricDef[];
  dimensions: DimensionDef[];
}

export interface WorkspaceMeta {
  id: string;
  title: string;
  subtitle: string;
  updated_at: string;
}

export interface WorkspaceIndex {
  default_workspace: string;
  workspaces: WorkspaceMeta[];
}

export interface EvidenceItem {
  source: string;
  url: string;
  author: string;
  likes: number;
  stance: EvidenceStance;
  snippet: string;
}

export interface PlaybookStep {
  phase: string;
  title: string;
  est_hours?: number;
  detail: string;
  pitfall?: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  status: ItemStatus;
  confidence: number;
  metrics: Record<string, MetricValue>;
  notes?: string;
  updated_at?: string;
  steps?: PlaybookStep[];
  evidence: EvidenceItem[];
}

export interface ScoredItem {
  item: ResearchItem;
  fitScore: number;
  costIndex: number;
  returnIndex: number;
  dimensionScores: Record<string, number>;
  ehrIdr?: number;
}

export interface TriageState {
  statuses: Record<string, ItemStatus>;
}
