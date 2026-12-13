<script lang="ts">
  import { onMount } from 'svelte';
  import {
    List,
    ScatterChart,
    Columns3,
    SlidersHorizontal,
    Copy,
    Check,
    Search
  } from 'lucide-svelte';
  import { parseJsonlItems, scoreItems, sortScoredItems } from './lib/engine/scoring';
  import type {
    ItemStatus,
    ResearchItem,
    SortMode,
    WorkspaceIndex,
    WorkspaceSchema
  } from './lib/engine/types';
  import RankedList from './lib/components/RankedList.svelte';
  import QuadrantView from './lib/components/QuadrantView.svelte';
  import CompareView from './lib/components/CompareView.svelte';
  import DetailDrawer from './lib/components/DetailDrawer.svelte';

  let indexData: WorkspaceIndex | null = $state(null);
  let activeWorkspaceId = $state('');
  let schema: WorkspaceSchema | null = $state(null);
  let rawItems: ResearchItem[] = $state([]);
  let loading = $state(true);
  let loadError = $state('');

  let viewMode: 'list' | 'quadrant' | 'compare' = $state('list');
  let sortMode: SortMode = $state('newest');
  let statusFilter: 'all' | 'active_only' | ItemStatus = $state('all');
  let searchQuery = $state('');
  let highConfidenceOnly = $state(false);
  let showWeights = $state(false);

  let weightOverrides: Record<string, number> = $state({});
  let localStatuses: Record<string, ItemStatus> = $state({});
  let selectedId: string | null = $state(null);
  let compareIds: string[] = $state([]);
  let copiedPatch = $state(false);
  let hasPushedDrawerState = false;
  let hasPushedViewState = false;

  function openItemDrawer(id: string) {
    if (selectedId === id) return;
    selectedId = id;
    if (!hasPushedDrawerState) {
      hasPushedDrawerState = true;
      history.pushState({ rbLayer: 'drawer', id }, '', `#item=${encodeURIComponent(id)}`);
    } else {
      history.replaceState({ rbLayer: 'drawer', id }, '', `#item=${encodeURIComponent(id)}`);
    }
  }

  function closeItemDrawerFromUI() {
    if (!selectedId) return;
    selectedId = null;
    if (hasPushedDrawerState) {
      hasPushedDrawerState = false;
      history.back();
    }
  }

  function setViewMode(mode: 'list' | 'quadrant' | 'compare') {
    if (viewMode === mode) return;
    if (mode !== 'list' && !hasPushedViewState) {
      hasPushedViewState = true;
      history.pushState({ rbLayer: 'view', mode }, '', `#view=${mode}`);
    } else if (mode === 'list' && hasPushedViewState) {
      hasPushedViewState = false;
      viewMode = 'list';
      history.back();
      return;
    }
    viewMode = mode;
  }

  function triageStorageKey(wsId: string): string {
    return `rb_triage_${wsId}`;
  }

  function weightsStorageKey(wsId: string): string {
    return `rb_weights_${wsId}`;
  }

  async function loadWorkspace(wsId: string) {
    loading = true;
    loadError = '';
    selectedId = null;
    compareIds = [];
    try {
      const [schemaRes, itemsRes] = await Promise.all([
        fetch(`./data/workspaces/${wsId}/schema.json`),
        fetch(`./data/workspaces/${wsId}/items.jsonl`)
      ]);
      if (!schemaRes.ok || !itemsRes.ok) {
        throw new Error(`Gagal memuat workspace "${wsId}"`);
      }
      const loadedSchema = (await schemaRes.json()) as WorkspaceSchema;
      const loadedItems = parseJsonlItems(await itemsRes.text());

      schema = loadedSchema;
      rawItems = loadedItems;
      activeWorkspaceId = wsId;
      sortMode = loadedSchema.default_sort ?? 'fit_score';

      const savedTriage = localStorage.getItem(triageStorageKey(wsId));
      localStatuses = savedTriage ? JSON.parse(savedTriage) : {};

      const savedWeights = localStorage.getItem(weightsStorageKey(wsId));
      if (savedWeights) {
        weightOverrides = JSON.parse(savedWeights);
      } else {
        const defaults: Record<string, number> = {};
        for (const d of loadedSchema.dimensions) {
          defaults[d.key] = d.weight;
        }
        weightOverrides = defaults;
      }
    } catch (err) {
      loadError = err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat data.';
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    const handlePopState = () => {
      if (selectedId !== null) {
        hasPushedDrawerState = false;
        selectedId = null;
        return;
      }
      if (showWeights) {
        showWeights = false;
        return;
      }
      if (viewMode !== 'list') {
        hasPushedViewState = false;
        viewMode = 'list';
      }
    };

    window.addEventListener('popstate', handlePopState);

    (async () => {
      try {
        const res = await fetch('./data/workspaces.json');
        if (!res.ok) throw new Error('Gagal memuat workspaces.json');
        const idx = (await res.json()) as WorkspaceIndex;
        indexData = idx;
        await loadWorkspace(idx.default_workspace);
      } catch (err) {
        loadError = err instanceof Error ? err.message : 'Gagal inisialisasi aplikasi.';
        loading = false;
      }
    })();

    return () => window.removeEventListener('popstate', handlePopState);
  });

  let scoredAll = $derived(
    schema ? sortScoredItems(scoreItems(rawItems, schema, weightOverrides), sortMode) : []
  );

  let filteredItems = $derived(
    scoredAll.filter((s) => {
      const status = localStatuses[s.item.id] ?? s.item.status;
      if (statusFilter === 'active_only' && status === 'rejected') return false;
      if (statusFilter !== 'all' && statusFilter !== 'active_only' && status !== statusFilter) {
        return false;
      }
      if (highConfidenceOnly && s.item.confidence < 0.7) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${s.item.title} ${s.item.summary} ${s.item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
  );

  let selectedScored = $derived(
    scoredAll.find((s) => s.item.id === selectedId) ?? null
  );

  let compareItems = $derived(
    scoredAll.filter((s) => compareIds.includes(s.item.id))
  );

  let hasLocalChanges = $derived(Object.keys(localStatuses).length > 0);

  function handleSetStatus(id: string, status: ItemStatus) {
    localStatuses = { ...localStatuses, [id]: status };
    localStorage.setItem(triageStorageKey(activeWorkspaceId), JSON.stringify(localStatuses));
  }

  function handleWeightChange(key: string, val: number) {
    weightOverrides = { ...weightOverrides, [key]: val };
    localStorage.setItem(weightsStorageKey(activeWorkspaceId), JSON.stringify(weightOverrides));
  }

  function resetWeights() {
    if (!schema) return;
    const defaults: Record<string, number> = {};
    for (const d of schema.dimensions) {
      defaults[d.key] = d.weight;
    }
    weightOverrides = defaults;
    localStorage.removeItem(weightsStorageKey(activeWorkspaceId));
  }

  function toggleCompare(id: string) {
    if (compareIds.includes(id)) {
      compareIds = compareIds.filter((x) => x !== id);
    } else if (compareIds.length < 3) {
      compareIds = [...compareIds, id];
    }
  }

  async function copyTriagePatch() {
    const patch = {
      workspace: activeWorkspaceId,
      updates: localStatuses
    };
    await navigator.clipboard.writeText(JSON.stringify(patch, null, 2));
    copiedPatch = true;
    setTimeout(() => (copiedPatch = false), 2000);
  }
</script>

<main class="shell">
  <header class="topbar">
    <div class="brand-row">
      <div class="brand">
        <span class="logo-dot"></span>
        <h1>Research Bench</h1>
      </div>

      {#if indexData}
        <select
          class="workspace-select"
          aria-label="Pilih Workspace Riset"
          value={activeWorkspaceId}
          onchange={(e) => loadWorkspace((e.target as HTMLSelectElement).value)}
        >
          {#each indexData.workspaces as ws (ws.id)}
            <option value={ws.id}>{ws.title}</option>
          {/each}
        </select>
      {/if}
    </div>

    {#if indexData}
      {@const currentWs = indexData.workspaces.find((w) => w.id === activeWorkspaceId)}
      {#if currentWs}
        <p class="subtitle">{currentWs.subtitle}</p>
      {/if}
    {/if}
  </header>

  <section class="toolbar">
    <div class="search-box">
      <Search size={16} class="search-icon" />
      <input
        type="text"
        placeholder="Cari kandidat atau tag..."
        bind:value={searchQuery}
      />
    </div>

    <div class="controls-row">
      <div class="view-switcher">
        <button
          class="pill-btn"
          class:active={viewMode === 'list'}
          onclick={() => setViewMode('list')}
        >
          <List size={15} /> Ranked
        </button>
        <button
          class="pill-btn"
          class:active={viewMode === 'quadrant'}
          onclick={() => setViewMode('quadrant')}
        >
          <ScatterChart size={15} /> Quadrant
        </button>
        <button
          class="pill-btn"
          class:active={viewMode === 'compare'}
          onclick={() => setViewMode('compare')}
        >
          <Columns3 size={15} /> Compare ({compareIds.length})
        </button>
      </div>

      <div class="filter-pills">
        <select
          class="pill-select"
          aria-label="Urutkan berdasarkan"
          bind:value={sortMode}
        >
          <option value="newest">Urut: Terbaru</option>
          <option value="fit_score">Urut: Skor Fit</option>
          <option value="confidence">Urut: Bukti Tertinggi</option>
        </select>
        <select
          class="pill-select"
          aria-label="Filter status"
          bind:value={statusFilter}
        >
          <option value="all">Status: Semua</option>
          <option value="active_only">Tanpa Rejected</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="candidate">Candidate</option>
          <option value="rejected">Rejected</option>
        </select>
        <button
          class="pill-btn"
          class:active={highConfidenceOnly}
          onclick={() => (highConfidenceOnly = !highConfidenceOnly)}
        >
          Bukti ≥ 70%
        </button>
        <button
          class="pill-btn"
          class:active={showWeights}
          onclick={() => (showWeights = !showWeights)}
        >
          <SlidersHorizontal size={15} /> Prioritas
        </button>
        {#if hasLocalChanges}
          <button class="pill-btn active" onclick={copyTriagePatch}>
            {#if copiedPatch}
              <Check size={15} /> Tersalin
            {:else}
              <Copy size={15} /> Copy Triage Patch
            {/if}
          </button>
        {/if}
      </div>
    </div>

    {#if showWeights && schema}
      <div class="weights-panel">
        <div class="weights-head">
          <span>Sesuaikan Bobot Prioritas (Real-Time)</span>
          <button class="reset-link" onclick={resetWeights}>Reset default</button>
        </div>
        <div class="sliders-grid">
          {#each schema.dimensions as dim (dim.key)}
            <label class="slider-item">
              <div class="slider-label">
                <span>{dim.label}</span>
                <strong>{Math.round((weightOverrides[dim.key] ?? dim.weight) * 100)}%</strong>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={weightOverrides[dim.key] ?? dim.weight}
                oninput={(e) =>
                  handleWeightChange(dim.key, parseFloat((e.target as HTMLInputElement).value))}
              />
            </label>
          {/each}
        </div>
      </div>
    {/if}
  </section>

  <section class="content">
    {#if loading}
      <div class="state-box">Memuat data riset...</div>
    {:else if loadError}
      <div class="state-box error">{loadError}</div>
    {:else if schema}
      {#if viewMode === 'list'}
        <RankedList
          items={filteredItems}
          {schema}
          {selectedId}
          {compareIds}
          {localStatuses}
          onSelect={openItemDrawer}
          onToggleCompare={toggleCompare}
        />
      {:else if viewMode === 'quadrant'}
        <QuadrantView
          items={filteredItems}
          {selectedId}
          onSelect={openItemDrawer}
        />
      {:else}
        <CompareView
          items={compareItems}
          {schema}
          onSelect={openItemDrawer}
          onClearCompare={() => (compareIds = [])}
        />
      {/if}
    {/if}
  </section>
</main>

{#if schema}
  <DetailDrawer
    scored={selectedScored}
    {schema}
    localStatus={selectedScored ? localStatuses[selectedScored.item.id] : undefined}
    onClose={closeItemDrawerFromUI}
    onSetStatus={handleSetStatus}
  />
{/if}

<style>
  .shell {
    max-width: 980px;
    margin: 0 auto;
    padding: 24px 18px 64px;
  }

  .topbar {
    margin-bottom: 20px;
  }

  .brand-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .logo-dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--accent-blue);
  }

  h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .workspace-select,
  .pill-select {
    padding: 8px 14px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border-hairline);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    min-height: 36px;
  }

  .subtitle {
    margin: 6px 0 0;
    font-size: 14px;
    color: var(--text-secondary);
  }

  .toolbar {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 18px;
  }

  .search-box {
    position: relative;
    display: flex;
    align-items: center;
  }

  :global(.search-icon) {
    position: absolute;
    left: 14px;
    color: var(--text-muted);
    pointer-events: none;
  }

  .search-box input {
    width: 100%;
    padding: 10px 14px 10px 40px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border-hairline);
    background: var(--bg-surface);
    font-size: 14px;
    color: var(--text-primary);
    outline: none;
  }

  .search-box input:focus {
    border-color: var(--accent-blue);
    box-shadow: 0 0 0 2px var(--accent-blue-bg);
  }

  .controls-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
  }

  .view-switcher,
  .filter-pills {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .weights-panel {
    background: var(--bg-surface);
    border: 1px solid var(--border-hairline);
    border-radius: var(--radius-md);
    padding: 16px 18px;
  }

  .weights-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 12px;
  }

  .reset-link {
    background: none;
    border: none;
    color: var(--accent-blue);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
  }

  .sliders-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 14px;
  }

  .slider-item {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    color: var(--text-secondary);
  }

  .slider-label {
    display: flex;
    justify-content: space-between;
  }

  .slider-item input[type='range'] {
    accent-color: var(--accent-blue);
    cursor: pointer;
  }

  .state-box {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
    padding: 40px 20px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 14px;
  }

  .state-box.error {
    color: var(--bad-fg);
    border-color: var(--bad-bg);
  }
</style>
