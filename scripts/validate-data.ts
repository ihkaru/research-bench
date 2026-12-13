import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ResearchItem, WorkspaceIndex, WorkspaceSchema } from '../src/lib/engine/types';

const DATA_DIR = join(process.cwd(), 'public', 'data');

function fail(msg: string): never {
  console.error(`VALIDATION ERROR: ${msg}`);
  process.exit(1);
}

function validate() {
  const indexPath = join(DATA_DIR, 'workspaces.json');
  if (!existsSync(indexPath)) fail('Missing public/data/workspaces.json');

  const index = JSON.parse(readFileSync(indexPath, 'utf8')) as WorkspaceIndex;
  if (!index.default_workspace || !Array.isArray(index.workspaces) || index.workspaces.length === 0) {
    fail('workspaces.json must define default_workspace and non-empty workspaces array');
  }

  let totalItems = 0;

  for (const ws of index.workspaces) {
    const wsDir = join(DATA_DIR, 'workspaces', ws.id);
    const schemaPath = join(wsDir, 'schema.json');
    const itemsPath = join(wsDir, 'items.jsonl');

    if (!existsSync(schemaPath)) fail(`Missing schema.json for workspace "${ws.id}"`);
    if (!existsSync(itemsPath)) fail(`Missing items.jsonl for workspace "${ws.id}"`);

    const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as WorkspaceSchema;
    if (schema.workspace_id !== ws.id) {
      fail(`schema.json workspace_id "${schema.workspace_id}" mismatches "${ws.id}"`);
    }
    if (!Array.isArray(schema.dimensions) || schema.dimensions.length === 0) {
      fail(`Workspace "${ws.id}" schema must have at least 1 dimension`);
    }

    const lines = readFileSync(itemsPath, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('//'));

    const seenIds = new Set<string>();

    lines.forEach((line, idx) => {
      const item = JSON.parse(line) as ResearchItem;
      const loc = `${ws.id}/items.jsonl:${idx + 1}`;

      if (!item.id || seenIds.has(item.id)) fail(`${loc} duplicate or missing id "${item.id}"`);
      seenIds.add(item.id);

      if (!item.title) fail(`${loc} missing title`);
      if (typeof item.confidence !== 'number' || item.confidence < 0 || item.confidence > 1) {
        fail(`${loc} confidence must be between 0 and 1`);
      }

      for (const dim of schema.dimensions) {
        const val = item.metrics[dim.key];
        if (val === undefined) fail(`${loc} missing metric "${dim.key}"`);
        if (dim.type === 'currency_range_idr') {
          if (typeof val !== 'object' || val === null || typeof val.p50 !== 'number') {
            fail(`${loc} metric "${dim.key}" must be {p25, p50, p75}`);
          }
        } else if (typeof val !== 'number') {
          fail(`${loc} metric "${dim.key}" must be a number`);
        }
      }

      for (const ev of item.evidence ?? []) {
        if (!ev.url.startsWith('https://')) {
          fail(`${loc} evidence url must start with https:// (got "${ev.url}")`);
        }
      }

      if (item.steps !== undefined) {
        if (!Array.isArray(item.steps)) fail(`${loc} steps must be an array`);
        for (const st of item.steps) {
          if (!st.phase || !st.title || !st.detail) {
            fail(`${loc} each step requires phase, title, and detail`);
          }
        }
      }

      totalItems++;
    });
  }

  console.log(
    `Validated ${index.workspaces.length} workspaces and ${totalItems} items successfully.`
  );
}

validate();
