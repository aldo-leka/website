import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countryRows, daysBehind, flag, parseDownloads, toStats } from '../lib/armrest-stats.ts';
import { countryDots } from '../lib/world-dots.ts';

const sample = JSON.parse(readFileSync(new URL('./fixtures/armrest-downloads.sample.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(sample);

test('the sample file parses and every number adds up', () => {
  const data = parseDownloads(sample);
  assert.ok(data);
  assert.equal(data.appStore.total, 60);
  assert.equal(data.appStore.days.length, 30);
  assert.equal(data.googlePlay, null);
});
test('a file that does not add up, or carries bad values, is refused rather than shown', () => {
  const cases = [
    doc => { doc.stores.appStore.total = 61; },
    doc => { doc.stores.appStore.last30 = 70; },
    doc => { doc.stores.appStore.days[0].count = -1; },
    doc => { doc.stores.appStore.countries[0].code = 'usa'; },
    doc => { doc.stores.appStore.countries[0].count = 1.5; },
    doc => { doc.stores.appStore.dataThrough = '2026-02-30'; },
    doc => { doc.version = 2; },
    doc => { delete doc.stores.appStore; },
  ];
  for (const change of cases) {
    const doc = copy();
    change(doc);
    assert.equal(parseDownloads(doc), null);
  }
  assert.equal(parseDownloads(null), null);
  assert.equal(parseDownloads('{}'), null);
});
test('fresh numbers say updated daily; late ones keep their date; old ones wait', () => {
  const data = parseDownloads(sample);
  assert.equal(daysBehind('2026-12-02', new Date('2026-12-04T09:00:00Z')), 2);
  assert.deepEqual([4, 5, 14, 15].map(days => {
    const stats = toStats(data, new Date(Date.parse('2026-12-02T12:00:00Z') + days * 86_400_000));
    return stats.status === 'ready' ? (stats.fresh ? 'fresh' : 'late') : stats.status;
  }), ['fresh', 'late', 'late', 'missing']);
  assert.deepEqual(toStats(null), { status: 'missing' });
});
test('the country list keeps the top seven and folds the rest without losing any', () => {
  const rows = countryRows(parseDownloads(sample).appStore.countries);
  assert.equal(rows.length, 8);
  assert.equal(rows[0].label, 'United States');
  assert.equal(rows.at(-1).label, '2 more countries');
  assert.equal(rows.reduce((sum, row) => sum + row.count, 0), 60);
  assert.equal(countryRows([{ code: 'ZZ', count: 3 }])[0].label, 'Unknown');
  assert.deepEqual(countryRows([]), []);
  assert.equal(flag('NL'), '🇳🇱');
});
test('the map has a place for every country Armrest is downloaded in, small ones included', () => {
  for (const code of ['US', 'RU', 'GB', 'FR', 'NO', 'NL', 'SG', 'HK', 'BH', 'MT', 'AL', 'XK', 'QA', 'DE']) assert.ok(countryDots[code], code);
});
test('the exporter counts only first-time downloads of Armrest and never publishes money', () => {
  const dir = mkdtempSync(join(tmpdir(), 'armrest-sales-'));
  const header = ['Provider', 'SKU', 'Product Type Identifier', 'Units', 'Developer Proceeds', 'Country Code', 'Currency of Proceeds', 'Apple Identifier'];
  const row = (type, units, country, app = '6827177752') => ['APPLE', 'armrest', type, units, '0.99', country, 'EUR', app].join('\t');
  writeFileSync(join(dir, '2026-12-01.tsv'), [header.join('\t'), row('1F', 3, 'NL'), row('7F', 9, 'NL'), row('3F', 4, 'US'), row('1T', 1, 'US')].join('\n'));
  writeFileSync(join(dir, '2026-12-02.tsv'), [header.join('\t'), row('1F', 2, 'DE'), row('1F', 50, 'US', '6814605499'), row('IA1', 5, 'NL')].join('\n'));
  writeFileSync(join(dir, '2026-12-03.tsv'), '');
  writeFileSync(join(dir, 'notes.txt'), 'ignored');
  const out = execFileSync('python3', ['-I', new URL('../ops/armrest-downloads.py', import.meta.url).pathname, '--sales-dir', dir], { encoding: 'utf8' });
  assert.doesNotMatch(out, /proceeds|0\.99|EUR/i);
  const data = parseDownloads(JSON.parse(out));
  assert.ok(data, 'the website accepts what the exporter writes');
  assert.equal(data.appStore.total, 6);
  assert.equal(data.appStore.firstDay, '2026-12-01');
  assert.equal(data.appStore.dataThrough, '2026-12-03');
  assert.deepEqual(data.appStore.countries, [{ code: 'NL', count: 3 }, { code: 'DE', count: 2 }, { code: 'US', count: 1 }]);
  assert.deepEqual(data.appStore.days.slice(-3).map(d => d.count), [4, 2, 0]);
});
