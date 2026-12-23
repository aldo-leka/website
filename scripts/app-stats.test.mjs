import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { combined, countryRows, daysBehind, flag, parseDownloads, toStats } from '../lib/app-stats.ts';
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
  assert.equal(flag('NL'), '/flags/nl.svg');
  assert.equal(flag('ZZ'), null);
  for (const code of Object.keys(countryDots)) assert.ok(existsSync(new URL(`../public${flag(code)}`, import.meta.url)), code);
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
  const out = execFileSync('python3', ['-I', new URL('../ops/app-downloads.py', import.meta.url).pathname, '--sales-dir', dir], { encoding: 'utf8' });
  assert.doesNotMatch(out, /proceeds|0\.99|EUR/i);
  const data = parseDownloads(JSON.parse(out));
  assert.ok(data, 'the website accepts what the exporter writes');
  assert.equal(data.appStore.total, 6);
  assert.equal(data.appStore.firstDay, '2026-12-01');
  assert.equal(data.appStore.dataThrough, '2026-12-03');
  assert.deepEqual(data.appStore.countries, [{ code: 'NL', count: 3 }, { code: 'DE', count: 2 }, { code: 'US', count: 1 }]);
  assert.deepEqual(data.appStore.days.slice(-3).map(d => d.count), [4, 2, 0]);
});

const both = JSON.parse(readFileSync(new URL('./fixtures/armrest-downloads.both.sample.json', import.meta.url), 'utf8'));
const extra = new URL('../ops/app-stats-extra.py', import.meta.url).pathname;

test('Google Play and active devices parse; both stores add up on the page', () => {
  const data = parseDownloads(both);
  assert.ok(data);
  assert.equal(data.googlePlay.total, 12);
  assert.deepEqual(data.activeDevices.appStore, { count: 31, period: 'month', start: '2026-11-01', end: '2026-11-30' });
  assert.deepEqual(data.activeDevices.googlePlay, { count: 10, date: '2026-11-30' });
  const all = combined(data.appStore, data.googlePlay);
  assert.equal(all.total, 72);
  assert.equal(all.countries.reduce((sum, c) => sum + c.count, 0), 72);
  assert.equal(all.days.length, 30);
  assert.equal(all.dataThrough, '2026-12-02');
  assert.equal(all.days.reduce((sum, d) => sum + d.count, 0), all.last30);
  assert.equal(all.last30, data.appStore.last30 + 12);
  assert.equal(all.firstDay, '2026-11-01');
  assert.equal(combined(data.appStore, null), data.appStore);
  // An App Store-only file still works and shows "on their way" for the rest.
  assert.deepEqual(parseDownloads(sample).activeDevices, { appStore: null, googlePlay: null });
});
test('a broken Google part or active figure is dropped, never shown, and never hides the App Store', () => {
  const broken = structuredClone(both);
  broken.stores.googlePlay.total = 13;
  broken.activeDevices.appStore.period = 'year';
  broken.activeDevices.googlePlay.count = -1;
  const data = parseDownloads(broken);
  assert.equal(data.appStore.total, 60);
  assert.equal(data.googlePlay, null);
  assert.deepEqual(data.activeDevices, { appStore: null, googlePlay: null });
});
test('each part goes quiet on its own when its job stops', () => {
  const data = parseDownloads(both);
  const at = day => toStats(data, new Date(`${day}T12:00:00Z`));
  assert.ok(at('2026-12-10').googlePlay && at('2026-12-10').activeDevices.appStore);
  const late = at('2026-12-16');                       // App Store 14 days behind: still shown; Google 15: hidden
  assert.equal(late.status, 'ready');
  assert.equal(late.googlePlay, null);
  assert.equal(late.activeDevices.googlePlay, null);
  assert.ok(late.activeDevices.appStore);              // Apple's monthly figure lives ~45 days
  const doc = structuredClone(both);
  doc.stores.appStore.dataThrough = '2027-01-20';
  doc.stores.appStore.days = doc.stores.appStore.days.map((d, i) => ({ ...d, date: new Date(Date.parse('2026-12-22') + i * 86_400_000).toISOString().slice(0, 10) }));
  assert.equal(toStats(parseDownloads(doc), new Date('2027-01-21T12:00:00Z')).activeDevices.appStore, null);
});
test('the extra exporter counts Google Play first-time installs from UTF-16 reports and sums Apple unique devices', () => {
  const dir = mkdtempSync(join(tmpdir(), 'armrest-play-'));
  const utf16 = text => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, 'utf16le')]);
  const cHead = 'Date,Package Name,Country,Daily Device Installs,Daily Device Uninstalls,Daily Device Upgrades,Total User Installs,Daily User Installs,Daily User Uninstalls,Active Device Installs,Install events,Update events,Uninstall events';
  const cRow = (d, c, users, devices = 9) => `${d},com.aldoleka.armrest,${c},${devices},0,7,0,${users},0,5,1,1,0`;
  writeFileSync(join(dir, 'c1.csv'), utf16([cHead, cRow('2026-12-07', 'NL', 2), cRow('2026-12-07', 'AL', 1), cRow('2026-12-08', 'NL', 1), cRow('2026-12-08', '', 1), cRow('2026-12-08', 'XX9', 0)].join('\n')));
  const oHead = 'Date,Package Name,Daily Device Installs,Daily Device Uninstalls,Daily Device Upgrades,Total User Installs,Daily User Installs,Daily User Uninstalls,Active Device Installs,Install events,Update events,Uninstall events';
  writeFileSync(join(dir, 'o1.csv'), utf16([oHead, '2026-12-07,com.aldoleka.armrest,9,0,0,0,3,0,3,1,0,0', '2026-12-08,com.aldoleka.armrest,9,0,0,0,2,0,7,1,0,0'].join('\n')));
  const tsv = ['Date\tApp Name\tApp Apple Identifier\tApp Version\tDevice\tSessions\tUnique Devices',
    '2026-11-01\tArmrest\t6827177752\t1.0.8\tiPhone\t40\t12', '2026-11-01\tArmrest\t6827177752\t1.0.8\tiPad\t9\t3', '2026-11-01\tOther\t6814605499\t1.0\tiPhone\t9\t50'].join('\n');
  writeFileSync(join(dir, 's.tsv'), tsv);
  const py = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("x", ${JSON.stringify(extra)}); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
d = sys.argv[1]
store, active = m.play_store([open(d + "/c1.csv", "rb").read()], [open(d + "/o1.csv", "rb").read()])
print(json.dumps({"store": store, "active": active, "month": m.apple_active(open(d + "/s.tsv").read(), "MONTHLY"), "week": m.apple_active(open(d + "/s.tsv").read(), "WEEKLY"), "none": m.apple_active("Date\\tApp Apple Identifier\\tUnique Devices\\n", "MONTHLY")}))`;
  const out = JSON.parse(execFileSync('python3', ['-I', '-c', py, dir], { encoding: 'utf8' }));
  assert.equal(out.store.total, 5);
  assert.deepEqual(out.store.countries, [{ code: 'NL', count: 3 }, { code: 'AL', count: 1 }, { code: 'ZZ', count: 1 }]);
  assert.equal(out.store.dataThrough, '2026-12-08');
  assert.equal(out.store.firstDay, '2026-12-07');
  assert.deepEqual(out.active, { count: 7, date: '2026-12-08' });
  assert.deepEqual(out.month, { count: 15, period: 'month', start: '2026-11-01', end: '2026-11-30' });
  assert.deepEqual(out.week, { count: 15, period: 'week', start: '2026-11-01', end: '2026-11-07' });
  assert.equal(out.none, null);
  const doc = structuredClone(sample);
  doc.stores.googlePlay = out.store;
  doc.activeDevices = { appStore: out.month, googlePlay: out.active };
  assert.ok(parseDownloads(doc).googlePlay, 'the website accepts what the extra exporter writes');
});

const edgar = JSON.parse(readFileSync(new URL('./fixtures/app-downloads.edgar.sample.json', import.meta.url), 'utf8'));
const edgarEarly = JSON.parse(readFileSync(new URL('./fixtures/app-downloads.edgar-early.sample.json', import.meta.url), 'utf8'));

test('Chrome Web Store numbers parse, stay apart from downloads, and go quiet on their own', () => {
  const data = parseDownloads(edgar);
  assert.equal(data.chrome.installs.total, 12);
  assert.deepEqual(data.chrome.users, { count: 9, date: '2026-12-02', rounded: false, source: 'api' });
  // Mobile-only combined stays 12; including Chrome from_webstore installs sums all three while keeping countries mobile-only.
  assert.equal(combined(data.appStore, data.googlePlay).total, 12);
  const withChrome = combined(data.appStore, data.googlePlay, data.chrome.installs);
  assert.equal(withChrome.total, 24);
  assert.deepEqual(withChrome.countries, combined(data.appStore, data.googlePlay).countries);
  const early = parseDownloads(edgarEarly);
  assert.equal(early.chrome.installs, null);
  assert.equal(early.chrome.users.source, 'page');
  assert.equal(early.googlePlay, null);
  const bad = structuredClone(edgarEarly);
  bad.stores.chromeWebStore.users.source = 'guess';
  assert.equal(parseDownloads(bad).chrome, null, 'an unlabelled users figure is not shown');
  assert.ok(parseDownloads(bad).appStore, 'and it never hides the App Store part');
  assert.equal(toStats(early, new Date('2026-12-10T12:00:00Z')).chrome.users.count, 1);
  assert.equal(toStats(early, new Date('2026-12-17T12:00:00Z')).status, 'missing');
  const appleLater = structuredClone(edgarEarly);
  appleLater.stores.appStore.dataThrough = '2026-12-20';
  appleLater.stores.appStore.days = appleLater.stores.appStore.days.map((d, i) => ({ ...d, date: new Date(Date.parse('2026-11-21') + i * 86_400_000).toISOString().slice(0, 10) }));
  assert.equal(toStats(parseDownloads(appleLater), new Date('2026-12-21T12:00:00Z')).chrome, null, 'a 19-day-old Chrome figure is hidden');
});

test('the extra exporter reads Chrome API rows and the public page count', () => {
  const py = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("x", ${JSON.stringify(extra)}); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
d = lambda day: {"year": 2026, "month": 12, "day": day}
rows = [{"date": d(7), "metricValues": [{"metric": "installs", "value": "3"}, {"metric": "users-7d", "value": "2"}]},
        {"date": d(8), "metricValues": [{"metric": "installs", "value": "1"}, {"metric": "users-7d", "value": "4"}]}]
by_country = [{"date": d(7), "dimensionValues": ["NL"], "metricValues": [{"metric": "installs", "value": "2"}]},
              {"date": d(8), "dimensionValues": ["US"], "metricValues": [{"metric": "installs", "value": "1"}]}]
store, users = m.chrome_store(rows, by_country)
page = '<h1 class="a">Edgar Reader</h1><div><span class="MH16jb">1,000+</span><span class="OPaHCf">users</span></div>'
print(json.dumps({"store": store, "users": users, "page": m.chrome_page_users(page), "one": m.chrome_page_users('<span>1</span><span x="y">user</span>'), "none": m.chrome_page_users("<p>no count</p>")}))`;
  const out = JSON.parse(execFileSync('python3', ['-I', '-c', py], { encoding: 'utf8' }));
  assert.equal(out.store.total, 4);
  assert.deepEqual(out.store.countries, [{ code: 'NL', count: 2 }, { code: 'US', count: 1 }, { code: 'ZZ', count: 1 }]);
  assert.deepEqual(out.users, { count: 4, date: '2026-12-08' });
  assert.deepEqual(out.page, [1000, true]);
  assert.deepEqual(out.one, [1, false]);
  assert.equal(out.none, null);
  const doc = structuredClone(edgarEarly);
  doc.stores.chromeWebStore = { installs: out.store, users: { ...out.users, rounded: false, source: 'api' } };
  assert.equal(parseDownloads(doc).chrome.installs.total, 4, 'the website accepts what the exporter writes');
});

test('the downloads exporter names the app it counts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-sales-'));
  const head = ['Provider', 'SKU', 'Product Type Identifier', 'Units', 'Developer Proceeds', 'Country Code', 'Currency of Proceeds', 'Apple Identifier'].join('\t');
  writeFileSync(join(dir, '2026-12-06.tsv'), [head, ['APPLE', 'rounds', '1', '2', '0', 'NL', 'EUR', '6814609737'].join('\t'), ['APPLE', 'armrest', '1', '5', '0', 'US', 'USD', '6827177752'].join('\t')].join('\n'));
  const out = JSON.parse(execFileSync('python3', ['-I', new URL('../ops/app-downloads.py', import.meta.url).pathname, '--sales-dir', dir, '--app-id', '6814609737', '--name', 'Steady Rounds'], { encoding: 'utf8' }));
  assert.equal(out.app, 'Steady Rounds');
  assert.equal(out.stores.appStore.total, 2);
  assert.deepEqual(out.stores.appStore.countries, [{ code: 'NL', count: 2 }]);
});
