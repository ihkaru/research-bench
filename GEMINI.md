# Research Bench — Architecture & Operating Rules

## Overview
**Research Bench** is a domain-agnostic, schema-driven objective benchmarking and decision platform.
It separates **data harvesting** (done via AI agents and CLI tools, committed via `git push`) from **visualization & scoring** (100% static client-side web app deployed on GitHub Pages / Cloudflare Pages).

## Core Principles
1. **Zero-CRUD UI (`git push` Only)**: All canonical data changes happen in `data/` via Git commits. Browser state (`localStorage`) is strictly for ephemeral triage (shortlist/reject scratchpad and custom weight sliders) with a "Copy Triage Patch" export for agents.
2. **Schema-Driven & Domain-Agnostic**: Never hardcode domain fields (like "modal" or "cuan") into UI components. Every research topic lives in `data/workspaces/<workspace-id>/` with its own `schema.json` and `items.jsonl`.
3. **Calm Google-Style UX (Progressive Disclosure)**:
   - Level 1: Ranked List (max 4–5 data points per row).
   - Level 2: Side-Sheet Drawer (4-pillar breakdown & metrics).
   - Level 3: Evidence & Notes tabs inside the drawer.
4. **Evidence-First Benchmarking**: Every claim must be backed by structured `evidence` links with `stance` (`claim` | `reality_check` | `warning`) and `confidence` score (0.0–1.0).

## Directory Structure
- `data/workspaces.json`: Index of available research workspaces.
- `data/workspaces/<id>/schema.json`: Dimension definitions (`type`, `polarity`, `group`, `weight`, `unit`).
- `data/workspaces/<id>/items.jsonl`: Line-delimited JSON records conforming to `schema.json`.
- `src/lib/engine/`: Pure TypeScript scoring, normalization, and schema validation logic.
- `src/lib/components/`: Reusable, schema-driven Svelte 5 UI components.
- `scripts/validate-data.ts`: Deterministic CLI validator executed on every CI push.

## Verification Commands
```bash
bun run validate   # Validate all workspaces, schemas, and JSONL items
bun run check      # Svelte & TypeScript typechecking
bun test           # Unit tests for scoring & normalization engine
bun run build      # Static production build to dist/
bun run gauntlet   # Run all checks in sequence
```
