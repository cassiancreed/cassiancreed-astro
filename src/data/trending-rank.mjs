// JOB 234-1211 (Dec 11, 2026): one ranking for the Trending page, its medals feed and the build check.
// Rank = search interest in the past 7 days (Google Trends, U.S.).
// 1) The five cases on the shared chart (trends.top5) come first, ordered by their shared 7-day average
//    (one scale, so they can be compared). 2) Then every other card with a solo chart, by its solo 7-day
//    average (each solo chart has its own scale, so this order is rough). 3) Cards with no chart go last.
// Ties keep the order in trending.json.
export const avg7 = (vals) => (Array.isArray(vals) && vals.length ? vals.slice(-7).reduce((a, b) => a + b, 0) / Math.min(7, vals.length) : 0);

export function rankCases(cases, trends) {
  const top5 = trends.top5 || [];
  const scored = cases.map((c, i) => {
    const k = c.trendKey;
    let tier = 2, score = 0;
    if (k && top5.includes(k) && trends.shared && trends.shared[k]) { tier = 0; score = avg7(trends.shared[k]); }
    else if (k && trends.solo && trends.solo[k]) { tier = 1; score = avg7(trends.solo[k]); }
    return { ...c, _tier: tier, _score: score, _i: i };
  });
  scored.sort((a, b) => a._tier - b._tier || b._score - a._score || a._i - b._i);
  return scored.map((c, i) => ({ ...c, rank: i + 1, avg7: Math.round(c._score * 10) / 10, scale: c._tier === 0 ? 'shared' : c._tier === 1 ? 'solo' : 'none' }));
}

export const MEDALS = ['gold', 'silver', 'bronze'];
export const MEDAL_ICON = { gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' };

// JOB 479: the feed's `rising` list is separate from the medals.
// Medals (BIGGEST) stay the 7-day average in rankCases. Do not change that.
// Signal A reuses recentRise: last 3 full days minus the 7 days before them,
// on the same series rankCases uses (shared chart for a top-5 case, otherwise
// that case's own chart). A positive result means Google Trends says it is rising.
// Signals B and C are counted in the caller (Grok Radar and news) and passed in.
// A case is listed only when at least 2 of the 3 signals agree. B and C also
// have minimum floors: under 10 X posts in 24h, or under 3 news stories in 24h,
// that signal does not agree no matter how large its percent rise is.
export const X_POSTS_24H_FLOOR = 10;
export const NEWS_24H_FLOOR = 3;
export const RISING_SIGNALS_REQUIRED = 2;

export const RISING_BY = 'Hybrid 2-of-3. A case is listed only when at least 2 signals agree it is rising: (A) Google Trends, U.S., last 3 full days above the 7 days before them; (B) Grok Radar, X posts in 24 hours at least 10 and percent rise above 0; (C) at least 3 news stories in the last 24 hours and above the prior 7-day daily baseline. Fewer than 10 X posts, or fewer than 3 news stories, does not count toward the 2. Ordered by how many signals agreed, then by the average percent rise of those signals. The rise field is still the Google Trends point change.';

export const RISING_FLOORS = {
  xPosts24h: X_POSTS_24H_FLOOR,
  news24h: NEWS_24H_FLOOR,
  signalsRequired: RISING_SIGNALS_REQUIRED,
  signalsOf: 3,
};

export function recentRise(vals) {
  if (!Array.isArray(vals) || vals.length < 4) return null;
  const last3 = vals.slice(-3);
  const prior = vals.slice(Math.max(0, vals.length - 10), -3);
  if (!prior.length) return null;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.round((mean(last3) - mean(prior)) * 10) / 10;
}

export function normCaseName(s) {
  return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function seriesFor(c, trends) {
  const k = c.trendKey;
  if (!k || !trends) return null;
  if (c.scale === 'shared' && trends.shared && trends.shared[k]) return trends.shared[k];
  if (c.scale === 'solo' && trends.solo && trends.solo[k]) return trends.solo[k];
  return null;
}

function finiteOrNull(n) {
  const x = typeof n === 'number' ? n : Number(n);
  return Number.isFinite(x) ? x : null;
}

// Signal A. `rise` matches recentRise exactly. Rising means that number is above 0.
export function trendsSignal(vals) {
  const rise = recentRise(vals);
  if (rise == null) return { available: false, rising: false, rise: null, pctRise: null };
  const last3 = vals.slice(-3);
  const prior = vals.slice(Math.max(0, vals.length - 10), -3);
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const base = mean(prior);
  const recent = mean(last3);
  const fromZero = !(base > 0) && rise > 0;
  const pctRise = base > 0 ? Math.round(((recent - base) / base) * 1000) / 10 : null;
  return { available: true, rising: rise > 0, rise, pctRise, ...(fromZero ? { fromZero: true } : {}) };
}

// Signal B. The floor is posts24h >= 10. Percent rise must be > 0. 9 posts does not count.
export function grokSignal(row, { available = true } = {}) {
  if (!available) return { available: false, rising: false, posts24h: null, pctRise: null, floor: X_POSTS_24H_FLOOR };
  if (!row) {
    return { available: true, inBatch: false, rising: false, posts24h: null, avg7: null, pctRise: null, metFloor: false, positive: false, floor: X_POSTS_24H_FLOOR };
  }
  const posts24h = finiteOrNull(row.posts24h);
  const rawPct = row.pctRise == null || row.pctRise === '' ? null : String(row.pctRise).replace(/%/g, '').trim();
  const pctRise = rawPct == null ? null : finiteOrNull(rawPct);
  const metFloor = posts24h != null && posts24h >= X_POSTS_24H_FLOOR;
  const positive = pctRise != null && pctRise > 0;
  return {
    available: true,
    inBatch: true,
    rising: metFloor && positive,
    posts24h,
    avg7: finiteOrNull(row.avg7),
    pctRise,
    metFloor,
    positive,
    floor: X_POSTS_24H_FLOOR,
    ...(row.rank == null || row.rank === '' ? {} : { rank: finiteOrNull(row.rank) }),
  };
}

// Signal C. The floor is news24h >= 3. Rise is news24h minus the prior-7-day daily average, and it must be positive.
// When priorCount is present it wins over a pre-rounded baseline, so 3 stories against exactly 3.0 does not pass.
export function newsSignal(row, { available = true } = {}) {
  if (!available) return { available: false, rising: false, news24h: null, priorCount: null, baselineDaily: null, floor: NEWS_24H_FLOOR };
  const news24h = finiteOrNull(row?.news24h);
  const priorCount = finiteOrNull(row?.priorCount);
  const givenBaseline = finiteOrNull(row?.baselineDaily);
  const baseline = priorCount != null ? priorCount / 7 : givenBaseline;
  const metFloor = news24h != null && news24h >= NEWS_24H_FLOOR;
  const positive = news24h != null && baseline != null && news24h > baseline;
  const rising = metFloor && positive;
  const fromZero = rising && !(baseline > 0);
  const pctRise = baseline != null && baseline > 0 && news24h != null ? Math.round(((news24h - baseline) / baseline) * 1000) / 10 : null;
  return {
    available: true,
    rising,
    news24h,
    priorCount,
    baselineDaily: baseline == null ? null : Math.round(baseline * 100) / 100,
    metFloor,
    positive,
    floor: NEWS_24H_FLOOR,
    ...(pctRise == null ? {} : { pctRise }),
    ...(fromZero ? { fromZero: true } : {}),
  };
}

function newsForCase(external, key) {
  if (external.newsAvailable !== true) return newsSignal(null, { available: false });
  const row = external.newsByTitle?.[key];
  if (!row || row.available === false) return newsSignal(null, { available: false });
  return newsSignal(row, { available: true });
}

export function caseSignals(c, trends, external = {}) {
  const googleTrends = trendsSignal(seriesFor(c, trends));
  const key = normCaseName(c.title);
  const grokRadar = grokSignal(external.radarAvailable === true ? external.radarByTitle?.[key] : undefined, { available: external.radarAvailable === true });
  const news = newsForCase(external, key);
  const signals = [];
  if (googleTrends.rising) signals.push('googleTrends');
  if (grokRadar.rising) signals.push('grokRadar');
  if (news.rising) signals.push('news');
  return { googleTrends, grokRadar, news, signals, signalCount: signals.length, qualifies: signals.length >= RISING_SIGNALS_REQUIRED };
}

function signalPct(detail) {
  if (!detail?.rising || !Number.isFinite(detail.pctRise)) return null;
  return detail.pctRise;
}

function averageSpeed(sig) {
  const ps = [signalPct(sig.googleTrends), signalPct(sig.grokRadar), signalPct(sig.news)].filter((n) => n != null);
  if (!ps.length) return 0;
  return Math.round((ps.reduce((a, b) => a + b, 0) / ps.length) * 10) / 10;
}

const scaleRank = (s) => (s === 'shared' ? 0 : s === 'solo' ? 1 : 2);

export function risingCases(ranked, trends, external = {}) {
  const rows = [];
  for (const c of ranked) {
    const sig = caseSignals(c, trends, external);
    if (!sig.qualifies) continue;
    rows.push({ ...c, rise: sig.googleTrends.rise, speed: averageSpeed(sig), sig });
  }
  rows.sort((a, b) => b.sig.signalCount - a.sig.signalCount || b.speed - a.speed || scaleRank(a.scale) - scaleRank(b.scale) || a._i - b._i);
  return rows;
}

export function risingHeader(external = {}) {
  return {
    risingBy: RISING_BY,
    risingFloors: RISING_FLOORS,
    risingSignals: {
      googleTrends: { id: 'A', available: true, method: 'last 3 full days minus the 7 days before them' },
      grokRadar: {
        id: 'B',
        available: external.radarAvailable === true,
        source: external.radarSource || 'unavailable',
        batch: external.radarBatch || null,
        capturedAt: external.radarCapturedAt || null,
        floor: X_POSTS_24H_FLOOR,
        rule: 'X posts 24h >= 10 and % rise > 0',
      },
      news: {
        id: 'C',
        available: external.newsAvailable === true,
        source: external.newsSource || 'unavailable',
        checkedAt: external.newsCheckedAt || null,
        floor: NEWS_24H_FLOOR,
        baseline: 'story count in the prior 7 days, divided by 7',
        rule: 'news24h >= 3 and news24h above that daily baseline',
      },
    },
  };
}

// Public rising rows for trending-medals.json. `rank` is the same 7-day search
// rank as the medals (not a renumbering). Array order is the rising order.
// Legacy fields (title, avg7, rank, phase, rise, url) stay so NEP Watch Code.gs
// can keep reading rising.slice(0, 3). Extra signal fields are additive.
export function risingFeed(ranked, trends, updated, phases = [], external = {}) {
  const label = Object.fromEntries((phases || []).map((p) => [p.key, p.label]));
  return risingCases(ranked, trends, external).map((c) => {
    // phase stays the catalog key. phaseLabel is the tag text, and a card may override it.
    const phaseLabel = c.phaseLabel || label[c.phase];
    const row = {
      rank: c.rank,
      title: c.title,
      phase: c.phase,
      ...(phaseLabel ? { phaseLabel } : {}),
      status: c.status,
      avg7: c.avg7,
      rise: c.rise,
      scale: c.scale,
      checked: c.checked || updated,
      url: 'https://cassiancreed.com/trending/',
      signals: c.sig.signals,
      signalCount: c.sig.signalCount,
      speed: c.speed,
      googleTrends: c.sig.googleTrends,
      grokRadar: c.sig.grokRadar,
      news: c.sig.news,
    };
    return row;
  });
}
