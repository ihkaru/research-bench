<script lang="ts">
  import { Check, ChevronRight, ShieldCheck } from 'lucide-svelte';
  import { formatMetricShort } from '../engine/format';
  import type { ItemStatus, ScoredItem, WorkspaceSchema } from '../engine/types';

  interface Props {
    items: ScoredItem[];
    schema: WorkspaceSchema;
    selectedId: string | null;
    compareIds: string[];
    localStatuses: Record<string, ItemStatus>;
    onSelect: (id: string) => void;
    onToggleCompare: (id: string) => void;
  }

  let {
    items,
    schema,
    selectedId,
    compareIds,
    localStatuses,
    onSelect,
    onToggleCompare
  }: Props = $props();

  let listDims = $derived(schema.dimensions.filter((d) => d.show_in_list).slice(0, 3));

  function scoreClass(score: number): string {
    if (score >= 70) return 'score-good';
    if (score >= 45) return 'score-mid';
    return 'score-low';
  }

  function effectiveStatus(scored: ScoredItem): ItemStatus {
    return localStatuses[scored.item.id] ?? scored.item.status;
  }

  function formatShortDate(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }
</script>

<div class="list-container">
  {#if items.length === 0}
    <div class="empty-state">Tidak ada item yang cocok dengan filter saat ini.</div>
  {:else}
    {#each items as scored, idx (scored.item.id)}
      {@const status = effectiveStatus(scored)}
      {@const isCompare = compareIds.includes(scored.item.id)}
      <div
        class="row-card"
        class:selected={selectedId === scored.item.id}
        class:rejected={status === 'rejected'}
        role="button"
        tabindex="0"
        onclick={() => onSelect(scored.item.id)}
        onkeydown={(e) => e.key === 'Enter' && onSelect(scored.item.id)}
      >
        <div class="row-left">
          <button
            class="compare-check"
            class:checked={isCompare}
            title="Pilih untuk Compare (maks 3)"
            onclick={(e) => {
              e.stopPropagation();
              onToggleCompare(scored.item.id);
            }}
          >
            {#if isCompare}
              <Check size={14} />
            {:else}
              <span class="rank-num">{idx + 1}</span>
            {/if}
          </button>

          <div class="title-block">
            <div class="title-line">
              <span class="item-title">{scored.item.title}</span>
              {#if status === 'shortlisted'}
                <span class="status-pill shortlisted">Shortlisted</span>
              {:else if status === 'rejected'}
                <span class="status-pill rejected">Rejected</span>
              {/if}
            </div>
            <div class="meta-line">
              {#if scored.item.updated_at}
                <span class="date-tag">{formatShortDate(scored.item.updated_at)}</span>
                <span class="dot">·</span>
              {/if}
              <span class="conf-tag" title="Evidence Confidence">
                <ShieldCheck size={13} />
                {Math.round(scored.item.confidence * 100)}% bukti
              </span>
              {#each listDims as dim}
                <span class="dot">·</span>
                <span class="metric-chip">
                  {dim.short_label}:
                  <strong>{formatMetricShort(scored.item.metrics[dim.key], dim)}</strong>
                </span>
              {/each}
            </div>
          </div>
        </div>

        <div class="row-right">
          <div class="score-wrap">
            <span class="score-label">Fit</span>
            <span class="score-badge {scoreClass(scored.fitScore)}">{scored.fitScore}</span>
          </div>
          <ChevronRight size={18} class="chevron" />
        </div>
      </div>
    {/each}
  {/if}
</div>

<style>
  .list-container {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .empty-state {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 40px 24px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 14px;
  }

  .row-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 14px 18px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .row-card:hover {
    border-color: var(--border-hairline);
    box-shadow: var(--shadow-sm);
  }

  .row-card.selected {
    border-color: var(--accent-blue);
    box-shadow: 0 0 0 1px var(--accent-blue);
  }

  .row-card.rejected {
    opacity: 0.6;
  }

  .row-left {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }

  .compare-check {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 1px solid var(--border-hairline);
    background: var(--bg-canvas);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .compare-check.checked {
    background: var(--accent-blue);
    border-color: var(--accent-blue);
    color: #fff;
  }

  .title-block {
    min-width: 0;
  }

  .title-line {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .item-title {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .status-pill {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: var(--radius-pill);
  }

  .status-pill.shortlisted {
    background: var(--accent-blue-bg);
    color: var(--accent-blue);
  }

  .status-pill.rejected {
    background: var(--bad-bg);
    color: var(--bad-fg);
  }

  .meta-line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .conf-tag,
  .date-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--text-muted);
  }

  .dot {
    color: var(--border-hairline);
  }

  .metric-chip strong {
    color: var(--text-primary);
    font-weight: 500;
  }

  .row-right {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;
  }

  .score-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .score-label {
    font-size: 12px;
    color: var(--text-muted);
  }

  :global(.chevron) {
    color: var(--text-muted);
  }

  @media (max-width: 640px) {
    .row-card {
      padding: 12px 14px;
    }
    .score-label {
      display: none;
    }
  }
</style>
