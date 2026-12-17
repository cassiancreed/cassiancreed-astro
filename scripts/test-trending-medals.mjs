// JOB 479: medals stay the top 3 by 7-day average. `rising` is a 2-of-3 hybrid
// (Google Trends, Grok Radar, news counts) with minimum floors.
// NEP Watch reads title and avg7 from rising.slice(0, 3). Code.gs is not changed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  rankCases, MEDALS, recentRise, risingFeed, grokSignal, newsSignal, caseSignals, normCaseName, X_POSTS_24H_FLOOR, NEWS_24H_FLOOR,
} from '../src/data/trending-rank.mjs';
import {
  parseRadarCsv, newestRadarBatch, countNewsRss, loadGrokRadar, radarRowsFromSnapshot,
} from '../src/data/trending-signals.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'));
const cards = read('trending.json');
const trends = read('trends.json');

const medalsOf = (ranked, updated) => ranked.slice(0, 3).map((c, i) => ({
  medal: MEDALS[i], rank: c.rank, title: c.title, status: c.status, avg7: c.avg7, scale: c.scale, checked: c.checked || updated, url: 'https://cassiancreed.com/trending/',
}));

const climb = [1, 1, 1, 1, 1, 1, 1, 5, 5, 5];
const drop = [10, 10, 10, 10, 10, 10, 10, 2, 2, 2];
const flat = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3];

test('recent rise is the last 3 days minus the 7 days before them', () => {
  assert.equal(recentRise(climb), 4);
  assert.equal(recentRise(drop), -8);
  assert.equal(recentRise(flat), 0);
  assert.equal(recentRise([1, 2, 3]), null);
  assert.equal(recentRise(null), null);
});

test('X floor is 10 posts and news floor is 3 stories, on the boundary', () => {
  assert.equal(X_POSTS_24H_FLOOR, 10);
  assert.equal(NEWS_24H_FLOOR, 3);

  const nine = grokSignal({ posts24h: 9, pctRise: 500, avg7: 1 });
  const ten = grokSignal({ posts24h: 10, pctRise: 0.1, avg7: 1 });
  const tenFlat = grokSignal({ posts24h: 10, pctRise: 0, avg7: 1 });
  const tenDown = grokSignal({ posts24h: 10, pctRise: -0.1, avg7: 1 });
  const tenPct = grokSignal({ posts24h: '10', pctRise: '25%', avg7: '4' });
  assert.equal(nine.metFloor, false);
  assert.equal(nine.rising, false);
  assert.equal(nine.positive, true);
  assert.equal(ten.metFloor, true);
  assert.equal(ten.rising, true);
  assert.equal(tenFlat.metFloor, true);
  assert.equal(tenFlat.positive, false);
  assert.equal(tenFlat.rising, false);
  assert.equal(tenDown.rising, false);
  assert.equal(tenPct.rising, true);
  assert.equal(tenPct.posts24h, 10);
  assert.equal(tenPct.pctRise, 25);

  const two = newsSignal({ news24h: 2, priorCount: 0 });
  const threeFromZero = newsSignal({ news24h: 3, priorCount: 0 });
  const threeEven = newsSignal({ news24h: 3, priorCount: 21 });
  const threeUp = newsSignal({ news24h: 3, priorCount: 20 });
  const threeRounded = newsSignal({ news24h: 3, baselineDaily: 3 });
  assert.equal(two.metFloor, false);
  assert.equal(two.rising, false);
  assert.equal(two.positive, true);
  assert.equal(threeFromZero.metFloor, true);
  assert.equal(threeFromZero.rising, true);
  assert.equal(threeFromZero.fromZero, true);
  assert.equal(threeEven.baselineDaily, 3);
  assert.equal(threeEven.positive, false);
  assert.equal(threeEven.rising, false);
  assert.equal(threeUp.rising, true);
  assert.ok(threeUp.baselineDaily < 3);
  assert.equal(threeRounded.rising, false);
});

test('a case needs 2 of 3 agreeing signals, and a failed floor is not a vote', () => {
  const sampleTrends = { top5: ['up', 'down'], shared: { up: climb, down: drop }, solo: { own: climb, flat } };
  const ranked = [
    { trendKey: 'down', title: 'Down', phase: 'fade', status: 'S', avg7: 9, scale: 'shared', rank: 1, _i: 1, checked: '2026-12-16' },
    { trendKey: 'own', title: 'Own scale', phase: 'spike', status: 'S', avg7: 4, scale: 'solo', rank: 3, _i: 2, checked: '2026-12-16' },
    { trendKey: 'up', title: 'Up', phase: 'buildup', status: 'S', avg7: 2, scale: 'shared', rank: 2, _i: 0, checked: '2026-12-16' },
    { trendKey: 'flat', title: 'Flat', phase: 'fade', status: 'S', avg7: 3, scale: 'solo', rank: 4, _i: 3, checked: '2026-12-16' },
    { trendKey: null, title: 'Burst', phase: 'spike', status: 'S', avg7: 0, scale: 'none', rank: 5, _i: 4, checked: '2026-12-16' },
  ];
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    radarSource: 'fixture',
    newsSource: 'fixture',
    radarBatch: '2026-12-17 00:09 PT',
    radarByTitle: {
      [normCaseName('Up')]: { posts24h: 10, pctRise: 50, avg7: 4 },
      [normCaseName('Own scale')]: { posts24h: 9, pctRise: 80, avg7: 1 },
      [normCaseName('Down')]: { posts24h: 10, pctRise: 80, avg7: 4 },
      [normCaseName('Flat')]: { posts24h: 10, pctRise: 0, avg7: 3 },
      [normCaseName('Burst')]: { posts24h: 12, pctRise: 10, avg7: 2 },
    },
    newsByTitle: {
      [normCaseName('Up')]: { available: true, news24h: 2, priorCount: 0 },
      [normCaseName('Own scale')]: { available: true, news24h: 2, priorCount: 0 },
      [normCaseName('Down')]: { available: true, news24h: 5, priorCount: 7 },
      [normCaseName('Flat')]: { available: true, news24h: 3, priorCount: 21 },
      [normCaseName('Burst')]: { available: true, news24h: 4, priorCount: 7 },
    },
  };
  const phases = [{ key: 'buildup', label: 'Building up' }, { key: 'spike', label: 'In the spotlight now' }, { key: 'fade', label: 'Past the peak' }];
  const rising = risingFeed(ranked, sampleTrends, '2026-12-16', phases, external);

  assert.equal(caseSignals(ranked[2], sampleTrends, external).signals.join(','), 'googleTrends,grokRadar');
  assert.equal(caseSignals(ranked[1], sampleTrends, external).qualifies, false);
  assert.equal(caseSignals(ranked[0], sampleTrends, external).signals.join(','), 'grokRadar,news');
  assert.equal(caseSignals(ranked[3], sampleTrends, external).qualifies, false);
  assert.equal(caseSignals(ranked[4], sampleTrends, external).signals.join(','), 'grokRadar,news');

  // Google-only (Own scale: 9 X posts and 2 stories) is out. Flat misses both floors' rise tests.
  assert.deepEqual(rising.map((r) => r.title), ['Down', 'Up', 'Burst']);
  assert.equal(rising[0].rise, -8);
  assert.equal(rising[0].signalCount, 2);
  assert.deepEqual(rising[0].signals, ['grokRadar', 'news']);
  assert.equal(rising[1].rise, 4);
  assert.equal(rising[1].avg7, 2);
  assert.equal(rising[1].rank, 2);
  assert.equal(rising[1].phase, 'buildup');
  assert.equal(rising[1].phaseLabel, 'Building up');
  assert.equal(rising[1].url, 'https://cassiancreed.com/trending/');
  assert.deepEqual(rising[1].signals, ['googleTrends', 'grokRadar']);
  assert.equal(rising[1].grokRadar.posts24h, 10);
  assert.equal(rising[1].grokRadar.floor, 10);
  assert.equal(rising[2].scale, 'none');
  assert.equal(rising[2].news.news24h, 4);
  assert.equal(rising[2].news.floor, 3);
  assert.ok(rising[0].speed > rising[1].speed);

  const googleOnly = risingFeed(ranked, sampleTrends, '2026-12-16', phases, {});
  assert.deepEqual(googleOnly, []);
});

test('newest Grok Radar batch is the only batch that counts', () => {
  const csv = [
    'date,case,X posts 24h,7-day avg,% rise,top post ID,top post views,rank',
    '2026-12-16 00:09 PT,Old High,40,10,300,,,1',
    '2026-12-17 00:09 PT,"Smith, Susan",9,2,80,,,1',
    '2026-12-17 12:09 PT,"Smith, Susan",10,2,5,,,1',
  ].join('\n');
  const rows = parseRadarCsv(csv);
  assert.equal(rows.length, 3);
  assert.equal(rows[1].case, 'Smith, Susan');
  const batch = newestRadarBatch(rows);
  assert.equal(batch.batch, '2026-12-17 12:09 PT');
  assert.equal(batch.rows.length, 1);
  assert.equal(grokSignal(batch.rows[0]).rising, true);
  assert.equal(grokSignal({ posts24h: 9, pctRise: 80 }).rising, false);
});

test('news RSS count keeps the last 24 hours apart from the prior 7 days', () => {
  const now = Date.parse('2026-12-17T08:00:00Z');
  const xml = `<?xml version="1.0"?><rss><channel>
    <item><title>Today</title><guid>a</guid><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate></item>
    <item><title>Dupe</title><guid>a</guid><pubDate>Wed, 16 Dec 2026 12:00:00 GMT</pubDate></item>
    <item><title>Also today</title><guid>b</guid><pubDate>Thu, 17 Dec 2026 07:00:00 GMT</pubDate></item>
    <item><title>Yesterday edge</title><guid>c</guid><pubDate>Wed, 16 Dec 2026 07:59:59 GMT</pubDate></item>
    <item><title>Older</title><guid>d</guid><pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate></item>
    <item><title>Too old</title><guid>e</guid><pubDate>Tue, 08 Dec 2026 08:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const counts = countNewsRss(xml, now);
  assert.equal(counts.news24h, 2);
  assert.equal(counts.priorCount, 2);
  assert.equal(newsSignal(counts).rising, false);
  assert.equal(newsSignal({ news24h: 3, priorCount: counts.priorCount }).rising, true);
});

test('a signed-out radar CSV falls back to the snapshot and does not throw', async () => {
  const snapshot = read('grok-radar.snapshot.json');
  const denied = await loadGrokRadar({
    snapshot,
    fetchImpl: async () => ({ ok: false, status: 302, text: async () => '' }),
  });
  assert.equal(denied.source, 'snapshot');
  assert.equal(denied.available, true);
  assert.equal(denied.batch, '2026-12-17 00:09 PT');
  const live = await loadGrokRadar({
    snapshot,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      text: async () => 'date,case,X posts 24h,7-day avg,% rise,top post ID,top post views,rank\n2026-12-18 01:00 PT,Live Case,15,4,20,,,1\n',
    }),
  });
  assert.equal(live.source, 'live-csv');
  assert.equal(live.rows[0].case, 'Live Case');
  const down = await loadGrokRadar({
    fetchImpl: async () => { throw new Error('offline'); },
  });
  assert.equal(down.source, 'unavailable');
  assert.equal(down.available, false);
  assert.equal(radarRowsFromSnapshot(snapshot).length, 11);
});

test('live medals stay the top 3 by 7-day average, and rising is a separate 2-of-3 list', () => {
  const ranked = rankCases(cards.cases, trends);
  const medals = medalsOf(ranked, cards.updated);
  assert.equal(medals.length, 3);
  assert.deepEqual(medals.map((m) => m.medal), ['gold', 'silver', 'bronze']);
  for (let i = 0; i < 3; i++) {
    assert.equal(medals[i].title, ranked[i].title);
    assert.equal(medals[i].rank, ranked[i].rank);
    assert.equal(medals[i].avg7, ranked[i].avg7);
    assert.equal(medals[i].status, ranked[i].status);
    assert.equal(medals[i].scale, ranked[i].scale);
    assert.deepEqual(Object.keys(medals[i]), ['medal', 'rank', 'title', 'status', 'avg7', 'scale', 'checked', 'url']);
  }

  const snapshot = read('grok-radar.snapshot.json');
  const batch = newestRadarBatch(radarRowsFromSnapshot(snapshot));
  const radarByTitle = {};
  for (const row of batch.rows) radarByTitle[normCaseName(row.case)] = row;
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    radarSource: 'snapshot',
    newsSource: 'fixture',
    radarBatch: batch.batch,
    radarByTitle,
    newsByTitle: {},
  };
  for (const c of ranked) external.newsByTitle[normCaseName(c.title)] = { available: false };

  const rising = risingFeed(ranked, trends, cards.updated, cards.phases, external);
  assert.ok(Array.isArray(rising));
  const titles = new Set(ranked.map((c) => c.title));
  for (const row of rising) {
    assert.equal(typeof row.title, 'string');
    assert.ok(titles.has(row.title));
    assert.equal(typeof row.avg7, 'number');
    assert.ok(row.signalCount >= 2);
    assert.ok(row.signals.includes('googleTrends'));
    assert.ok(row.signals.includes('grokRadar'));
    assert.equal(row.grokRadar.metFloor, true);
    assert.ok(row.grokRadar.posts24h >= 10);
    assert.ok(row.grokRadar.pctRise > 0);
    assert.equal(typeof row.phase, 'string');
    assert.equal(typeof row.rank, 'number');
    assert.equal(row.url, 'https://cassiancreed.com/trending/');
    assert.ok(row.phaseLabel);
    assert.equal(row.rise, recentRise(row.scale === 'shared' ? trends.shared[ranked.find((c) => c.title === row.title).trendKey] : trends.solo[ranked.find((c) => c.title === row.title).trendKey]));
  }
  const expected = new Set(ranked.filter((c) => caseSignals(c, trends, external).qualifies).map((c) => c.title));
  assert.deepEqual(new Set(rising.map((r) => r.title)), expected);

  const smith = snapshot.rows.find((r) => r.case === 'The Susan Smith parole hearing');
  assert.equal(grokSignal(smith).rising, false);
  assert.equal(smith.posts24h, 6);
  const murdaugh = snapshot.rows.find((r) => r.case.startsWith('Maggie and Paul Murdaugh'));
  assert.equal(grokSignal(murdaugh).rising, true);
  assert.equal(murdaugh.posts24h, 21);
});

test('a card phaseLabel overrides the shared phase tag without changing the phase key', () => {
  const sampleTrends = { top5: ['up'], shared: { up: climb } };
  const ranked = [
    { trendKey: 'up', title: 'Up', phase: 'buildup', phaseLabel: 'Expected to Rise — media coverage', status: 'S', avg7: 2, scale: 'shared', rank: 1, _i: 0, checked: '2026-12-16' },
  ];
  const phases = [{ key: 'buildup', label: 'Building up' }];
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    radarByTitle: { [normCaseName('Up')]: { posts24h: 10, pctRise: 50, avg7: 4 } },
    newsByTitle: { [normCaseName('Up')]: { available: true, news24h: 4, priorCount: 7 } },
  };
  const rising = risingFeed(ranked, sampleTrends, '2026-12-16', phases, external);
  assert.equal(rising.length, 1);
  assert.equal(rising[0].phase, 'buildup');
  assert.equal(rising[0].phaseLabel, 'Expected to Rise — media coverage');
});

test('Clancy and Glossip show the media-coverage tag; Bhatt shows the sentencing tag; Murdaugh stays Building up', () => {
  const byKey = Object.fromEntries(cards.cases.map((c) => [c.trendKey, c]));
  const catalog = Object.fromEntries(cards.phases.map((p) => [p.key, p.label]));
  const shown = (c) => c.phaseLabel || catalog[c.phase];
  const mediaTag = 'Expected to Rise — media coverage';
  const sentencingTag = 'Expected to Rise — prior to sentencing';
  assert.equal(byKey.clancy.phase, 'buildup');
  assert.equal(shown(byKey.clancy), mediaTag);
  assert.equal(byKey.glossip.phase, 'buildup');
  assert.equal(shown(byKey.glossip), mediaTag);
  assert.equal(byKey.bhatt.phase, 'fade');
  assert.equal(shown(byKey.bhatt), sentencingTag);
  assert.equal(catalog.fade, 'Past the peak');
  assert.equal(byKey.murdaugh.phase, 'buildup');
  assert.equal(byKey.murdaugh.phaseLabel, undefined);
  assert.equal(shown(byKey.murdaugh), 'Building up');
  assert.equal(catalog.buildup, 'Building up');
  for (const c of cards.cases) {
    if (c.trendKey === 'clancy' || c.trendKey === 'glossip' || c.trendKey === 'bhatt') continue;
    assert.equal(c.phaseLabel, undefined);
    assert.equal(shown(c), catalog[c.phase]);
  }
  const rising = risingFeed(rankCases(cards.cases, trends), trends, cards.updated, cards.phases);
  for (const row of rising) {
    if (row.title === byKey.clancy.title || row.title === byKey.glossip.title) {
      assert.equal(row.phase, 'buildup');
      assert.equal(row.phaseLabel, mediaTag);
    }
    if (row.title === byKey.bhatt.title) {
      assert.equal(row.phase, 'fade');
      assert.equal(row.phaseLabel, sentencingTag);
    }
    if (row.title === byKey.murdaugh.title) assert.equal(row.phaseLabel, 'Building up');
  }
});
