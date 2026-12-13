<script lang="ts">
  import type { ScoredItem } from '../engine/types';

  interface Props {
    items: ScoredItem[];
    selectedId: string | null;
    onSelect: (id: string) => void;
  }

  let { items, selectedId, onSelect }: Props = $props();

  const pad = 44;
  const width = 640;
  const height = 380;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  function toX(costIndex: number): number {
    return pad + (costIndex / 100) * innerW;
  }

  function toY(returnIndex: number): number {
    return pad + innerH - (returnIndex / 100) * innerH;
  }

  function dotColor(score: number): string {
    if (score >= 70) return '#137333';
    if (score >= 45) return '#b06000';
    return '#c5221f';
  }
</script>

<div class="quadrant-card">
  <div class="quadrant-header">
    <div>
      <h3>2×2 Cost vs Return Matrix</h3>
      <p>Kuadran kiri atas adalah <strong>Sweet Spot</strong> (biaya &amp; usaha rendah, potensi hasil tinggi).</p>
    </div>
  </div>

  <div class="svg-wrap">
    <svg viewBox="0 0 {width} {height}" role="img" aria-label="Cost vs Return Quadrant">
      <!-- Sweet Spot Highlight (Top-Left: Cost 0-50, Return 50-100) -->
      <rect
        x={pad}
        y={pad}
        width={innerW / 2}
        height={innerH / 2}
        fill="#e6f4ea"
        opacity="0.55"
      />
      <text x={pad + 10} y={pad + 20} class="quad-label good">SWEET SPOT (Low Cost · High Return)</text>
      <text x={pad + innerW - 10} y={pad + 20} text-anchor="end" class="quad-label">High Cost · High Return</text>
      <text x={pad + 10} y={pad + innerH - 10} class="quad-label">Low Cost · Low Return</text>
      <text x={pad + innerW - 10} y={pad + innerH - 10} text-anchor="end" class="quad-label">Avoid</text>

      <!-- Axes & Midlines -->
      <rect x={pad} y={pad} width={innerW} height={innerH} fill="none" stroke="#dadce0" stroke-width="1" />
      <line x1={pad + innerW / 2} y1={pad} x2={pad + innerW / 2} y2={pad + innerH} stroke="#dadce0" stroke-dasharray="4 4" />
      <line x1={pad} y1={pad + innerH / 2} x2={pad + innerW} y2={pad + innerH / 2} stroke="#dadce0" stroke-dasharray="4 4" />

      <!-- Axis Titles -->
      <text x={width / 2} y={height - 10} text-anchor="middle" class="axis-title">
        Cost &amp; Effort Index (Makin ke kiri makin ringan) →
      </text>
      <text
        x={14}
        y={height / 2}
        text-anchor="middle"
        transform="rotate(-90 14 {height / 2})"
        class="axis-title"
      >
        Return Index (Makin ke atas makin tinggi) →
      </text>

      <!-- Data Points -->
      {#each items as scored (scored.item.id)}
        {@const cx = toX(scored.costIndex)}
        {@const cy = toY(scored.returnIndex)}
        {@const isSel = selectedId === scored.item.id}
        <g
          class="point-group"
          role="button"
          tabindex="0"
          onclick={() => onSelect(scored.item.id)}
          onkeydown={(e) => e.key === 'Enter' && onSelect(scored.item.id)}
        >
          <circle
            {cx}
            {cy}
            r={isSel ? 10 : 7}
            fill={dotColor(scored.fitScore)}
            stroke={isSel ? '#1a73e8' : '#ffffff'}
            stroke-width={isSel ? 3 : 2}
          />
          <text x={cx} y={cy - 12} text-anchor="middle" class="point-label">
            {scored.item.title.length > 22 ? scored.item.title.slice(0, 20) + '…' : scored.item.title}
          </text>
        </g>
      {/each}
    </svg>
  </div>
</div>

<style>
  .quadrant-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 20px;
  }

  .quadrant-header h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
  }

  .quadrant-header p {
    margin: 4px 0 16px;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .svg-wrap {
    width: 100%;
    overflow-x: auto;
  }

  svg {
    width: 100%;
    height: auto;
    min-width: 480px;
    display: block;
  }

  .quad-label {
    font-size: 10px;
    font-weight: 600;
    fill: #80868b;
  }

  .quad-label.good {
    fill: #137333;
  }

  .axis-title {
    font-size: 11px;
    fill: #5f6368;
    font-weight: 500;
  }

  .point-group {
    cursor: pointer;
  }

  .point-label {
    font-size: 11px;
    font-weight: 500;
    fill: #202124;
    pointer-events: none;
  }
</style>
