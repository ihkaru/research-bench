import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ResearchItem, WorkspaceIndex } from '../src/lib/engine/types';

const DATA_DIR = join(process.cwd(), 'public', 'data');
const targetWs = process.argv[2];

function extractThreadCode(url: string): string | null {
  const m = url.match(/\/post\/([A-Za-z0-9_-]+)/);
  return m ? m[1] : null;
}

const indexPath = join(DATA_DIR, 'workspaces.json');
const index = JSON.parse(readFileSync(indexPath, 'utf8')) as WorkspaceIndex;
const workspaces = targetWs ? index.workspaces.filter((w) => w.id === targetWs) : index.workspaces;

const seenUrls = new Set<string>();
const seenCodes = new Set<string>();

for (const ws of workspaces) {
  const itemsPath = join(DATA_DIR, 'workspaces', ws.id, 'items.jsonl');
  if (!existsSync(itemsPath)) continue;

  const lines = readFileSync(itemsPath, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'));

  for (const line of lines) {
    const item = JSON.parse(line) as ResearchItem;
    for (const ev of item.evidence ?? []) {
      seenUrls.add(ev.url);
      const code = extractThreadCode(ev.url);
      if (code) seenCodes.add(code);
    }
  }
}

console.log(
  JSON.stringify(
    {
      workspace: targetWs ?? 'all',
      seen_count: seenUrls.size,
      codes: [...seenCodes].sort(),
      urls: [...seenUrls].sort()
    },
    null,
    2
  )
);
