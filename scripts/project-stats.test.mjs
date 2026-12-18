import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { noProjectStats, parseProjectStats } from '../lib/project-stats.ts';

test('the cards read only whole, non-negative counts', () => {
  const file = { version: 1, updatedAt: '2026-12-18T07:20:00+00:00',
    rogersDeepValue: { subscribers: 63, asOf: '2026-12-18' }, dineMio: { customers: 3 }, ringBrio: { customers: 0 } };
  assert.deepEqual(parseProjectStats(file), { rdvSubscribers: 63, dineMioCustomers: 3, ringBrioCustomers: 0 });
  // A zero stays a zero (RingBrio has no paying customer yet); a missing or broken number shows nothing.
  assert.deepEqual(parseProjectStats({ ...file, dineMio: { customers: -1 }, ringBrio: { customers: 1.5 } }),
    { rdvSubscribers: 63, dineMioCustomers: null, ringBrioCustomers: null });
  assert.deepEqual(parseProjectStats({ ...file, rogersDeepValue: { subscribers: '63' }, dineMio: null, ringBrio: [] }),
    { rdvSubscribers: null, dineMioCustomers: null, ringBrioCustomers: null });
  for (const raw of [null, [], 'x', { ...file, version: 2 }, {}]) assert.deepEqual(parseProjectStats(raw), noProjectStats);
});

test('the daily job takes the newest Substack funnel line across the RDV copies and skips broken lines', () => {
  const dir = mkdtempSync(join(tmpdir(), 'card-stats-'));
  const line = (date, at, total) => JSON.stringify({ date, at, total, free: total, paid: 0, sources: { by_source: {} } });
  for (const [copy, lines] of [
    ['rdv', [line('2026-12-15', '2026-12-15T06:40:56+01:00', 64)]],
    ['rdv-desk', [line('2026-12-17', '2026-12-17T06:40:00+01:00', 62), line('2026-12-18', '2026-12-18T06:40:33+01:00', 63), '{broken']],
    ['rdv-review', ['not json at all']],
  ]) {
    mkdirSync(join(dir, copy, 'data', 'funnel'), { recursive: true });
    writeFileSync(join(dir, copy, 'data', 'funnel', 'substack.jsonl'), lines.join('\n') + '\n');
  }
  const script = new URL('../ops/card-stats.py', import.meta.url).pathname;
  const code = `import importlib.util, sys
spec = importlib.util.spec_from_file_location("card_stats", sys.argv[1]); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
print(m.rdv_subscribers())`;
  const out = execFileSync('python3', ['-I', '-B', '-c', code, script], {
    env: { ...process.env, CARD_STATS_RDV_GLOB: join(dir, 'rdv*', 'data', 'funnel', 'substack.jsonl') } }).toString().trim();
  assert.equal(out, "(63, '2026-12-18')");
});
