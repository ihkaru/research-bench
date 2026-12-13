<script lang="ts">
  import { BookmarkCheck, ExternalLink, X, Ban, CircleDot, Copy, Check, AlertTriangle } from 'lucide-svelte';
  import { formatCompactIdr, formatMetric } from '../engine/format';
  import type { ItemStatus, ScoredItem, WorkspaceSchema } from '../engine/types';

  interface Props {
    scored: ScoredItem | null;
    schema: WorkspaceSchema;
    localStatus?: ItemStatus;
    onClose: () => void;
    onSetStatus: (id: string, status: ItemStatus) => void;
  }

  let { scored, schema, localStatus, onClose, onSetStatus }: Props = $props();

  let activeTab: 'overview' | 'steps' | 'evidence' | 'notes' = $state('overview');
  let copiedDeepDive = $state(false);
  let touchStartX = 0;

  function onTouchStart(e: TouchEvent) {
    touchStartX = e.changedTouches[0]?.clientX ?? 0;
  }

  function onTouchEnd(e: TouchEvent) {
    const endX = e.changedTouches[0]?.clientX ?? 0;
    if (endX - touchStartX > 80) {
      onClose();
    }
  }

  $effect(() => {
    if (scored) {
      activeTab = 'overview';
      copiedDeepDive = false;
    }
  });

  async function copyDeepDivePrompt() {
    if (!scored) return;
    const prompt = `Lakukan riset mendalam untuk "${scored.item.title}" (id: ${scored.item.id}) di workspace "${schema.workspace_id}". Pecah menjadi step-by-step tahapan eksekusi (phase, title, est_hours, detail, pitfall), validasi biaya tersembunyi via threads-cli, lalu update items.jsonl dan push.`;
    await navigator.clipboard.writeText(prompt);
    copiedDeepDive = true;
    setTimeout(() => (copiedDeepDive = false), 2000);
  }

  function barColor(score: number): string {
    if (score >= 70) return '#137333';
    if (score >= 45) return '#b06000';
    return '#c5221f';
  }
</script>

{#if scored}
  {@const currentStatus = localStatus ?? scored.item.status}
  <div class="backdrop" role="presentation" onclick={onClose}>
    <div
      class="drawer"
      role="dialog"
      aria-label={scored.item.title}
      tabindex="-1"
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => e.key === 'Escape' && onClose()}
      ontouchstart={onTouchStart}
      ontouchend={onTouchEnd}
    >
      <header class="drawer-header">
        <div>
          <span class="fit-kicker">Personal Fit Score: {scored.fitScore}/100</span>
          <h2>{scored.item.title}</h2>
        </div>
        <button class="close-btn" onclick={onClose} aria-label="Tutup panel">
          <X size={20} />
        </button>
      </header>

      <div class="triage-bar">
        <span class="triage-label">Triage Lokal:</span>
        <button
          class="pill-btn"
          class:active={currentStatus === 'shortlisted'}
          onclick={() => onSetStatus(scored.item.id, 'shortlisted')}
        >
          <BookmarkCheck size={14} /> Shortlist
        </button>
        <button
          class="pill-btn"
          class:active={currentStatus === 'candidate'}
          onclick={() => onSetStatus(scored.item.id, 'candidate')}
        >
          <CircleDot size={14} /> Candidate
        </button>
        <button
          class="pill-btn"
          class:active={currentStatus === 'rejected'}
          onclick={() => onSetStatus(scored.item.id, 'rejected')}
        >
          <Ban size={14} /> Reject
        </button>
      </div>

      <nav class="tabs">
        <button class="tab" class:active={activeTab === 'overview'} onclick={() => (activeTab = 'overview')}>
          Overview
        </button>
        <button class="tab" class:active={activeTab === 'steps'} onclick={() => (activeTab = 'steps')}>
          Tahapan ({scored.item.steps?.length ?? 0})
        </button>
        <button class="tab" class:active={activeTab === 'evidence'} onclick={() => (activeTab = 'evidence')}>
          Evidence ({scored.item.evidence.length})
        </button>
        <button class="tab" class:active={activeTab === 'notes'} onclick={() => (activeTab = 'notes')}>
          Notes
        </button>
      </nav>

      <div class="drawer-body">
        {#if activeTab === 'overview'}
          <p class="summary">{scored.item.summary}</p>

          {#if scored.item.evidence.length > 0}
            {@const primaryEv = scored.item.evidence[0]}
            <div class="source-actions">
              <a
                class="source-primary-btn"
                href={primaryEv.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} />
                <span>Lihat Post Asli ({primaryEv.author})</span>
              </a>
              {#if scored.item.evidence.length > 1}
                <button
                  class="pill-btn"
                  onclick={() => (activeTab = 'evidence')}
                >
                  +{scored.item.evidence.length - 1} sumber lainnya
                </button>
              {/if}
            </div>
          {/if}

          {#if scored.ehrIdr !== undefined}
            <div class="ehr-box">
              <span>Effective Hourly Rate (Median)</span>
              <strong>{formatCompactIdr(scored.ehrIdr)} / jam</strong>
            </div>
          {/if}

          <div class="dims-list">
            {#each schema.dimensions as dim (dim.key)}
              {@const dimScore = scored.dimensionScores[dim.key] ?? 0}
              <div class="dim-item">
                <div class="dim-head">
                  <span class="dim-label">{dim.label}</span>
                  <span class="dim-val">{formatMetric(scored.item.metrics[dim.key], dim)}</span>
                </div>
                <div class="bar-track">
                  <div
                    class="bar-fill"
                    style="width: {Math.max(6, dimScore)}%; background: {barColor(dimScore)}"
                  ></div>
                </div>
              </div>
            {/each}
          </div>
        {:else if activeTab === 'steps'}
          <div class="steps-header">
            <span>Alur Eksekusi &amp; Validasi</span>
            <button class="pill-btn" onclick={copyDeepDivePrompt}>
              {#if copiedDeepDive}
                <Check size={14} /> Prompt Tersalin
              {:else}
                <Copy size={14} /> Copy Deep-Dive Prompt
              {/if}
            </button>
          </div>

          {#if !scored.item.steps || scored.item.steps.length === 0}
            <p class="empty-msg">
              Belum ada rincian tahapan. Klik <strong>Copy Deep-Dive Prompt</strong> di atas dan paste ke Agent untuk melakukan riset mendalam.
            </p>
          {:else}
            <div class="stepper">
              {#each scored.item.steps as step, i}
                <div class="step-item">
                  <div class="step-num">{i + 1}</div>
                  <div class="step-body">
                    <div class="step-meta">
                      <span class="step-phase">{step.phase}</span>
                      {#if step.est_hours !== undefined}
                        <span class="step-hours">~{step.est_hours} jam</span>
                      {/if}
                    </div>
                    <h4>{step.title}</h4>
                    <p>{step.detail}</p>
                    {#if step.pitfall}
                      <div class="step-pitfall">
                        <AlertTriangle size={13} />
                        <span><strong>Risiko:</strong> {step.pitfall}</span>
                      </div>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          {/if}
        {:else if activeTab === 'evidence'}
          {#if scored.item.evidence.length === 0}
            <p class="empty-msg">Belum ada bukti eksternal yang ditautkan pada item ini.</p>
          {:else}
            <div class="evidence-list">
              {#each scored.item.evidence as ev}
                <div class="ev-card">
                  <div class="ev-top">
                    <span class="stance-badge {ev.stance}">{ev.stance.replace('_', ' ')}</span>
                    <span class="ev-meta">{ev.author} · {ev.likes} likes</span>
                  </div>
                  <p class="ev-snippet">"{ev.snippet}"</p>
                  <a class="ev-link" href={ev.url} target="_blank" rel="noopener noreferrer">
                    Buka sumber ({ev.source}) <ExternalLink size={13} />
                  </a>
                </div>
              {/each}
            </div>
          {/if}
        {:else}
          <div class="notes-box">
            {scored.item.notes || 'Tidak ada catatan analisis tambahan.'}
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(32, 33, 36, 0.28);
    display: flex;
    justify-content: flex-end;
    z-index: 50;
  }

  .drawer {
    width: min(500px, 100vw);
    height: 100%;
    background: var(--bg-surface);
    box-shadow: var(--shadow-lg);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .drawer-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
    padding: 20px 22px 14px;
    border-bottom: 1px solid var(--border-subtle);
  }

  .fit-kicker {
    font-size: 12px;
    font-weight: 600;
    color: var(--accent-blue);
  }

  .drawer-header h2 {
    margin: 4px 0 0;
    font-size: 18px;
    font-weight: 600;
  }

  .close-btn {
    border: none;
    background: var(--bg-subtle);
    border-radius: 50%;
    width: 34px;
    height: 34px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--text-secondary);
  }

  .triage-bar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 10px 22px;
    background: var(--bg-canvas);
    border-bottom: 1px solid var(--border-subtle);
  }

  .triage-label {
    font-size: 12px;
    color: var(--text-secondary);
    margin-right: 4px;
  }

  .tabs {
    display: flex;
    padding: 0 22px;
    border-bottom: 1px solid var(--border-subtle);
    gap: 20px;
  }

  .tab {
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    padding: 12px 2px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .tab.active {
    color: var(--accent-blue);
    border-bottom-color: var(--accent-blue);
  }

  .drawer-body {
    padding: 20px 22px;
    overflow-y: auto;
    flex: 1;
  }

  .summary {
    margin: 0 0 14px;
    font-size: 14px;
    color: var(--text-secondary);
  }

  .source-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 18px;
  }

  .source-primary-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 14px;
    min-height: 36px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border-hairline);
    background: var(--bg-surface);
    color: var(--accent-blue);
    font-size: 13px;
    font-weight: 500;
    text-decoration: none;
    transition: background-color 0.15s ease, border-color 0.15s ease;
  }

  .source-primary-btn:hover {
    background: var(--accent-blue-bg);
    border-color: transparent;
  }

  .ehr-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 14px;
    background: var(--accent-blue-bg);
    border-radius: var(--radius-sm);
    margin-bottom: 18px;
    font-size: 13px;
    color: var(--accent-blue);
  }

  .dims-list {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .dim-head {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    margin-bottom: 6px;
  }

  .dim-label {
    color: var(--text-secondary);
  }

  .dim-val {
    font-weight: 600;
    color: var(--text-primary);
  }

  .bar-track {
    height: 6px;
    background: var(--bg-subtle);
    border-radius: 999px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;
  }

  .evidence-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .ev-card {
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 12px 14px;
  }

  .ev-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }

  .stance-badge {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    background: var(--bg-subtle);
    color: var(--text-secondary);
  }

  .stance-badge.warning {
    background: var(--bad-bg);
    color: var(--bad-fg);
  }

  .stance-badge.reality_check {
    background: var(--warn-bg);
    color: var(--warn-fg);
  }

  .stance-badge.claim {
    background: var(--accent-blue-bg);
    color: var(--accent-blue);
  }

  .ev-meta {
    font-size: 12px;
    color: var(--text-muted);
  }

  .ev-snippet {
    margin: 0 0 8px;
    font-size: 13px;
    color: var(--text-primary);
  }

  .ev-link {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    font-weight: 500;
    color: var(--accent-blue);
    text-decoration: none;
  }

  .ev-link:hover {
    text-decoration: underline;
  }

  .notes-box,
  .empty-msg {
    font-size: 14px;
    color: var(--text-secondary);
    line-height: 1.6;
  }

  .steps-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
    font-size: 13px;
    font-weight: 600;
    color: var(--text-secondary);
  }

  .stepper {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .step-item {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }

  .step-num {
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--accent-blue-bg);
    color: var(--accent-blue);
    font-size: 12px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 2px;
  }

  .step-body {
    flex: 1;
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-sm);
    padding: 12px 14px;
    background: var(--bg-surface);
  }

  .step-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    margin-bottom: 4px;
  }

  .step-phase {
    font-weight: 600;
    text-transform: uppercase;
    color: var(--accent-blue);
  }

  .step-hours {
    color: var(--text-muted);
  }

  .step-body h4 {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
  }

  .step-body p {
    margin: 0;
    font-size: 13px;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .step-pitfall {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    margin-top: 8px;
    padding: 8px 10px;
    border-radius: 6px;
    background: var(--warn-bg);
    color: var(--warn-fg);
    font-size: 12px;
    line-height: 1.4;
  }
</style>
