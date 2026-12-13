<script lang="ts">
  import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-svelte';
  import type { ScoredItem } from '../engine/types';

  interface Props {
    items: ScoredItem[];
    selectedId: string | null;
    onSelect: (id: string) => void;
  }

  let { items, selectedId, onSelect }: Props = $props();

  const pad = 44;
  const innerPadX = 28;
  const innerPadTop = 34;
  const innerPadBottom = 24;
  const width = 640;
  const height = 400;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const plotW = innerW - innerPadX * 2;
  const plotH = innerH - innerPadTop - innerPadBottom;

  let scale = $state(1);
  let tx = $state(0);
  let ty = $state(0);
  let hoveredId: string | null = $state(null);

  let svgEl: SVGSVGElement | null = $state(null);
  const pointers = new Map<number, { x: number; y: number }>();
  let dragStart: { x: number; y: number; tx: number; ty: number } | null = null;
  let pinchStart: { dist: number; scale: number; midX: number; midY: number; tx: number; ty: number } | null = null;
  let didDrag = false;

  function clamp(val: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, val));
  }

  function clampPan(nextTx: number, nextTy: number, k: number): { x: number; y: number } {
    const overPan = 28;
    const minTx = pad + innerW - (pad + innerW) * k - overPan;
    const maxTx = pad - pad * k + overPan;
    const minTy = pad + innerH - (pad + innerH) * k - overPan;
    const maxTy = pad - pad * k + overPan;
    return {
      x: clamp(nextTx, Math.min(minTx, maxTx), Math.max(minTx, maxTx)),
      y: clamp(nextTy, Math.min(minTy, maxTy), Math.max(minTy, maxTy))
    };
  }

  function baseX(costIndex: number): number {
    return pad + innerPadX + (costIndex / 100) * plotW;
  }

  function baseY(returnIndex: number): number {
    return pad + innerPadTop + plotH - (returnIndex / 100) * plotH;
  }

  function screenX(bx: number): number {
    return bx * scale + tx;
  }

  function screenY(by: number): number {
    return by * scale + ty;
  }

  function zoomAt(factor: number, cx = width / 2, cy = height / 2) {
    const nextScale = clamp(scale * factor, 1, 5);
    const ratio = nextScale / scale;
    const rawTx = cx - (cx - tx) * ratio;
    const rawTy = cy - (cy - ty) * ratio;
    const clamped = clampPan(rawTx, rawTy, nextScale);
    scale = nextScale;
    tx = clamped.x;
    ty = clamped.y;
  }

  function resetZoom() {
    scale = 1;
    tx = 0;
    ty = 0;
  }

  function toSvgCoords(clientX: number, clientY: number): { x: number; y: number } {
    if (!svgEl) return { x: width / 2, y: height / 2 };
    const rect = svgEl.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * width,
      y: ((clientY - rect.top) / rect.height) * height
    };
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    const pt = toSvgCoords(e.clientX, e.clientY);
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    zoomAt(factor, pt.x, pt.y);
  }

  function handlePointerDown(e: PointerEvent) {
    const pt = toSvgCoords(e.clientX, e.clientY);
    pointers.set(e.pointerId, pt);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);

    if (pointers.size === 1) {
      didDrag = false;
      dragStart = { x: pt.x, y: pt.y, tx, ty };
      pinchStart = null;
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      pinchStart = {
        dist: Math.max(dist, 1),
        scale,
        midX: (p1.x + p2.x) / 2,
        midY: (p1.y + p2.y) / 2,
        tx,
        ty
      };
      dragStart = null;
    }
  }

  function handlePointerMove(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    pointers.set(e.pointerId, pt);

    if (pointers.size === 2 && pinchStart) {
      const [p1, p2] = [...pointers.values()];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const nextScale = clamp(pinchStart.scale * (dist / pinchStart.dist), 1, 5);
      const ratio = nextScale / pinchStart.scale;
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const rawTx = midX - (pinchStart.midX - pinchStart.tx) * ratio;
      const rawTy = midY - (pinchStart.midY - pinchStart.ty) * ratio;
      const clamped = clampPan(rawTx, rawTy, nextScale);
      scale = nextScale;
      tx = clamped.x;
      ty = clamped.y;
      didDrag = true;
    } else if (pointers.size === 1 && dragStart) {
      const dx = pt.x - dragStart.x;
      const dy = pt.y - dragStart.y;
      if (Math.hypot(dx, dy) > 4) didDrag = true;
      const clamped = clampPan(dragStart.tx + dx, dragStart.ty + dy, scale);
      tx = clamped.x;
      ty = clamped.y;
    }
  }

  function handlePointerUp(e: PointerEvent) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) dragStart = null;
  }

  function dotColor(score: number): string {
    if (score >= 70) return '#137333';
    if (score >= 45) return '#b06000';
    return '#c5221f';
  }

  function formatLabel(title: string, k: number): string {
    const maxLen = k >= 1.8 ? 42 : k >= 1.3 ? 28 : 18;
    return title.length > maxLen ? title.slice(0, maxLen - 1) + '…' : title;
  }

  // Greedy 2D collision detection so labels never overlap each other
  let visibleLabels = $derived.by(() => {
    const sorted = [...items].sort((a, b) => b.fitScore - a.fitScore);
    const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const show = new Set<string>();

    for (const s of sorted) {
      const sx = screenX(baseX(s.costIndex));
      const sy = screenY(baseY(s.returnIndex));
      if (sx < pad - 10 || sx > pad + innerW + 10 || sy < pad - 10 || sy > pad + innerH + 10) {
        continue;
      }

      const text = formatLabel(s.item.title, scale);
      const boxW = text.length * 5.8 + 10;
      const boxH = 16;
      const box = { x1: sx - boxW / 2, y1: sy - 24, x2: sx + boxW / 2, y2: sy - 24 + boxH };

      const isPriority = s.item.id === selectedId || s.item.id === hoveredId;
      const collides = placed.some(
        (p) => !(box.x2 < p.x1 || box.x1 > p.x2 || box.y2 < p.y1 || box.y1 > p.y2)
      );

      if (isPriority || !collides) {
        show.add(s.item.id);
        placed.push(box);
      }
    }
    return show;
  });

  let activeTooltip = $derived(
    items.find((s) => s.item.id === (hoveredId ?? selectedId)) ?? null
  );
</script>

<div class="quadrant-card">
  <div class="quadrant-header">
    <div>
      <h3>2×2 Cost vs Return Matrix</h3>
      <p>
        Kuadran kiri atas adalah <strong>Sweet Spot</strong>. Pinch / scroll untuk zoom, geser untuk pan.
      </p>
    </div>

    <div class="zoom-controls" aria-label="Kontrol zoom grafik">
      <span class="zoom-level">{scale.toFixed(1)}×</span>
      <button class="icon-btn" onclick={() => zoomAt(1.3)} title="Zoom In" aria-label="Zoom In">
        <ZoomIn size={16} />
      </button>
      <button class="icon-btn" onclick={() => zoomAt(1 / 1.3)} title="Zoom Out" aria-label="Zoom Out">
        <ZoomOut size={16} />
      </button>
      {#if scale > 1 || tx !== 0 || ty !== 0}
        <button class="icon-btn" onclick={resetZoom} title="Reset View" aria-label="Reset Zoom">
          <RotateCcw size={15} />
        </button>
      {/if}
    </div>
  </div>

  {#if activeTooltip}
    <div class="tooltip-bar">
      <strong>{activeTooltip.item.title}</strong>
      <span class="tt-meta">
        Fit {activeTooltip.fitScore} · Cost Index {activeTooltip.costIndex} · Return Index {activeTooltip.returnIndex}
      </span>
    </div>
  {/if}

  <div class="svg-wrap">
    <svg
      bind:this={svgEl}
      viewBox="0 0 {width} {height}"
      role="img"
      aria-label="Cost vs Return Quadrant"
      onwheel={handleWheel}
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerUp}
    >
      <defs>
        <clipPath id="quadrant-clip">
          <rect x={pad} y={pad} width={innerW} height={innerH} />
        </clipPath>
      </defs>

      <!-- Clipped Zoomable Plot Layer -->
      <g clip-path="url(#quadrant-clip)">
        <!-- Sweet Spot Highlight -->
        <rect
          x={screenX(pad)}
          y={screenY(pad)}
          width={(innerW / 2) * scale}
          height={(innerH / 2) * scale}
          fill="#e6f4ea"
          opacity="0.55"
          pointer-events="none"
        />

        <!-- Midlines -->
        <line
          x1={screenX(pad + innerW / 2)}
          y1={pad}
          x2={screenX(pad + innerW / 2)}
          y2={pad + innerH}
          stroke="#dadce0"
          stroke-dasharray="4 4"
          pointer-events="none"
        />
        <line
          x1={pad}
          y1={screenY(pad + innerH / 2)}
          x2={pad + innerW}
          y2={screenY(pad + innerH / 2)}
          stroke="#dadce0"
          stroke-dasharray="4 4"
          pointer-events="none"
        />

        <!-- Quadrant Corner Labels (Static reference inside plot) -->
        <text x={pad + 10} y={pad + 18} class="quad-label good" pointer-events="none">
          SWEET SPOT (Low Cost · High Return)
        </text>
        <text x={pad + innerW - 10} y={pad + 18} text-anchor="end" class="quad-label" pointer-events="none">
          High Cost · High Return
        </text>
        <text x={pad + 10} y={pad + innerH - 10} class="quad-label" pointer-events="none">
          Low Cost · Low Return
        </text>
        <text x={pad + innerW - 10} y={pad + innerH - 10} text-anchor="end" class="quad-label" pointer-events="none">
          Avoid
        </text>

        <!-- Data Points (Semantic Zoom: screen-space coords, crisp labels) -->
        {#each items as scored (scored.item.id)}
          {@const cx = screenX(baseX(scored.costIndex))}
          {@const cy = screenY(baseY(scored.returnIndex))}
          {@const isSel = selectedId === scored.item.id}
          {@const isHover = hoveredId === scored.item.id}
          <g
            class="point-group"
            role="button"
            tabindex="0"
            onpointerenter={() => (hoveredId = scored.item.id)}
            onpointerleave={() => (hoveredId = null)}
            onclick={() => !didDrag && onSelect(scored.item.id)}
            onkeydown={(e) => e.key === 'Enter' && onSelect(scored.item.id)}
          >
            <circle
              {cx}
              {cy}
              r={isSel || isHover ? 9 : 7}
              fill={dotColor(scored.fitScore)}
              stroke={isSel ? '#1a73e8' : '#ffffff'}
              stroke-width={isSel ? 3 : 2}
            />
            {#if visibleLabels.has(scored.item.id)}
              <text
                x={cx}
                y={cy - 12}
                text-anchor="middle"
                class="point-label"
                class:active-label={isSel || isHover}
              >
                {formatLabel(scored.item.title, scale)}
              </text>
            {/if}
          </g>
        {/each}
      </g>

      <!-- Static Outer Frame & Axes -->
      <rect
        x={pad}
        y={pad}
        width={innerW}
        height={innerH}
        fill="none"
        stroke="#dadce0"
        stroke-width="1"
        pointer-events="none"
      />
      <text x={width / 2} y={height - 12} text-anchor="middle" class="axis-title" pointer-events="none">
        Cost &amp; Effort Index (Makin ke kiri makin ringan) →
      </text>
      <text
        x={14}
        y={height / 2}
        text-anchor="middle"
        transform="rotate(-90 14 {height / 2})"
        class="axis-title"
        pointer-events="none"
      >
        Return Index (Makin ke atas makin tinggi) →
      </text>
    </svg>
  </div>
</div>

<style>
  .quadrant-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 18px 20px;
  }

  .quadrant-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }

  .quadrant-header h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
  }

  .quadrant-header p {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--text-secondary);
  }

  .zoom-controls {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 6px;
    border: 1px solid var(--border-hairline);
    border-radius: var(--radius-pill);
    background: var(--bg-canvas);
  }

  .zoom-level {
    font-size: 12px;
    font-weight: 600;
    color: var(--text-secondary);
    padding: 0 6px;
    font-variant-numeric: tabular-nums;
  }

  .icon-btn {
    border: none;
    background: transparent;
    color: var(--text-secondary);
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .icon-btn:hover {
    background: var(--bg-subtle);
    color: var(--text-primary);
  }

  .tooltip-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 12px;
    margin-bottom: 10px;
    border-radius: var(--radius-sm);
    background: var(--accent-blue-bg);
    color: var(--accent-blue);
    font-size: 12px;
  }

  .tt-meta {
    font-variant-numeric: tabular-nums;
  }

  .svg-wrap {
    width: 100%;
    overflow: hidden;
  }

  svg {
    width: 100%;
    height: auto;
    display: block;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    cursor: grab;
  }

  svg:active {
    cursor: grabbing;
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
    paint-order: stroke;
    stroke: #ffffff;
    stroke-width: 3px;
    stroke-linejoin: round;
  }

  .point-label.active-label {
    font-weight: 600;
    fill: var(--accent-blue);
  }
</style>
