// JOB 479: medals stay the top 3 by 7-day average. `rising` is a 2-of-4 hybrid
// (Google Trends, Grok Radar, GDELT news with a Google News RSS backup, Meta Radar).
// The gate is an unweighted count. Weights order the cases that already passed.
// When fewer than 3 pass, open slots are filled by currentLevel + spikeDayProximity
// and marked flatBoardFallback. since-last-peak stays on every rising row.
// NEP Watch reads title and avg7 from rising.slice(0, 3). Code.gs is not changed here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  rankCases, rankByFollowing, rankTrendingHybrid, HYBRID_SOURCE_LABEL, TOP_CASES_LIMIT, MEDALS, recentRise, risingFeed, risingHeader, risingBoard, grokSignal, newsSignal, metaSignal, caseSignals, normCaseName, rowForTitle,
  headlineStatFor, isPastThePeakText, isFastestRisingGainer,
  X_POSTS_24H_FLOOR, NEWS_24H_FLOOR, META_POSTS_24H_FLOOR, RISING_FLOORS, RISING_RANK,
  sincePeakFor, round1, spikeDayFor, spikeDayProximityScore, caseDeltaFeed, DELTA_BASIS, SPIKE_PROXIMITY_HORIZON_DAYS,
} from '../src/data/trending-rank.mjs';
import {
  TRENDING_MEDALS_URL, peakDayMove, viewFromFeedRow, indexFeed, patchMoveElement, applyLiveBoard, fetchLiveMedals, applyLiveTrendMoves,
} from '../src/data/trending-live.mjs';
import {
  parseRadarCsv, parseMetaCsv, newestRadarBatch, countNewsRss, loadGrokRadar, loadMetaRadar, loadNewsCounts, radarRowsFromSnapshot, metaRowsFromSnapshot,
  sumGdeltTimeline, interpretGdeltResponse, gdeltWindowUrl,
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

test('floors are 10 X posts, 3 news stories, and 5 Meta posts, and the gate is 2 of 4', () => {
  assert.equal(X_POSTS_24H_FLOOR, 10);
  assert.equal(NEWS_24H_FLOOR, 3);
  assert.equal(META_POSTS_24H_FLOOR, 5);
  assert.deepEqual(RISING_FLOORS, {
    xPosts24h: 10,
    news24h: 3,
    metaPosts24h: 5,
    signalsRequired: 2,
    signalsOf: 4,
  });
  assert.equal(RISING_RANK.afterGate, true);
  assert.deepEqual(RISING_RANK.order, ['signalCount', 'weightedAverageRise']);
  assert.deepEqual(RISING_RANK.weights, { googleTrends: 1, grokRadar: 1, news: 1, metaRadar: 1 });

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

  const under = metaSignal({ posts24h: 4, pctRise: 100, capped: false });
  const dayOne = metaSignal({ posts24h: 50, pctRise: null, capped: true });
  const flatMeta = metaSignal({ posts24h: 5, pctRise: 0, capped: false });
  const risingMeta = metaSignal({ posts24h: 5, pctRise: 0.1, capped: false });
  const blank = metaSignal({ posts24h: '7', pctRise: '', capped: 'false' });
  assert.equal(under.metFloor, false);
  assert.equal(under.rising, false);
  assert.equal(dayOne.metFloor, true);
  assert.equal(dayOne.positive, false);
  assert.equal(dayOne.pctRiseAvailable, false);
  assert.equal(dayOne.pctRise, null);
  assert.equal(dayOne.capped, true);
  assert.equal(dayOne.rising, false);
  assert.equal(flatMeta.pctRiseAvailable, true);
  assert.equal(flatMeta.positive, false);
  assert.equal(flatMeta.rising, false);
  assert.equal(risingMeta.rising, true);
  assert.equal(blank.metFloor, true);
  assert.equal(blank.pctRiseAvailable, false);
  assert.equal(blank.positive, false);
  assert.equal(blank.rising, false);
});

test('a case needs 2 of 4 agreeing signals, and a failed floor is not a vote', () => {
  const sampleTrends = { top5: ['up', 'down', 'triple'], shared: { up: climb, down: drop, triple: climb }, solo: { own: climb, flat } };
  const ranked = [
    { trendKey: 'down', title: 'Down', phase: 'fade', status: 'S', avg7: 9, scale: 'shared', rank: 1, _i: 1, checked: '2026-12-16' },
    { trendKey: 'own', title: 'Own scale', phase: 'spike', status: 'S', avg7: 4, scale: 'solo', rank: 3, _i: 2, checked: '2026-12-16' },
    { trendKey: 'up', title: 'Up', phase: 'buildup', status: 'S', avg7: 2, scale: 'shared', rank: 2, _i: 0, checked: '2026-12-16' },
    { trendKey: 'flat', title: 'Flat', phase: 'fade', status: 'S', avg7: 3, scale: 'solo', rank: 4, _i: 3, checked: '2026-12-16' },
    { trendKey: null, title: 'Burst', phase: 'spike', status: 'S', avg7: 0, scale: 'none', rank: 5, _i: 4, checked: '2026-12-16' },
    { trendKey: 'triple', title: 'Triple', phase: 'buildup', status: 'S', avg7: 5, scale: 'shared', rank: 6, _i: 5, checked: '2026-12-16' },
    { trendKey: null, title: 'Meta pair', phase: 'spike', status: 'S', avg7: 0, scale: 'none', rank: 7, _i: 6, checked: '2026-12-16' },
    { trendKey: 'own', title: 'Day one cap', phase: 'spike', status: 'S', avg7: 4, scale: 'solo', rank: 8, _i: 7, checked: '2026-12-16' },
  ];
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    metaAvailable: true,
    radarSource: 'fixture',
    newsSource: 'fixture',
    metaSource: 'fixture',
    radarBatch: '2026-12-17 00:09 PT',
    radarByTitle: {
      [normCaseName('Up')]: { posts24h: 10, pctRise: 50, avg7: 4 },
      [normCaseName('Own scale')]: { posts24h: 9, pctRise: 80, avg7: 1 },
      [normCaseName('Down')]: { posts24h: 10, pctRise: 80, avg7: 4 },
      [normCaseName('Flat')]: { posts24h: 10, pctRise: 0, avg7: 3 },
      [normCaseName('Burst')]: { posts24h: 12, pctRise: 10, avg7: 2 },
      [normCaseName('Triple')]: { posts24h: 10, pctRise: 1, avg7: 4 },
      [normCaseName('Meta pair')]: { posts24h: 1, pctRise: 900, avg7: 1 },
      [normCaseName('Day one cap')]: { posts24h: 4, pctRise: 900, avg7: 1 },
    },
    newsByTitle: {
      [normCaseName('Up')]: { available: true, provider: 'gdelt', news24h: 2, priorCount: 0 },
      [normCaseName('Own scale')]: { available: true, provider: 'gdelt', news24h: 2, priorCount: 0 },
      [normCaseName('Down')]: { available: true, provider: 'gdelt', news24h: 5, priorCount: 7 },
      [normCaseName('Flat')]: { available: true, provider: 'google-news-rss', news24h: 3, priorCount: 21 },
      [normCaseName('Burst')]: { available: true, provider: 'google-news-rss', news24h: 4, priorCount: 7, gdeltError: 'timeout' },
      [normCaseName('Triple')]: { available: true, provider: 'gdelt', news24h: 3, priorCount: 14 },
      [normCaseName('Meta pair')]: { available: true, provider: 'gdelt', news24h: 4, priorCount: 7 },
      [normCaseName('Day one cap')]: { available: true, provider: 'gdelt', news24h: 1, priorCount: 0 },
    },
    metaByTitle: {
      [normCaseName('Up')]: { posts24h: 2, pctRise: null, capped: false },
      [normCaseName('Triple')]: { posts24h: 5, pctRise: 1, capped: false },
      [normCaseName('Meta pair')]: { posts24h: 8, pctRise: 20, capped: false },
      [normCaseName('Day one cap')]: { posts24h: 50, pctRise: null, capped: true },
      [normCaseName('Bryan Kohberger')]: { posts24h: 48, pctRise: null, capped: false },
    },
  };
  const phases = [{ key: 'buildup', label: 'Building up' }, { key: 'spike', label: 'In the spotlight now' }, { key: 'fade', label: 'Past the peak' }];
  const rising = risingFeed(ranked, sampleTrends, '2026-12-16', phases, external);

  assert.equal(caseSignals(ranked[2], sampleTrends, external).signals.join(','), 'googleTrends,grokRadar');
  assert.equal(caseSignals(ranked[1], sampleTrends, external).qualifies, false);
  assert.equal(caseSignals(ranked[0], sampleTrends, external).signals.join(','), 'grokRadar,news');
  assert.equal(caseSignals(ranked[3], sampleTrends, external).qualifies, false);
  assert.equal(caseSignals(ranked[4], sampleTrends, external).signals.join(','), 'grokRadar,news');
  assert.equal(caseSignals(ranked[5], sampleTrends, external).signals.join(','), 'googleTrends,grokRadar,news,metaRadar');
  assert.equal(caseSignals(ranked[6], sampleTrends, external).signals.join(','), 'news,metaRadar');
  const dayOne = caseSignals(ranked[7], sampleTrends, external);
  assert.equal(dayOne.metaRadar.metFloor, true);
  assert.equal(dayOne.metaRadar.positive, false);
  assert.equal(dayOne.metaRadar.pctRiseAvailable, false);
  assert.equal(dayOne.metaRadar.rising, false);
  assert.equal(dayOne.qualifies, false);
  assert.equal(dayOne.signalCount, 1);

  // Google-only (Own scale: 9 X posts, 2 stories, no Meta rise) is out.
  // Day one cap has a 50-post Meta count and a climbing chart, and still one vote.
  // Triple has more votes than a faster 2-signal case, so it ranks first.
  assert.deepEqual(rising.map((r) => r.title), ['Triple', 'Down', 'Up', 'Meta pair', 'Burst']);
  assert.equal(rising[0].signalCount, 4);
  assert.equal(rising[0].metaRadar.posts24h, 5);
  assert.ok(rising[0].speed < rising[1].speed);
  assert.equal(rising[1].rise, -8);
  assert.equal(rising[1].signalCount, 2);
  assert.deepEqual(rising[1].signals, ['grokRadar', 'news']);
  assert.equal(rising[1].news.provider, 'gdelt');
  assert.equal(rising[2].rise, 4);
  assert.equal(rising[2].avg7, 2);
  assert.equal(rising[2].rank, 2);
  assert.equal(rising[2].phase, 'buildup');
  assert.equal(rising[2].phaseLabel, 'Building up');
  assert.equal(rising[2].url, 'https://cassiancreed.com/trending/');
  assert.deepEqual(rising[2].signals, ['googleTrends', 'grokRadar']);
  assert.equal(rising[2].grokRadar.posts24h, 10);
  assert.equal(rising[2].grokRadar.floor, 10);
  assert.equal(rising[3].signalCount, 2);
  assert.deepEqual(rising[3].signals, ['news', 'metaRadar']);
  assert.equal(rising[4].scale, 'none');
  assert.equal(rising[4].news.news24h, 4);
  assert.equal(rising[4].news.provider, 'google-news-rss');
  assert.equal(rising[4].news.gdeltError, 'timeout');
  assert.equal(rising[4].news.floor, 3);
  assert.ok(rising[1].speed > rising[2].speed);
  assert.ok(rising.every((row) => row.signalCount >= 2 && row.flatBoardFallback === false));

  const googleOnly = risingBoard(ranked, sampleTrends, '2026-12-16', phases, {});
  assert.equal(googleOnly.flatBoardFallback, true);
  assert.equal(googleOnly.spikeDayTiebreakUsed, false);
  assert.deepEqual(googleOnly.rising.map((r) => r.title), ['Up', 'Triple', 'Own scale']);
  assert.ok(googleOnly.rising.every((row) => row.flatBoardFallback === true && row.signalCount < 2));
  assert.ok(googleOnly.rising.every((row) => row.deltaBasis === 'since-last-peak' && row.sincePeakDelta === 0 && row.sincePeakPct === 0));
  assert.ok(googleOnly.rising.every((row) => row.tiebreakValue === round1(row.currentLevel + row.spikeDayProximity)));

  const header = risingHeader({
    radarAvailable: true,
    radarSource: 'snapshot',
    newsAvailable: true,
    newsSource: 'mixed',
    newsProviders: { gdelt: 1, 'google-news-rss': 1, unavailable: 0 },
    gdeltStatus: 'ok',
    newsCases: [{ title: 'Up', provider: 'gdelt', available: true, news24h: 4, priorCount: 7, baselineDaily: 1 }],
    metaAvailable: true,
    metaSource: 'snapshot',
    metaBatch: '2026-12-17',
  });
  assert.match(header.risingBy, /2-of-4/);
  assert.equal(header.risingFloors.signalsRequired, 2);
  assert.equal(header.risingFloors.signalsOf, 4);
  assert.equal(header.risingSignals.news.primary, 'gdelt');
  assert.equal(header.risingSignals.news.fallback, 'google-news-rss');
  assert.equal(header.risingSignals.news.counts[0].provider, 'gdelt');
  assert.equal(header.risingSignals.metaRadar.id, 'D');
  assert.equal(header.risingSignals.metaRadar.floor, 5);
  assert.equal(header.risingRank.afterGate, true);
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
  assert.equal(denied.batch, '2026-12-19 05:55 PT');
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
  assert.equal(radarRowsFromSnapshot(snapshot).length, 6);
});

test('GDELT raw timeline sums article counts and ignores the norm field', () => {
  const now = Date.parse('2026-12-17T08:00:00Z');
  const recentUrl = gdeltWindowUrl('Lindsay Clancy', now - 86400000, now);
  const priorUrl = gdeltWindowUrl('Lindsay Clancy', now - 8 * 86400000, now - 86400000);
  assert.match(recentUrl, /mode=TimelineVolRaw/);
  assert.match(recentUrl, /startdatetime=20261216080000/);
  assert.match(recentUrl, /enddatetime=20261217080000/);
  assert.match(priorUrl, /startdatetime=20261209080000/);
  assert.match(priorUrl, /enddatetime=20261216080000/);
  assert.equal(sumGdeltTimeline({ timeline: [{ series: 'Article Count', data: [{ date: '20261216T200000Z', value: 2, norm: 99999 }, { value: '1.2', norm: 5 }] }] }), 3);
  assert.equal(sumGdeltTimeline({}), 0);
  assert.equal(sumGdeltTimeline({ timeline: [] }), 0);
  assert.equal(interpretGdeltResponse(429, 'Please limit requests to one every 5 seconds').error, 'rate-limited');
  assert.equal(interpretGdeltResponse(200, '<html>error</html>').error, 'gdelt-html');
  assert.equal(interpretGdeltResponse(200, '{}').count, 0);
  assert.throws(() => sumGdeltTimeline({ articles: [] }));
});

test('a GDELT failure falls back to Google News RSS for that case only', async () => {
  const now = Date.parse('2026-12-17T08:00:00Z');
  const rss = `<?xml version="1.0"?><rss><channel>
    <item><guid>a</guid><pubDate>Thu, 17 Dec 2026 07:00:00 GMT</pubDate></item>
    <item><guid>b</guid><pubDate>Thu, 17 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><guid>c</guid><pubDate>Thu, 17 Dec 2026 05:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const calls = [];
  const gdeltBody = (n) => JSON.stringify({ timeline: [{ data: [{ value: n, norm: 1000 }] }] });
  const fetched = await loadNewsCounts(
    [{ title: 'Gdelt Case', trendKey: 'clancy' }, { title: 'Rss Case', trendKey: 'smith' }],
    { searchTerms: { clancy: 'Lindsay Clancy', smith: 'Susan Smith' } },
    {
      now,
      gdeltMinIntervalMs: 0,
      timeoutMs: 50,
      fetchImpl: async (url) => {
        calls.push(String(url));
        if (String(url).includes('gdeltproject.org')) {
          if (String(url).includes('Susan')) {
            return { ok: false, status: 429, text: async () => 'Please limit requests to one every 5 seconds' };
          }
          const prior = String(url).includes('startdatetime=20261209080000');
          return { ok: true, status: 200, text: async () => gdeltBody(prior ? 7 : 4) };
        }
        return { ok: true, status: 200, text: async () => rss };
      },
    },
  );
  assert.equal(fetched.source, 'mixed');
  assert.deepEqual(fetched.providers, { gdelt: 1, 'google-news-rss': 1, unavailable: 0 });
  assert.equal(fetched.gdeltStatus, 'rate-limited');
  const gdelt = fetched.cases.find((row) => row.title === 'Gdelt Case');
  const backup = fetched.cases.find((row) => row.title === 'Rss Case');
  assert.equal(gdelt.provider, 'gdelt');
  assert.equal(gdelt.news24h, 4);
  assert.equal(gdelt.priorCount, 7);
  assert.equal(backup.provider, 'google-news-rss');
  assert.equal(backup.news24h, 3);
  assert.equal(backup.gdeltError, 'rate-limited');
  assert.equal(newsSignal(fetched.byTitle[normCaseName('Gdelt Case')]).provider, 'gdelt');
  assert.equal(newsSignal(fetched.byTitle[normCaseName('Rss Case')]).rising, true);
  const gdeltCalls = calls.filter((url) => url.includes('gdeltproject.org'));
  const rssCalls = calls.filter((url) => url.includes('news.google.com'));
  assert.equal(gdeltCalls.length, 4);
  assert.equal(rssCalls.length, 1);
  assert.equal(calls.filter((url) => url.includes('Susan') && url.includes('gdeltproject.org')).length, 2);
});

test('a GDELT timeout uses Google News RSS and does not invent a rise', async () => {
  const now = Date.parse('2026-12-17T08:00:00Z');
  const fetched = await loadNewsCounts(
    [{ title: 'Timeout Case' }],
    {},
    {
      now,
      gdeltMinIntervalMs: 0,
      fetchImpl: async (url) => {
        if (String(url).includes('gdeltproject.org')) {
          const err = new Error('The operation was aborted due to timeout');
          err.name = 'TimeoutError';
          throw err;
        }
        return { ok: false, status: 503, text: async () => '' };
      },
    },
  );
  assert.equal(fetched.source, 'unavailable');
  assert.equal(fetched.gdeltStatus, 'timeout');
  assert.equal(fetched.cases[0].provider, null);
  assert.equal(fetched.cases[0].gdeltError, 'timeout');
  assert.equal(fetched.cases[0].rssError, 'http-503');
  assert.equal(fetched.cases[0].news24h, null);
});

test('repeated GDELT timeouts stop further GDELT calls and keep the RSS backup', async () => {
  const calls = [];
  const rss = `<?xml version="1.0"?><rss><channel>
    <item><guid>a</guid><pubDate>Thu, 17 Dec 2026 07:00:00 GMT</pubDate></item>
    <item><guid>b</guid><pubDate>Thu, 17 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><guid>c</guid><pubDate>Thu, 17 Dec 2026 05:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const fetched = await loadNewsCounts(
    [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }],
    {},
    {
      now: Date.parse('2026-12-17T08:00:00Z'),
      gdeltMinIntervalMs: 0,
      fetchImpl: async (url) => {
        calls.push(String(url));
        if (String(url).includes('gdeltproject.org')) {
          const err = new Error('timeout');
          err.name = 'TimeoutError';
          throw err;
        }
        return { ok: true, status: 200, text: async () => rss };
      },
    },
  );
  assert.equal(calls.filter((url) => url.includes('gdeltproject.org')).length, 2);
  assert.equal(calls.filter((url) => url.includes('news.google.com')).length, 3);
  assert.equal(fetched.gdeltStatus, 'timeout');
  assert.equal(fetched.source, 'google-news-rss');
  assert.deepEqual(fetched.providers, { gdelt: 0, 'google-news-rss': 3, unavailable: 0 });
  assert.ok(fetched.cases.every((row) => row.provider === 'google-news-rss' && row.gdeltError === 'timeout'));
});

test('newest Meta batch stays Unverified and does not count as a rise', async () => {
  const metaSnapshot = read('meta-radar.snapshot.json');
  assert.equal(metaRowsFromSnapshot(metaSnapshot).length, 13);
  const denied = await loadMetaRadar({
    metaSnapshot,
    fetchImpl: async () => ({ ok: false, status: 302, text: async () => '<html>Sign in</html>' }),
  });
  assert.equal(denied.source, 'snapshot');
  assert.equal(denied.batch, '2026-12-19 04:00 PT');
  const byTitle = {};
  for (const row of denied.rows) byTitle[normCaseName(row.case)] = row;
  const duterte = rowForTitle(byTitle, 'The Rodrigo Duterte ICC case');
  assert.equal(duterte.posts24h, 'Unverified');
  assert.equal(duterte.pctRise, 'Unverified');
  assert.equal(metaSignal(duterte).capped, false);
  assert.equal(metaSignal(rowForTitle(byTitle, 'The Lindsay Clancy case')).capped, true);
  assert.equal(metaSignal(duterte).metFloor, false);
  assert.equal(metaSignal(duterte).pctRiseAvailable, false);
  assert.equal(metaSignal(duterte).rising, false);
  for (const title of cards.cases.map((c) => c.title)) {
    const row = rowForTitle(byTitle, title);
    if (!row) {
      const missing = metaSignal(row);
      assert.equal(missing.rising, false, title);
      assert.equal(missing.inBatch, false, title);
      continue;
    }
    assert.equal(row.posts24h, 'Unverified', title);
    assert.equal(row.pctRise, 'Unverified', title);
    const sig = metaSignal(row);
    assert.equal(sig.rising, false, title);
    assert.equal(sig.positive, false, title);
    assert.equal(sig.pctRise, null, title);
    assert.equal(sig.pctRiseAvailable, false, title);
    assert.equal(sig.metFloor, false, title);
  }
  const csv = [
    'date,case,posts 24h,% rise,capped',
    '2026-12-17,Lindsay Clancy,24,,false',
    '2026-12-18,Lindsay Clancy,30,25%,false',
  ].join('\n');
  const parsed = parseMetaCsv(csv);
  assert.equal(parsed[0].pctRise, null);
  assert.equal(metaSignal(parsed[0]).rising, false);
  const batch = newestRadarBatch(parsed);
  assert.equal(batch.rows.length, 1);
  assert.equal(metaSignal(batch.rows[0]).rising, true);
  assert.equal(metaSignal(batch.rows[0]).pctRise, 25);
});

test('top cases are the five biggest followings by Grok Radar 7-day average, and search rank is unchanged', () => {
  assert.equal(TOP_CASES_LIMIT, 5);
  const radar = read('grok-radar.snapshot.json');
  const top = rankByFollowing(cards.cases, radar.rows);
  assert.equal(top.length, 5);
  assert.deepEqual(top.map((c) => c.title), [
    'The Lindsay Clancy case',
    'The Richard Glossip case',
    "Maggie and Paul Murdaugh: Alex Murdaugh's retrial",
    'The Susan Smith parole hearing',
    'The Luigi Mangione federal sentencing',
  ]);
  assert.deepEqual(top.map((c) => c.followingAvg7), [301.86, 46.43, 15.86, 2, 1.57]);
  assert.deepEqual(top.map((c) => c.rank), [1, 2, 3, 4, 5]);
  const tied = rankByFollowing(
    [{ title: 'Low' }, { title: 'Tied B' }, { title: 'High' }, { title: 'Tied A' }, { title: 'Missing' }, { title: 'Mid' }],
    [{ case: 'Low', avg7: 1 }, { case: 'Tied B', avg7: 5 }, { case: 'High', avg7: 9 }, { case: 'Tied A', avg7: '5' }, { case: 'Mid', avg7: 3 }],
  );
  assert.deepEqual(tied.map((c) => c.title), ['High', 'Tied B', 'Tied A', 'Mid', 'Low']);
  const search = rankCases(cards.cases, trends);
  assert.equal(search.length, cards.cases.length);
  assert.equal(search.filter((c) => c.scale === 'shared').length, 5);
});

test('live medals stay the top 3 by 7-day average, and rising is a separate 2-of-4 list', () => {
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
  const metaSnapshot = read('meta-radar.snapshot.json');
  const batch = newestRadarBatch(radarRowsFromSnapshot(snapshot));
  const radarByTitle = {};
  for (const row of batch.rows) radarByTitle[normCaseName(row.case)] = row;
  const metaByTitle = {};
  for (const row of metaRowsFromSnapshot(metaSnapshot)) metaByTitle[normCaseName(row.case)] = row;
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    metaAvailable: true,
    radarSource: 'snapshot',
    newsSource: 'fixture',
    metaSource: 'snapshot',
    radarBatch: batch.batch,
    metaBatch: '2026-12-17',
    radarByTitle,
    metaByTitle,
    newsByTitle: {},
  };
  for (const c of ranked) external.newsByTitle[normCaseName(c.title)] = { available: false };

  const board = risingBoard(ranked, trends, cards.updated, cards.phases, external);
  const rising = board.rising;
  assert.ok(Array.isArray(rising));
  const titles = new Set(ranked.map((c) => c.title));
  const expected = new Set(ranked.filter((c) => caseSignals(c, trends, external).qualifies).map((c) => c.title));
  const movers = rising.filter((row) => row.flatBoardFallback !== true);
  const fills = rising.filter((row) => row.flatBoardFallback === true);
  assert.deepEqual(new Set(movers.map((r) => r.title)), expected);
  assert.equal(board.flatBoardFallback, fills.length > 0);
  if (expected.size >= 3) {
    assert.equal(fills.length, 0);
    assert.deepEqual(new Set(rising.map((r) => r.title)), expected);
  } else {
    assert.equal(rising.length, Math.min(3, ranked.length));
    assert.equal(fills.length, rising.length - movers.length);
    for (let i = 1; i < fills.length; i++) assert.ok(fills[i - 1].tiebreakValue >= fills[i].tiebreakValue);
  }
  for (const row of rising) {
    assert.equal(typeof row.title, 'string');
    assert.ok(titles.has(row.title));
    assert.equal(typeof row.avg7, 'number');
    assert.equal(row.deltaBasis, 'since-last-peak');
    assert.equal(row.tiebreakValue, round1(row.currentLevel + row.spikeDayProximity));
    assert.equal(typeof row.phase, 'string');
    assert.equal(typeof row.rank, 'number');
    assert.equal(row.url, 'https://cassiancreed.com/trending/');
    assert.ok(row.phaseLabel);
    const series = row.scale === 'shared' ? trends.shared[ranked.find((c) => c.title === row.title).trendKey] : trends.solo[ranked.find((c) => c.title === row.title).trendKey];
    assert.equal(row.rise, recentRise(series));
    if (row.flatBoardFallback) {
      assert.ok(row.signalCount < 2);
      assert.equal(expected.has(row.title), false);
    }
  }
  for (const row of movers) {
    assert.ok(row.signalCount >= 2);
    assert.ok(row.signals.includes('googleTrends'));
    assert.ok(row.signals.includes('grokRadar'));
    assert.equal(row.grokRadar.metFloor, true);
    assert.ok(row.grokRadar.posts24h >= 10);
    assert.ok(row.grokRadar.pctRise > 0);
    assert.equal(row.metaRadar.rising, false);
    assert.equal(row.metaRadar.pctRiseAvailable, false);
  }

  const smith = snapshot.rows.find((r) => r.case === 'The Susan Smith parole hearing');
  assert.equal(grokSignal(smith).rising, false);
  assert.equal(smith.posts24h, 4);
  const murdaugh = snapshot.rows.find((r) => r.case.startsWith('Maggie and Paul Murdaugh'));
  assert.equal(grokSignal(murdaugh).metFloor, true);
  assert.equal(grokSignal(murdaugh).rising, true);
  assert.equal(murdaugh.posts24h, 26);
  const glossip = snapshot.rows.find((r) => r.case === 'The Richard Glossip case');
  assert.equal(grokSignal(glossip).rising, true);
  assert.equal(glossip.posts24h, 137);
  const metaMurdaugh = rowForTitle(metaByTitle, "Maggie and Paul Murdaugh: Alex Murdaugh's retrial");
  assert.equal(metaMurdaugh.posts24h, 'Unverified');
  assert.equal(metaSignal(metaMurdaugh).rising, false);
  assert.equal(metaSignal(metaMurdaugh).pctRiseAvailable, false);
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

test('Clancy shows the media-coverage tag; Glossip is in the spotlight after sentencing; Bhatt shows the sentencing tag; Murdaugh stays Building up', () => {
  const byKey = Object.fromEntries(cards.cases.map((c) => [c.trendKey, c]));
  const catalog = Object.fromEntries(cards.phases.map((p) => [p.key, p.label]));
  const shown = (c) => c.phaseLabel || catalog[c.phase];
  const mediaTag = 'Expected to Rise — media coverage';
  const sentencingTag = 'Expected to Rise — prior to sentencing';
  assert.equal(byKey.clancy.phase, 'buildup');
  assert.equal(shown(byKey.clancy), mediaTag);
  assert.equal(byKey.glossip.phase, 'spike');
  assert.equal(byKey.glossip.phaseLabel, undefined);
  assert.equal(shown(byKey.glossip), 'In the spotlight now');
  assert.equal(byKey.bhatt.phase, 'fade');
  assert.equal(shown(byKey.bhatt), sentencingTag);
  assert.equal(catalog.fade, 'Past the peak');
  assert.equal(byKey.murdaugh.phase, 'buildup');
  assert.equal(byKey.murdaugh.phaseLabel, undefined);
  assert.equal(shown(byKey.murdaugh), 'Building up');
  assert.equal(catalog.buildup, 'Building up');
  for (const c of cards.cases) {
    if (c.trendKey === 'clancy' || c.trendKey === 'bhatt') continue;
    assert.equal(c.phaseLabel, undefined);
    assert.equal(shown(c), catalog[c.phase]);
  }
  const rising = risingFeed(rankCases(cards.cases, trends), trends, cards.updated, cards.phases);
  for (const row of rising) {
    if (row.title === byKey.clancy.title) {
      assert.equal(row.phase, 'buildup');
      assert.equal(row.phaseLabel, mediaTag);
    }
    if (row.title === byKey.glossip.title) {
      assert.equal(row.phase, 'spike');
      assert.equal(row.phaseLabel, 'In the spotlight now');
    }
    if (row.title === byKey.bhatt.title) {
      assert.equal(row.phase, 'fade');
      assert.equal(row.phaseLabel, sentencingTag);
    }
    if (row.title === byKey.murdaugh.title) assert.equal(row.phaseLabel, 'Building up');
  }
});

const peakTrends = (vals, lastFullDay = '2026-12-16') => ({ lastFullDay, top5: [], solo: { demo: vals } });
const peakCase = (title = 'Demo') => ({ trendKey: 'demo', title, scale: 'solo', avg7: 1, phase: 'fade', status: 'S', rank: 1, _i: 0 });

test('since-last-peak delta is the blended latest point minus the last time the case hit its high', () => {
  const plain = sincePeakFor(peakCase(), peakTrends([5, 20, 12, 20]), {});
  assert.equal(plain.deltaBasis, DELTA_BASIS);
  assert.equal(plain.blendedValue, 20);
  assert.equal(plain.peakValue, 20);
  assert.equal(plain.peakDate, '2026-12-16');
  assert.equal(plain.sincePeakDelta, 0);
  assert.equal(plain.sincePeakPct, 0);
  assert.equal(plain.internalTrendsRise, recentRise([5, 20, 12, 20]));
  assert.deepEqual(plain.blendSources, ['googleTrends']);
  assert.equal(plain.proprietaryMeanPct, 0);
  assert.equal(plain.previousDayValue, 12);
  assert.equal(plain.previousDayDate, '2026-12-15');
  assert.equal(plain.dailyMove, 8);
  assert.equal(plain.dailyDirection, 'up');

  const dropped = sincePeakFor(peakCase(), peakTrends([10, 20, 5, 20, 10]), {});
  assert.equal(dropped.peakValue, 20);
  assert.equal(dropped.peakDate, '2026-12-15');
  assert.equal(dropped.blendedValue, 10);
  assert.equal(dropped.sincePeakDelta, -10);
  assert.equal(dropped.sincePeakPct, -50);
  assert.equal(dropped.previousDayValue, 20);
  assert.equal(dropped.previousDayDate, '2026-12-15');
  assert.equal(dropped.dailyMove, -10);
  assert.equal(dropped.dailyDirection, 'down');

  const blended = sincePeakFor(peakCase(), peakTrends([5, 20, 12, 20]), {
    radarAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 10, pctRise: -21, avg7: 4 } },
  });
  assert.equal(blended.blendedValue, 15.8);
  assert.equal(blended.peakValue, 20);
  assert.equal(blended.peakDate, '2026-12-14');
  assert.equal(blended.sincePeakDelta, -4.2);
  assert.equal(blended.sincePeakPct, -21);
  assert.equal(blended.previousDayValue, 12);
  assert.equal(blended.dailyMove, 3.8);
  assert.equal(blended.dailyDirection, 'up');
  assert.deepEqual(blended.blendSources, ['googleTrends', 'grokRadar']);
  assert.equal(blended.proprietaryMeanPct, -21);

  const pct = sincePeakFor(peakCase(), peakTrends([8, 20, 20]), {
    radarAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 12, pctRise: -31.5, avg7: 4 } },
  });
  assert.equal(pct.blendedValue, 13.7);
  assert.equal(pct.peakValue, 20);
  assert.equal(pct.sincePeakDelta, -6.3);
  assert.equal(pct.sincePeakPct, -31.5);

  const climbed = sincePeakFor(peakCase(), peakTrends([1, 2, 3, 4]), {
    radarAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 10, pctRise: 50, avg7: 4 } },
  });
  assert.equal(climbed.blendedValue, 6);
  assert.equal(climbed.peakValue, 6);
  assert.equal(climbed.peakDate, '2026-12-16');
  assert.equal(climbed.sincePeakDelta, 0);
  assert.equal(climbed.sincePeakPct, 0);
  assert.equal(climbed.previousDayValue, 3);
  assert.equal(climbed.dailyMove, 3);
  assert.equal(climbed.dailyDirection, 'up');

  const none = sincePeakFor({ trendKey: null, title: 'No chart', scale: 'none', avg7: 0 }, { solo: {}, shared: {} }, {});
  assert.equal(none.blendedValue, null);
  assert.equal(none.peakValue, null);
  assert.equal(none.peakDate, null);
  assert.equal(none.sincePeakDelta, null);
  assert.equal(none.sincePeakPct, null);
  assert.equal(none.internalTrendsRise, null);
  assert.equal(none.previousDayValue, null);
  assert.equal(none.previousDayDate, null);
  assert.equal(none.dailyMove, null);
  assert.equal(none.dailyDirection, null);
  assert.deepEqual(none.blendSources, []);

  const short = sincePeakFor(peakCase(), peakTrends([1, 5, 2]), {});
  assert.equal(short.internalTrendsRise, null);
  assert.equal(short.peakValue, 5);
  assert.equal(short.sincePeakDelta, -3);
  assert.equal(short.dailyMove, -3);
  assert.equal(short.dailyDirection, 'down');

  const flatDay = sincePeakFor(peakCase(), peakTrends([10, 10]), {});
  assert.equal(flatDay.dailyMove, 0);
  assert.equal(flatDay.dailyDirection, 'flat');
  assert.equal(flatDay.previousDayDate, '2026-12-15');

  const oneDay = sincePeakFor(peakCase(), peakTrends([10]), {});
  assert.equal(oneDay.sincePeakDelta, 0);
  assert.equal(oneDay.dailyMove, null);
  assert.equal(oneDay.dailyDirection, null);

  const gap = sincePeakFor(peakCase(), peakTrends([10, 'n/a', 4]), {});
  assert.equal(gap.blendedValue, 4);
  assert.equal(gap.previousDayValue, null);
  assert.equal(gap.dailyMove, null);
  assert.equal(gap.dailyDirection, null);
});

test('proprietary signals adjust only the latest blended point, and a missing or below-floor signal does not invent one', () => {
  const series = [40, 10];
  const below = sincePeakFor(peakCase(), peakTrends(series), {
    radarAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 6, pctRise: 320, avg7: 1 } },
  });
  assert.equal(below.blendedValue, 10);
  assert.equal(below.peakValue, 40);
  assert.equal(below.sincePeakDelta, -30);
  assert.deepEqual(below.blendSources, ['googleTrends']);

  const fromZero = sincePeakFor(peakCase(), peakTrends([10, 10]), {
    newsAvailable: true,
    newsByTitle: { [normCaseName('Demo')]: { available: true, news24h: 3, priorCount: 0 } },
  });
  assert.equal(fromZero.blendedValue, 10);
  assert.equal(fromZero.proprietaryMeanPct, 0);
  assert.deepEqual(fromZero.blendSources, ['googleTrends']);

  const dayOne = sincePeakFor(peakCase(), peakTrends([10, 10]), {
    metaAvailable: true,
    metaByTitle: { [normCaseName('Demo')]: { posts24h: 50, pctRise: null, capped: true } },
  });
  assert.equal(dayOne.blendedValue, 10);
  assert.deepEqual(dayOne.blendSources, ['googleTrends']);

  const both = sincePeakFor(peakCase(), peakTrends([30, 10]), {
    radarAvailable: true,
    newsAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 12, pctRise: 10, avg7: 4 } },
    newsByTitle: { [normCaseName('Demo')]: { available: true, news24h: 13, priorCount: 70 } },
  });
  assert.equal(both.proprietaryMeanPct, 20);
  assert.equal(both.blendedValue, 12);
  assert.equal(both.peakValue, 30);
  assert.equal(both.sincePeakDelta, -18);
  assert.deepEqual(both.blendSources, ['googleTrends', 'grokRadar', 'news']);

  const down = sincePeakFor(peakCase(), peakTrends([10, 10]), {
    radarAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 10, pctRise: -50, avg7: 8 } },
  });
  assert.equal(down.blendedValue, 5);
  assert.equal(down.sincePeakDelta, -5);
  assert.equal(down.sincePeakPct, -50);

  const trendsOnly = sincePeakFor(peakCase(), peakTrends([1, 1, 1, 1, 1, 1, 1, 5, 5, 5]), {});
  assert.equal(trendsOnly.blendedValue, 5);
  assert.equal(trendsOnly.internalTrendsRise, 4);
  assert.notEqual(trendsOnly.sincePeakDelta, trendsOnly.internalTrendsRise);
});

test('spike-day proximity is 100 on the spike window and falls in a straight line to 0 at 120 days', () => {
  const asOf = '2026-12-17';
  const expectProx = (title, key, days, proximity) => {
    const spike = spikeDayFor({ title, trendKey: key }, asOf);
    assert.equal(spike.daysUntil, days, title);
    assert.equal(spike.proximity, proximity, title);
    assert.equal(spike.spikeDay.start <= asOf ? 0 : spike.daysUntil, days);
  };
  expectProx('The Richard Glossip case', 'glossip', 0, 100);
  expectProx('The Idaho student murders: the Bryan Kohberger case', 'kohberger', 11, 90.8);
  expectProx('The Lindsay Clancy case', 'clancy', 22, 81.7);
  expectProx('The Rodrigo Duterte ICC case', null, 26, 78.3);
  expectProx('The Naresh Bhatt case', 'bhatt', 85, 29.2);
  expectProx('The Palisades Fire case: Jonathan Rinderknecht', 'rinderknecht', 90, 25);
  assert.equal(spikeDayFor({ title: 'The Richard Glossip case', trendKey: 'glossip' }, '2026-12-18').proximity, 100);
  assert.equal(spikeDayFor({ title: 'The Richard Glossip case', trendKey: 'glossip' }, '2026-12-16').daysUntil, 1);
  assert.equal(spikeDayFor({ title: 'The Richard Glossip case', trendKey: 'glossip' }, '2026-12-16').proximity, 99.2);
  const passed = spikeDayFor({ title: 'The Richard Glossip case', trendKey: 'glossip' }, '2026-12-19');
  assert.equal(passed.proximity, 0);
  assert.equal(passed.spikeDay, null);
  assert.equal(spikeDayProximityScore(SPIKE_PROXIMITY_HORIZON_DAYS), 0);
  assert.equal(spikeDayProximityScore(119), 0.8);
  assert.equal(spikeDayFor({ title: 'No spike', trendKey: 'none' }, asOf).proximity, 0);
});

test('spike day breaks an equal signal count and speed, and a miss still keeps its since-last-peak delta when it fills a flat board', () => {
  const series = [1, 1, 1, 1, 1, 1, 1, 5, 5, 5];
  const sampleTrends = {
    lastFullDay: '2026-12-16',
    top5: ['glossip', 'kohberger', 'clancy'],
    shared: { glossip: series, kohberger: series, clancy: series },
    solo: { flat: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] },
  };
  const row = (trendKey, title, i, scale = 'shared') => ({
    trendKey, title, phase: 'buildup', status: 'S', avg7: 2, scale, rank: i + 1, _i: i, checked: '2026-12-16',
  });
  const ranked = [
    row('glossip', 'The Richard Glossip case', 0),
    row('kohberger', 'The Idaho student murders: the Bryan Kohberger case', 1),
    row('clancy', 'The Lindsay Clancy case', 2),
  ];
  const phases = [{ key: 'buildup', label: 'Building up' }];
  const tied = {
    radarAvailable: true,
    newsAvailable: false,
    metaAvailable: true,
    radarByTitle: {
      [normCaseName(ranked[0].title)]: { posts24h: 10, pctRise: 50, avg7: 4 },
      [normCaseName(ranked[1].title)]: { posts24h: 10, pctRise: 50, avg7: 4 },
      [normCaseName(ranked[2].title)]: { posts24h: 10, pctRise: 50, avg7: 4 },
    },
    metaByTitle: {
      [normCaseName(ranked[2].title)]: { posts24h: 8, pctRise: 10, capped: false },
    },
    newsByTitle: {
      [normCaseName(ranked[2].title)]: { available: true, news24h: 4, priorCount: 7 },
    },
  };
  tied.newsAvailable = true;
  const board = risingBoard(ranked, sampleTrends, '2026-12-16', phases, tied, { asOf: '2026-12-17' });
  assert.equal(board.spikeDayTiebreakUsed, true);
  assert.deepEqual(board.rising.map((r) => r.title), [
    'The Lindsay Clancy case',
    'The Richard Glossip case',
    'The Idaho student murders: the Bryan Kohberger case',
  ]);
  assert.equal(board.rising[0].signalCount, 4);
  assert.equal(board.rising[1].signalCount, 2);
  assert.equal(board.rising[1].speed, board.rising[2].speed);
  assert.equal(board.rising[1].spikeDayProximity, 100);
  assert.equal(board.rising[2].spikeDayProximity, 90.8);
  assert.equal(board.rising[1].currentLevel, board.rising[2].currentLevel);
  assert.equal(board.rising[1].tiebreakValue, round1(board.rising[1].currentLevel + 100));
  assert.ok(board.rising[1].tiebreakValue > board.rising[2].tiebreakValue);
  assert.equal(board.rising[1].rise, 4);
  assert.equal(board.rising[1].internalTrendsRise, 4);
  assert.equal(board.rising[1].deltaBasis, 'since-last-peak');
  assert.equal(board.rising[1].avg7, 2);
  assert.equal(board.rising[1].phaseLabel, 'Building up');

  const fasterLater = {
    radarAvailable: true,
    newsAvailable: false,
    metaAvailable: false,
    radarByTitle: {
      [normCaseName(ranked[0].title)]: { posts24h: 10, pctRise: 10, avg7: 4 },
      [normCaseName(ranked[1].title)]: { posts24h: 10, pctRise: 80, avg7: 4 },
    },
  };
  const speedBoard = risingBoard(ranked.slice(0, 2), sampleTrends, '2026-12-16', phases, fasterLater, { asOf: '2026-12-17' });
  assert.equal(speedBoard.spikeDayTiebreakUsed, false);
  assert.equal(speedBoard.rising[0].title, 'The Idaho student murders: the Bryan Kohberger case');
  assert.ok(speedBoard.rising[0].speed > speedBoard.rising[1].speed);
  assert.equal(speedBoard.rising[1].spikeDayProximity, 100);

  const missed = {
    radarAvailable: true,
    newsAvailable: false,
    metaAvailable: false,
    radarByTitle: {
      [normCaseName('The Richard Glossip case')]: { posts24h: 6, pctRise: 320, avg7: 1 },
    },
  };
  const flatSeries = { lastFullDay: '2026-12-16', top5: [], solo: { glossip: [8, 8, 8, 8, 4, 4, 4, 2, 2, 2] } };
  const flatRanked = [{ ...row('glossip', 'The Richard Glossip case', 0, 'solo'), scale: 'solo' }];
  const empty = risingBoard(flatRanked, flatSeries, '2026-12-16', phases, missed, { asOf: '2026-12-17' });
  assert.equal(empty.spikeDayTiebreakUsed, false);
  assert.equal(empty.flatBoardFallback, true);
  assert.equal(empty.rising.length, 1);
  assert.equal(empty.rising[0].title, 'The Richard Glossip case');
  assert.equal(empty.rising[0].flatBoardFallback, true);
  assert.ok(empty.rising[0].signalCount < 2);
  assert.equal(empty.rising[0].deltaBasis, 'since-last-peak');
  assert.equal(empty.rising[0].spikeDayProximity, 100);
  assert.equal(empty.rising[0].blendedValue, 2);
  assert.equal(empty.rising[0].peakValue, 8);
  assert.equal(empty.rising[0].sincePeakDelta, -6);
  assert.equal(empty.rising[0].tiebreakValue, round1(empty.rising[0].currentLevel + 100));
  const inspected = caseDeltaFeed(flatRanked, flatSeries, missed, { asOf: '2026-12-17' });
  assert.equal(inspected.length, 1);
  assert.equal(inspected[0].spikeDayProximity, 100);
  assert.equal(inspected[0].tiebreakValue, round1(inspected[0].currentLevel + 100));
  assert.equal(inspected[0].blendedValue, 2);
  assert.equal(inspected[0].peakValue, 8);
  assert.equal(inspected[0].sincePeakDelta, -6);
});

test('a flat board keeps 2-of-4 movers in front and fills open slots by current level plus spike-day proximity', () => {
  const asOf = '2026-12-17';
  const sampleTrends = {
    lastFullDay: '2026-12-16',
    top5: [],
    solo: {
      mover: [10, 10],
      glossip: [8, 8, 8, 8, 4, 4, 4, 2, 2, 2],
      kohberger: [20, 20],
      clancy: [50, 40],
      quiet: [1, 1],
    },
  };
  const row = (trendKey, title, i) => ({
    trendKey, title, phase: 'buildup', status: 'S', avg7: 1, scale: 'solo', rank: i + 1, _i: i, checked: '2026-12-16',
  });
  const ranked = [
    row('mover', 'Quiet mover', 0),
    row('glossip', 'The Richard Glossip case', 1),
    row('kohberger', 'The Idaho student murders: the Bryan Kohberger case', 2),
    { ...row('clancy', 'The Lindsay Clancy case', 3), phaseLabel: 'Expected to Rise — media coverage' },
    row('quiet', 'No spike quiet', 4),
  ];
  const phases = [{ key: 'buildup', label: 'Building up' }];
  const pair = (title, posts24h, pctRise, news24h) => ({
    radar: { posts24h, pctRise, avg7: 4 },
    news: { available: true, news24h, priorCount: 7 },
    title,
  });
  const externalFor = (pairs) => ({
    radarAvailable: true,
    newsAvailable: true,
    metaAvailable: false,
    radarByTitle: Object.fromEntries(pairs.map((p) => [normCaseName(p.title), p.radar])),
    newsByTitle: Object.fromEntries(pairs.map((p) => [normCaseName(p.title), p.news])),
  });
  const one = risingBoard(ranked, sampleTrends, '2026-12-16', phases, externalFor([
    pair('Quiet mover', 10, 40, 4),
  ]), { asOf });
  assert.equal(one.flatBoardFallback, true);
  assert.equal(one.spikeDayTiebreakUsed, false);
  assert.equal(one.rising.length, 3);
  assert.equal(one.rising[0].title, 'Quiet mover');
  assert.equal(one.rising[0].flatBoardFallback, false);
  assert.ok(one.rising[0].signalCount >= 2);
  assert.equal(one.rising[0].deltaBasis, 'since-last-peak');
  assert.equal(typeof one.rising[0].sincePeakDelta, 'number');
  assert.ok(one.rising[0].tiebreakValue < one.rising[1].tiebreakValue);
  assert.deepEqual(one.rising.slice(1).map((r) => r.title), [
    'The Lindsay Clancy case',
    'The Idaho student murders: the Bryan Kohberger case',
  ]);
  assert.equal(one.rising[1].flatBoardFallback, true);
  assert.equal(one.rising[1].phase, 'buildup');
  assert.equal(one.rising[1].phaseLabel, 'Expected to Rise — media coverage');
  assert.equal(one.rising[1].sincePeakDelta, -10);
  assert.equal(one.rising[1].sincePeakPct, -20);
  assert.equal(one.rising[1].currentLevel, 40);
  assert.equal(one.rising[1].spikeDayProximity, 81.7);
  assert.equal(one.rising[1].tiebreakValue, round1(40 + 81.7));
  assert.equal(one.rising[2].flatBoardFallback, true);
  assert.equal(one.rising[2].sincePeakDelta, 0);
  assert.equal(one.rising[2].sincePeakPct, 0);
  assert.equal(one.rising[2].currentLevel, 20);
  assert.equal(one.rising[2].spikeDayProximity, 90.8);
  assert.equal(one.rising[2].tiebreakValue, round1(20 + 90.8));
  assert.ok(one.rising.slice(1).every((r) => r.signalCount < 2 && r.deltaBasis === 'since-last-peak'));
  assert.equal(one.rising.find((r) => r.title === 'The Richard Glossip case'), undefined);

  const two = risingBoard(ranked, sampleTrends, '2026-12-16', phases, externalFor([
    pair('Quiet mover', 10, 40, 4),
    pair('No spike quiet', 11, 5, 5),
  ]), { asOf });
  assert.equal(two.flatBoardFallback, true);
  assert.equal(two.rising.length, 3);
  assert.deepEqual(two.rising.map((r) => r.flatBoardFallback), [false, false, true]);
  assert.deepEqual(two.rising.map((r) => r.title), [
    'No spike quiet',
    'Quiet mover',
    'The Lindsay Clancy case',
  ]);
  assert.equal(two.rising[2].sincePeakDelta, -10);
  assert.equal(two.rising[2].tiebreakValue, round1(two.rising[2].currentLevel + two.rising[2].spikeDayProximity));

  const nonePassed = risingBoard(ranked.slice(1), sampleTrends, '2026-12-16', phases, {}, { asOf });
  assert.equal(nonePassed.flatBoardFallback, true);
  assert.equal(nonePassed.spikeDayTiebreakUsed, false);
  assert.deepEqual(nonePassed.rising.map((r) => r.title), [
    'The Lindsay Clancy case',
    'The Idaho student murders: the Bryan Kohberger case',
    'The Richard Glossip case',
  ]);
  assert.ok(nonePassed.rising.every((r) => r.flatBoardFallback === true && r.deltaBasis === 'since-last-peak' && typeof r.sincePeakDelta === 'number'));
  assert.equal(nonePassed.rising[0].phaseLabel, 'Expected to Rise — media coverage');
  assert.equal(nonePassed.rising[2].sincePeakDelta, -6);
  assert.equal(nonePassed.rising[2].sincePeakPct, -75);
  assert.equal(nonePassed.rising[2].currentLevel, 2);
  assert.equal(nonePassed.rising[2].spikeDayProximity, 100);
  assert.equal(nonePassed.rising[2].tiebreakValue, 102);

  const three = risingBoard(ranked, sampleTrends, '2026-12-16', phases, externalFor([
    pair('Quiet mover', 10, 40, 4),
    pair('The Richard Glossip case', 12, 10, 6),
    pair('No spike quiet', 11, 5, 5),
  ]), { asOf });
  assert.equal(three.flatBoardFallback, false);
  assert.deepEqual(three.rising.map((r) => r.title), [
    'The Richard Glossip case',
    'No spike quiet',
    'Quiet mover',
  ]);
  assert.ok(three.rising.every((r) => r.flatBoardFallback === false && r.signalCount >= 2 && r.deltaBasis === 'since-last-peak'));
  assert.equal(three.rising.find((r) => r.title === 'The Lindsay Clancy case'), undefined);
  assert.equal(three.rising[0].dailyDirection === 'up' || three.rising[0].dailyDirection === 'down' || three.rising[0].dailyDirection === 'flat', true);
  assert.equal(typeof three.rising[0].dailyMove, 'number');
});

function classList(start) {
  const names = new Set(start);
  return {
    names,
    remove(...xs) { xs.forEach((x) => names.delete(x)); },
    add(...xs) { xs.forEach((x) => names.add(x)); },
  };
}

function moveEl(title, { peakText = '−1.0', state = 'cool', dayText = ', ↓', srPeak = '1.0 below previous peak', srDay = ', down 1.0 from the previous day' } = {}) {
  const attrs = new Map([
    ['data-trend-title', title],
    ['data-sr-peak', srPeak],
    ['data-sr-day', srDay],
    ['data-title-peak', 'Current 9.0 versus previous peak 10.0. 1.0 below previous peak.'],
    ['data-title-day', ' Daily move −1.0.'],
    ['title', 'fallback'],
  ]);
  const kids = {
    '[data-peak]': { textContent: peakText, classList: classList(['trend-card__peak', `trend-card__peak--${state}`]) },
    '[data-day]': { textContent: dayText },
    '[data-sr]': { textContent: `${srPeak}${srDay}` },
  };
  return {
    getAttribute: (k) => attrs.get(k) ?? null,
    setAttribute: (k, v) => attrs.set(k, String(v)),
    querySelector: (sel) => kids[sel] || null,
  };
}

test('peak versus previous peak is red when cooling and green at or above the peak, then the daily arrow', () => {
  const cool = peakDayMove({ sincePeakDelta: -10, blendedValue: 10, peakValue: 20, peakDate: '2026-12-15', dailyMove: -10, previousDayValue: 20 });
  assert.equal(cool.peakText, '−10.0');
  assert.equal(cool.state, 'cool');
  assert.equal(cool.dayText, '↓ 10.0');
  assert.match(cool.sr, /10\.0 below previous peak, down 10\.0 from the previous day/);

  const atPeakUp = peakDayMove({ sincePeakDelta: 0, blendedValue: 20, peakValue: 20, peakDate: '2026-12-16', dailyMove: 8, previousDayValue: 12 });
  assert.equal(atPeakUp.peakText, '0.0');
  assert.equal(atPeakUp.state, 'rise');
  assert.equal(atPeakUp.dayText, '↑ 8.0');
  assert.match(atPeakUp.sr, /at previous peak, up 8\.0 from the previous day/);

  const above = peakDayMove({ sincePeakDelta: 2.5, blendedValue: 12.5, peakValue: 10, dailyMove: 2.5, previousDayValue: 10 });
  assert.equal(above.state, 'rise');
  assert.equal(above.peakText, '+2.5');
  assert.equal(above.dayText, '↑ 2.5');

  const flat = peakDayMove({ sincePeakDelta: -4, blendedValue: 6, peakValue: 10, dailyMove: 0, previousDayValue: 6 });
  assert.equal(flat.state, 'cool');
  assert.equal(flat.dayText, '→ 0.0');
  assert.match(flat.sr, /unchanged from the previous day/);

  const noDay = peakDayMove({ sincePeakDelta: 0, blendedValue: 10, peakValue: 10 });
  assert.equal(noDay.dayText, '');
  assert.equal(noDay.state, 'rise');
  const blownMove = peakDayMove({ sincePeakDelta: 0, blendedValue: 2329.2, peakValue: 2329.2, dailyMove: 2329.2, previousDayValue: 0 });
  assert.equal(blownMove.dayText, '');
  assert.doesNotMatch(blownMove.sr, /2329\.2/);
  assert.doesNotMatch(blownMove.title, /2329\.2/);
  assert.equal(peakDayMove({ sincePeakDelta: null }), null);
  assert.equal(viewFromFeedRow({ title: 'Demo', sincePeakDelta: '-4.2', dailyMove: '3.8', blendedValue: '15.8', peakValue: '20', previousDayValue: '12' }).dayText, '↑ 3.8');
  assert.equal(viewFromFeedRow({ title: 'The Richard Glossip case', sincePeakDelta: 0, dailyMove: 2329.2, blendedValue: 2329.2, peakValue: 2329.2, previousDayValue: 0 }), null);
  assert.equal(viewFromFeedRow({ title: 'Demo' }), null);
});

test('the trending page pulls the live medals feed first and keeps the painted fallback when that pull fails', async () => {
  assert.equal(TRENDING_MEDALS_URL, 'https://cassiancreed.com/trending-medals.json');
  const page = readFileSync(new URL('../src/pages/trending.astro', import.meta.url), 'utf8')
    + readFileSync(new URL('../src/components/TrendCaseCard.astro', import.meta.url), 'utf8');
  assert.match(page, /applyLiveTrendMoves/);
  assert.match(page, /data-trend-move/);
  assert.match(page, /trend-card__peak--cool/);
  assert.match(page, /trend-card__peak--rise/);
  assert.match(page, /rankTrendingHybrid/);
  assert.match(page, /headlineStatFor/);
  assert.match(page, /HYBRID_SOURCE_LABEL/);
  assert.match(page, /Most searched right now/);
  assert.match(page, /Fastest rising/);
  assert.doesNotMatch(page, /rankByFollowing/);
  assert.doesNotMatch(page, /data\.updatedText = |updated": "2026-12-17"/);

  const title = 'The Lindsay Clancy case';
  const el = moveEl(title);
  const doc = { querySelectorAll: () => [el] };
  const body = {
    medals: [{ title, medal: 'gold', avg7: 40 }],
    rising: [{ title, sincePeakDelta: -3, dailyMove: -1, blendedValue: 17, peakValue: 20, previousDayValue: 18, peakDate: '2026-12-14' }],
    cases: [{ title, sincePeakDelta: -10, dailyMove: 2, blendedValue: 10, peakValue: 20, previousDayValue: 8, peakDate: '2026-12-15' }],
  };
  assert.equal(indexFeed(body).get(normCaseName(title)).dailyMove, 2);
  assert.equal(applyLiveBoard(doc, body), 1);
  assert.equal(el.querySelector('[data-peak]').textContent, '−10.0');
  assert.ok(el.querySelector('[data-peak]').classList.names.has('trend-card__peak--cool'));
  assert.equal(el.querySelector('[data-day]').textContent, '↑ 2.0');
  assert.match(el.querySelector('[data-sr]').textContent, /10\.0 below previous peak, up 2\.0 from the previous day/);

  const partial = moveEl(title);
  const oldDay = partial.querySelector('[data-day]').textContent;
  const oldSrDay = partial.getAttribute('data-sr-day');
  assert.equal(patchMoveElement(partial, { title, sincePeakDelta: 0, blendedValue: 20, peakValue: 20, peakDate: '2026-12-16' }), true);
  assert.equal(partial.querySelector('[data-peak]').textContent, '0.0');
  assert.ok(partial.querySelector('[data-peak]').classList.names.has('trend-card__peak--rise'));
  assert.equal(partial.querySelector('[data-day]').textContent, oldDay);
  assert.equal(partial.getAttribute('data-sr-day'), oldSrDay);
  assert.match(partial.querySelector('[data-sr]').textContent, /at previous peak, down 1\.0 from the previous day/);

  const untouched = moveEl('Other case');
  const before = untouched.querySelector('[data-peak]').textContent;
  assert.equal(await applyLiveTrendMoves({ querySelectorAll: () => [untouched] }, async () => { throw new Error('offline'); }), 0);
  assert.equal(untouched.querySelector('[data-peak]').textContent, before);
  assert.equal(await fetchLiveMedals(TRENDING_MEDALS_URL, async () => ({ ok: false, json: async () => ({}) })), null);
  assert.equal(await fetchLiveMedals(TRENDING_MEDALS_URL, async () => ({ ok: true, json: async () => [] })), null);
  assert.equal(await fetchLiveMedals(TRENDING_MEDALS_URL, async () => { throw new Error('preview'); }), null);

  let requested = null;
  const live = await applyLiveTrendMoves(doc, async (url) => {
    requested = url;
    return { ok: true, json: async () => body };
  });
  assert.equal(requested, TRENDING_MEDALS_URL);
  assert.equal(live, 1);

  const ranked = rankCases(cards.cases, trends);
  const feed = caseDeltaFeed(ranked, trends, {});
  assert.ok(feed.some((row) => row.dailyMove != null && row.dailyDirection));
  assert.ok(feed.every((row) => Object.prototype.hasOwnProperty.call(row, 'dailyMove')));
  assert.ok(feed.every((row) => row.sincePeakDelta == null || row.peakValue != null));
});

test('a news percent off a sub-one-story baseline does not become a four-digit daily move', () => {
  assert.equal(HYBRID_SOURCE_LABEL, 'Google Trends, Grok Radar, Meta Radar, and X posts');
  const unstable = newsSignal({ news24h: 97, priorCount: 3 });
  assert.equal(unstable.rising, true);
  assert.equal(unstable.pctUnstable, true);
  assert.ok(unstable.pctRise > 1000);

  const blown = sincePeakFor(peakCase(), peakTrends([100, 0, 0, 0, 20]), {
    radarAvailable: true,
    newsAvailable: true,
    radarByTitle: { [normCaseName('Demo')]: { posts24h: 111, pctRise: 558.5, avg7: 16.86 } },
    newsByTitle: { [normCaseName('Demo')]: { available: true, news24h: 97, priorCount: 3 } },
  });
  assert.notEqual(blown.dailyMove, 2329.2);
  assert.ok(Math.abs(blown.dailyMove) < 1000);
  assert.equal(blown.blendSources.includes('news'), false);
  assert.equal(blown.proprietaryMeanPct, 558.5);

  const ranked = rankCases(cards.cases, trends).filter((c) => c.scale === 'shared').slice(0, TOP_CASES_LIMIT);
  assert.equal(ranked.length, 5);
  assert.ok(ranked.every((c, i) => i === 0 || c.avg7 <= ranked[i - 1].avg7));
  const hybrid = rankTrendingHybrid(rankCases(cards.cases, trends), trends, cards.updated, cards.phases, {
    radarAvailable: true,
    newsAvailable: false,
    metaAvailable: false,
    radarByTitle: {
      [normCaseName('The Lindsay Clancy case')]: { posts24h: 20, pctRise: 15.6, avg7: 4 },
      [normCaseName('The Richard Glossip case')]: { posts24h: 12, pctRise: 40, avg7: 2 },
    },
  }, { asOf: '2026-12-17' });
  assert.ok(hybrid.every((row) => row.flatBoardFallback !== true));
  assert.ok(hybrid.length <= 5);
  assert.ok(hybrid.every((row) => isFastestRisingGainer(row)));
});

test('fastest rising excludes a negative headline and a Past the peak badge', () => {
  assert.equal(isPastThePeakText('Past the peak'), true);
  assert.equal(isPastThePeakText('PAST THE PEAK'), true);
  assert.equal(isPastThePeakText('past the peak'), true);
  assert.equal(isPastThePeakText('  Past   the   Peak. '), true);
  assert.equal(isPastThePeakText('past-the-peak'), true);
  assert.equal(isPastThePeakText('Building up'), false);
  assert.equal(isPastThePeakText('In the spotlight now'), false);
  assert.equal(isPastThePeakText('Expected to Rise — prior to sentencing'), false);
  assert.equal(isPastThePeakText(''), false);

  const snapshot = read('grok-radar.snapshot.json');
  const metaSnapshot = read('meta-radar.snapshot.json');
  const batch = newestRadarBatch(radarRowsFromSnapshot(snapshot));
  const radarByTitle = {};
  for (const row of batch.rows) radarByTitle[normCaseName(row.case)] = row;
  const metaByTitle = {};
  for (const row of metaRowsFromSnapshot(metaSnapshot)) metaByTitle[normCaseName(row.case)] = row;
  const mild = [10, 10, 10, 10, 10, 10, 10, 11, 11, 11];
  const ranked = rankCases(cards.cases, trends);
  const searched = ranked.filter((c) => c.scale === 'shared').slice(0, TOP_CASES_LIMIT);
  assert.deepEqual(searched.map((c) => c.title), [
    'The Luigi Mangione federal sentencing',
    'The Lindsay Clancy case',
    'The Richard Glossip case',
    'The Delphi murders: the Richard Allen appeal',
    'The Susan Smith parole hearing',
  ]);
  const extra = [
    { trendKey: 'neghead', title: 'Negative headline gainer', phase: 'buildup', status: 'STILL BUILDING', avg7: 11, scale: 'solo', rank: 20, _i: 20, checked: '2026-12-16' },
    { trendKey: 'peakbadge', title: 'Catalog past the peak gainer', phase: 'fade', status: 'HEARING DONE', avg7: 11, scale: 'solo', rank: 21, _i: 21, checked: '2026-12-16' },
    { trendKey: 'variantbadge', title: 'Variant past the peak gainer', phase: 'buildup', phaseLabel: 'PAST THE PEAK', status: 'HEARING DONE', avg7: 11, scale: 'solo', rank: 22, _i: 22, checked: '2026-12-16' },
    { trendKey: 'statusbadge', title: 'Status past the peak gainer', phase: 'buildup', phaseLabel: 'Building up', status: 'pAsT   tHe   PeAk', avg7: 11, scale: 'solo', rank: 23, _i: 23, checked: '2026-12-16' },
  ];
  radarByTitle[normCaseName('Negative headline gainer')] = { posts24h: 0, pctRise: -100, avg7: 1 };
  radarByTitle[normCaseName('Catalog past the peak gainer')] = { posts24h: 20, pctRise: 40, avg7: 4 };
  radarByTitle[normCaseName('Variant past the peak gainer')] = { posts24h: 20, pctRise: 40, avg7: 4 };
  radarByTitle[normCaseName('Status past the peak gainer')] = { posts24h: 20, pctRise: 40, avg7: 4 };
  const newsRow = { available: true, provider: 'gdelt', news24h: 6, priorCount: 7 };
  const newsByTitle = {};
  for (const c of ranked) newsByTitle[normCaseName(c.title)] = { available: false };
  newsByTitle[normCaseName('The Susan Smith parole hearing')] = newsRow;
  for (const c of extra) newsByTitle[normCaseName(c.title)] = newsRow;
  const external = {
    radarAvailable: true,
    newsAvailable: true,
    metaAvailable: true,
    radarByTitle,
    metaByTitle,
    newsByTitle,
  };
  const trendsPlus = { ...trends, solo: { ...trends.solo, neghead: mild, peakbadge: mild, variantbadge: mild, statusbadge: mild } };
  const pool = ranked.concat(extra);
  const board = risingBoard(pool, trendsPlus, cards.updated, cards.phases, external, { asOf: '2026-12-17' });
  const smith = board.rising.find((row) => row.title === 'The Susan Smith parole hearing');
  assert.ok(smith);
  assert.equal(smith.flatBoardFallback, false);
  assert.ok(smith.speed > 0);
  assert.equal(smith.phaseLabel, 'Past the peak');
  const smithHeadline = headlineStatFor(smith, smith);
  assert.equal(smithHeadline.n, 100);
  assert.equal(smithHeadline.text, '+100.0%');
  assert.match(smithHeadline.label, /X posts/);
  assert.equal(smith.grokRadar.posts24h, 4);
  assert.equal(isFastestRisingGainer(smith), false);

  const negativeOnly = board.rising.find((row) => row.title === 'Negative headline gainer');
  assert.equal(negativeOnly.phaseLabel, 'Building up');
  assert.equal(headlineStatFor(negativeOnly, negativeOnly).n < 0, true);
  assert.equal(isPastThePeakText(negativeOnly.phaseLabel), false);
  assert.equal(isPastThePeakText(negativeOnly.status), false);
  assert.equal(isFastestRisingGainer(negativeOnly), false);

  for (const title of ['Catalog past the peak gainer', 'Variant past the peak gainer', 'Status past the peak gainer']) {
    const row = board.rising.find((item) => item.title === title);
    assert.ok(row, title);
    assert.equal(row.flatBoardFallback, false);
    assert.ok(headlineStatFor(row, row).n > 0, title);
    assert.equal(isFastestRisingGainer(row), false, title);
  }
  assert.equal(isPastThePeakText(board.rising.find((row) => row.title === 'Catalog past the peak gainer').phaseLabel), true);
  assert.equal(isPastThePeakText(board.rising.find((row) => row.title === 'Variant past the peak gainer').phaseLabel), true);
  assert.equal(isPastThePeakText(board.rising.find((row) => row.title === 'Status past the peak gainer').status), true);

  const hybrid = rankTrendingHybrid(pool, trendsPlus, cards.updated, cards.phases, external, { asOf: '2026-12-17' });
  const titles = hybrid.map((row) => row.title);
  assert.equal(titles.includes('The Susan Smith parole hearing'), false);
  assert.equal(titles.includes('Negative headline gainer'), false);
  assert.equal(titles.includes('Catalog past the peak gainer'), false);
  assert.equal(titles.includes('Variant past the peak gainer'), false);
  assert.equal(titles.includes('Status past the peak gainer'), false);
  assert.equal(titles.includes('The Richard Glossip case'), true);
  assert.equal(titles.includes('The Lindsay Clancy case'), true);
  assert.ok(hybrid.every((row) => {
    const hero = headlineStatFor(row, row);
    return row.speed > 0 && !(hero?.kind === 'pct' && hero.n < 0) && !isPastThePeakText(row.phaseLabel) && !isPastThePeakText(row.status);
  }));
  const glossip = hybrid.find((row) => row.title === 'The Richard Glossip case');
  const clancy = hybrid.find((row) => row.title === 'The Lindsay Clancy case');
  assert.ok(headlineStatFor(glossip, glossip).n > 0);
  assert.ok(headlineStatFor(clancy, clancy).n > 0);
  assert.deepEqual(searched.map((c) => c.title), rankCases(cards.cases, trends).filter((c) => c.scale === 'shared').slice(0, TOP_CASES_LIMIT).map((c) => c.title));
});
