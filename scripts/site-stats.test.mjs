import test from 'node:test';
import assert from 'node:assert/strict';
import { chartPoints, count, dailyCounts, dateRange, emptyStats, entrySource, latestCountries, publicSource, ranked, sourceHost, sourceReferrer } from '../lib/site-stats.ts';

test('UTC windows and all-time include the right days across a leap year', () => {
  const now = new Date('2024-03-02T01:00:00+02:00');
  assert.deepEqual(dateRange(7, now), { start: '2024-02-24', end: '2024-03-02' });
  assert.deepEqual(dateRange('all', now, '2024-02-01'), { start: '2024-02-01', end: '2024-03-02' });
});
test('fixed windows include today and retain their exact length across month and year boundaries', () => {
  const cases = [
    { now: '2024-03-01T23:59:59Z', today: '2024-03-01', end: '2024-03-02', starts: ['2024-02-24', '2024-02-01', '2023-12-03'] },
    { now: '2024-12-31T23:30:00-02:00', today: '2025-01-01', end: '2025-01-02', starts: ['2024-12-26', '2024-12-03', '2024-10-04'] },
  ];
  for (const { now, today, end, starts } of cases) {
    for (const [index, period] of [7, 30, 90].entries()) {
      const range = dateRange(period, new Date(now));
      assert.deepEqual(range, { start: starts[index], end });
      const days = dailyCounts([], range.start, range.end);
      assert.equal(days.length, period);
      assert.equal(days.at(-1).date, today);
    }
  }
});
test('visits recorded on the first tracking day appear in every period', () => {
  const now = new Date('2026-10-02T12:00:00Z');
  const raw = [{ day: '2026-10-02', daily: 2 }, { day: '2026-10-03', daily: 99 }];
  for (const period of [7, 30, 90, 'all']) {
    const range = dateRange(period, now, '2026-10-02');
    const days = dailyCounts(raw, range.start, range.end);
    assert.equal(days.at(-1).date, '2026-10-02');
    assert.equal(days.at(-1).count, 2);
    assert.equal(days.reduce((sum, day) => sum + day.count, 0), 2);
  }
});
test('unconfigured and failed counts are unknown, not zero', () => {
  for (const status of ['not-configured', 'unavailable']) {
    const stats = emptyStats('all', status);
    assert.equal(stats.visits, null);
    assert.equal(stats.totalVisits, null);
    assert.deepEqual(stats.days, []);
  }
});
test('referring sites show as a readable name or their own domain, never a path, query or credentials', () => {
  assert.equal(publicSource('https://www.google.com/search?q=private'), 'Google');
  assert.equal(publicSource('https://www.google.de/'), 'Google');
  assert.equal(publicSource('google.co.uk'), 'Google');
  assert.equal(publicSource('https://m.linkedin.com/in/private-person'), 'LinkedIn');
  assert.equal(publicSource('l.facebook.com'), 'Facebook');
  assert.equal(publicSource('rogersdeepvalue.substack.com'), 'Substack');
  assert.equal(publicSource('gemini.google.com'), 'Gemini');
  assert.equal(publicSource('android-app://com.google.android.gm/'), 'Gmail');
  assert.equal(publicSource('https://private.example/invite?secret=abc'), 'private.example');
  assert.equal(publicSource('https://Blog.Example.ORG:8443/post'), 'blog.example.org');
  assert.equal(publicSource('news.ycombinator.com'), 'Hacker News');
  assert.equal(publicSource('https://google.com.attacker.test/private'), 'google.com.attacker.test');
  for (const raw of ['https://google.com@attacker.test/', '<script>alert(1)</script>', 'https://192.168.1.5/admin', 'secret-link',
    'Other', 'other.invalid', 'Other sources', '%E0%A4%A']) {
    assert.equal(publicSource(raw), 'Unknown');
  }
  for (const raw of ['', null, 'Direct', 'Direct / unknown', 'Direct%20/%20unknown', 'https://aldoleka.com/stats', 'www.aldo.al']) {
    assert.equal(publicSource(raw), 'Direct');
  }
  for (const raw of ['https%3A%2F%2Fwww.google.com%2Fsearch%3Fq%3Dprivate']) assert.equal(publicSource(raw), 'Google');
  assert.equal(publicSource('https%3A%2F%2Fprivate.example%2Finvite%3Fsecret%3Dabc'), 'private.example');
});
test('the page sends only the referring site\'s domain', () => {
  assert.equal(entrySource(''), 'Direct');
  assert.equal(entrySource('https://www.aldoleka.com/armrest'), 'Direct');
  assert.equal(entrySource('https://aldo.al/'), 'Direct');
  assert.equal(entrySource('https://news.ycombinator.com/item?id=123'), 'news.ycombinator.com');
  assert.equal(entrySource('https://www.google.nl/'), 'google.nl');
  assert.equal(entrySource('android-app://com.google.android.gm/'), 'com.google.android.gm');
  assert.equal(entrySource('https://10.0.0.1/private'), 'Other');
  assert.equal(sourceHost('https://user:pw@example.com/'), null);
  assert.equal(sourceHost('https://' + 'a'.repeat(64) + '.com/'), null);
});
test('countries are named even with one or two visits and only unknown codes are grouped', () => {
  const result = ranked([{ id: 'NL', name: 'private text', count: 2 }, { id: 'AL', count: 1 }, { id: 'XX', name: 'fake place', count: 2 }, { id: 'ZZ', count: 1 }], 'countries');
  assert.deepEqual(result.rows, [{ label: 'Unknown', count: 3 }, { label: 'Netherlands', count: 2, code: 'NL' }, { label: 'Albania', count: 1, code: 'AL' }]);
  assert.equal(result.countryCount, 2);
});
test('all named countries remain ranked without a top-five cutoff', () => {
  const many = ranked(['NL','US','GB','DE','FR','AL','IT'].map((id, i) => ({ id, count: 10 + i })), 'countries');
  assert.deepEqual(many.rows, [
    { label: 'Italy', count: 16, code: 'IT' }, { label: 'Albania', count: 15, code: 'AL' },
    { label: 'France', count: 14, code: 'FR' }, { label: 'Germany', count: 13, code: 'DE' },
    { label: 'United Kingdom', count: 12, code: 'GB' }, { label: 'United States', count: 11, code: 'US' },
    { label: 'Netherlands', count: 10, code: 'NL' },
  ]);
  assert.equal(many.countryCount, 7);
  assert.equal(many.rows.reduce((n, r) => n + r.count, 0), 91);
});
test('source groups merge, every other site keeps its own domain and unreadable ones are Unknown', () => {
  assert.deepEqual(ranked([{ name: 'Google', count: 3 }, { name: 'https://google.com/private', count: 3 }, { name: 'google.nl', count: 1 },
    { name: 'secret-link', count: 1 }, { name: 'other.invalid', count: 2 }, { name: 'news.example.com', count: 2 }], 'sources').rows,
    [{ label: 'Google', count: 7 }, { label: 'news.example.com', count: 2 }, { label: 'Unknown', count: 3 }].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)));
});
test('sources with one visit keep their names', () => {
  assert.deepEqual(ranked([{ name: 'Google', count: 3 }, { name: 'bing.com', count: 1 }, { name: 'tiny.example', count: 1 }], 'sources').rows,
    [{ label: 'Google', count: 3 }, { label: 'Bing', count: 1 }, { label: 'tiny.example', count: 1 }]);
});
test('latest visitors keep the database order (most recent country first) and only names, codes and counts', () => {
  const rows = [{ id: 'US', count: 10, last: '2026-12-18T11:00:00Z' }, { id: 'NL', count: 3 }, { id: null, count: 1 }, { id: 'AL', count: 2 },
    { id: 'XX', count: 2 }, { id: 'DE', count: 0 }];
  assert.deepEqual(latestCountries(rows), [
    { label: 'United States', count: 10, code: 'US' }, { label: 'Netherlands', count: 3, code: 'NL' }, { label: 'Unknown', count: 3 }, { label: 'Albania', count: 2, code: 'AL' }]);
  assert.deepEqual(latestCountries(rows, 'nl').slice(0, 2), [{ label: 'Verenigde Staten', count: 10, code: 'US' }, { label: 'Nederland', count: 3, code: 'NL' }]);
  assert.ok(!JSON.stringify(latestCountries(rows)).includes('2026'));
  assert.deepEqual(latestCountries([]), []);
  for (const invalid of [-1, 1.5, '2', null]) assert.throws(() => latestCountries([{ id: 'NL', count: invalid }]));
});
test('daily series fills missing days and excludes the next UTC day', () => {
  const days = dailyCounts([{ day: '2024-02-28', daily: 2 }, { day: '2024-03-01', daily: 50 }], '2024-02-28', '2024-03-01');
  assert.deepEqual(days, [{ date: '2024-02-28', count: 2 }, { date: '2024-02-29', count: 0 }]);
  assert.throws(() => dailyCounts(null, '2024-01-01', '2024-01-02'));
  for (const invalid of [-1, NaN, Infinity, 1.5, '1', null]) assert.throws(() => count(invalid));
});
test('long all-time charts group by month without losing visits', () => {
  const days = dailyCounts([], '2024-01-01', '2024-08-01').map((day, i) => ({ ...day, count: i % 5 }));
  const points = chartPoints(days);
  assert.equal(points.length, 7);
  assert.equal(points[0].date, '2024-01-01');
  assert.equal(points.reduce((n, p) => n + p.count, 0), days.reduce((n, p) => n + p.count, 0));
});
test('older pages’ labels and the referring domain both reach Umami as a bare domain, nothing else', () => {
  for (const label of ['Google', 'Bing', 'DuckDuckGo', 'Yahoo', 'LinkedIn', 'Facebook', 'Instagram', 'Reddit', 'GitHub', 'YouTube', 'ChatGPT', 'X']) {
    const url = sourceReferrer(label);
    assert.match(url, /^https:\/\/[a-z.]+\/$/);
    assert.equal(publicSource(new URL(url).hostname), label);
  }
  assert.equal(sourceReferrer('Other'), 'https://other.invalid/');
  assert.equal(sourceReferrer('Other sources'), sourceReferrer('Other'));
  assert.equal(publicSource(new URL(sourceReferrer('Other')).hostname), 'Unknown');
  assert.equal(sourceReferrer('news.ycombinator.com'), 'https://news.ycombinator.com/');
  assert.equal(sourceReferrer('com.google.android.gm'), 'https://com.google.android.gm/');
  for (const label of ['Direct', 'Direct / unknown', 'https://private.example/', 'private.example/path', 'private.example?q=1',
    'Private.Example', 'www.private.example', 'aldoleka.com', '10.0.0.1', 'user@private.example', '', null, 'constructor', '__proto__',
    'a'.repeat(300) + '.com']) {
    assert.equal(sourceReferrer(label), undefined, String(label));
  }
});
