<script lang="ts">
  import { formatCompactIdr, formatMetric } from '../engine/format';
  import type { ScoredItem, WorkspaceSchema } from '../engine/types';

  interface Props {
    items: ScoredItem[];
    schema: WorkspaceSchema;
    onSelect: (id: string) => void;
    onClearCompare: () => void;
  }

  let { items, schema, onSelect, onClearCompare }: Props = $props();
</script>

<div class="compare-card">
  {#if items.length === 0}
    <div class="empty">
      Pilih maksimal 3 kandidat dengan mengklik ikon nomor di daftar utama untuk membandingkan secara berdampingan.
    </div>
  {:else}
    <div class="compare-top">
      <span>Membandingkan {items.length} kandidat</span>
      <button class="pill-btn" onclick={onClearCompare}>Reset pilihan</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Dimensi</th>
            {#each items as scored (scored.item.id)}
              <th>
                <button class="col-title" onclick={() => onSelect(scored.item.id)}>
                  {scored.item.title}
                </button>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="dim-name">Personal Fit Score</td>
            {#each items as scored (scored.item.id)}
              <td><strong>{scored.fitScore} / 100</strong></td>
            {/each}
          </tr>
          {#if items.some((s) => s.ehrIdr !== undefined)}
            <tr>
              <td class="dim-name">Effective Hourly Rate</td>
              {#each items as scored (scored.item.id)}
                <td>{scored.ehrIdr !== undefined ? `${formatCompactIdr(scored.ehrIdr)}/jam` : '—'}</td>
              {/each}
            </tr>
          {/if}
          {#each schema.dimensions as dim (dim.key)}
            <tr>
              <td class="dim-name">
                {dim.label}
                <span class="group-tag">{dim.group}</span>
              </td>
              {#each items as scored (scored.item.id)}
                <td>{formatMetric(scored.item.metrics[dim.key], dim)}</td>
              {/each}
            </tr>
          {/each}
          <tr>
            <td class="dim-name">Evidence Confidence</td>
            {#each items as scored (scored.item.id)}
              <td>{Math.round(scored.item.confidence * 100)}% ({scored.item.evidence.length} sumber)</td>
            {/each}
          </tr>
        </tbody>
      </table>
    </div>
  {/if}
</div>

<style>
  .compare-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 18px;
  }

  .empty {
    padding: 32px 16px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 14px;
  }

  .compare-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 14px;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .table-wrap {
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  th,
  td {
    text-align: left;
    padding: 12px 14px;
    border-bottom: 1px solid var(--border-subtle);
    vertical-align: top;
  }

  th {
    font-weight: 600;
    color: var(--text-primary);
    background: var(--bg-canvas);
  }

  .col-title {
    background: none;
    border: none;
    padding: 0;
    color: var(--accent-blue);
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
    text-align: left;
  }

  .col-title:hover {
    text-decoration: underline;
  }

  .dim-name {
    color: var(--text-secondary);
    font-weight: 500;
    min-width: 160px;
  }

  .group-tag {
    display: inline-block;
    margin-left: 6px;
    font-size: 10px;
    text-transform: uppercase;
    padding: 1px 6px;
    border-radius: 4px;
    background: var(--bg-subtle);
    color: var(--text-muted);
  }
</style>
