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

// rankByFollowing is the Grok Radar 7-day post average. The /trending/ page does
// not use it. Most searched right now uses rankCases: Google Trends search
// volume, 7-day average, shared scale first. Medals still use rankCases too.
// Following size is the Grok Radar 7-day average post count (field avg7) on each row.
// A case with no radar row sorts last. Ties keep the order in trending.json.
export const TOP_CASES_LIMIT = 5;

export function rankByFollowing(cases, rows, { limit = TOP_CASES_LIMIT } = {}) {
  const byTitle = {};
  for (const row of rows || []) {
    const key = normCaseName(row?.case || row?.title);
    if (key) byTitle[key] = row;
  }
  const scored = (cases || []).map((c, i) => {
    const row = rowForTitle(byTitle, c.title);
    const raw = row?.avg7;
    const score = raw == null || raw === '' ? null : Number(raw);
    return { case: c, score: Number.isFinite(score) ? score : null, index: i };
  });
  scored.sort((a, b) => {
    const as = a.score == null ? -Infinity : a.score;
    const bs = b.score == null ? -Infinity : b.score;
    return bs - as || a.index - b.index;
  });
  const cut = limit == null ? scored : scored.slice(0, Math.max(0, limit));
  return cut.map((row, i) => ({ ...row.case, rank: i + 1, followingAvg7: row.score }));
}

export const MEDALS = ['gold', 'silver', 'bronze'];
export const MEDAL_ICON = { gold: '\u{1F947}', silver: '\u{1F948}', bronze: '\u{1F949}' };

// JOB 479: the feed's `rising` list is separate from the medals.
// Medals (BIGGEST) stay the 7-day average in rankCases. Do not change that.
// Signal A reuses recentRise: last 3 full days minus the 7 days before them,
// on the same series rankCases uses (shared chart for a top-5 case, otherwise
// that case's own chart). A positive result means Google Trends says it is rising.
// Signals B, C, and D are counted in the caller (Grok Radar, news, Meta Radar).
// A case passes the gate only when at least 2 of the 4 signals agree. The gate is an
// unweighted count. Floors: under 10 X posts in 24h, under 3 news stories in 24h,
// or under 5 Meta posts in 24h, that signal does not agree. A missing Meta
// percent rise is not a rise. Weights are applied only after this gate, to order
// the cases that already passed. Those passing cases fill Rising slots first.
// When fewer than 3 pass, the open slots are filled by current level plus
// spike-day proximity and marked flatBoardFallback. That fill does not change
// who passed the gate.
export const X_POSTS_24H_FLOOR = 10;
export const NEWS_24H_FLOOR = 3;
export const META_POSTS_24H_FLOOR = 5;
export const RISING_SIGNALS_REQUIRED = 2;
export const RISING_SIGNALS_OF = 4;
export const RISING_SLOTS = 3;

// Equal weights. Used only to average the percent rise of signals that already
// agreed. They never add a vote. A one-signal case still fails the gate.
// Flat-board slot fill is separate and does not use these weights.
export const RISING_RANK_WEIGHTS = {
  googleTrends: 1,
  grokRadar: 1,
  news: 1,
  metaRadar: 1,
};

export const RISING_BY = 'Hybrid 2-of-4. A case passes only when at least 2 of 4 signals agree it is rising. The gate is an unweighted count: (A) Google Trends, U.S., last 3 full days above the 7 days before them, on the shared scale when the case is on that chart, otherwise that case\'s own scale; (B) Grok Radar on X, posts in 24 hours at least 10 and percent rise above 0; (C) news story counts from GDELT, or Google News RSS when GDELT fails for that case: at least 3 stories in 24 hours and more than the prior 7-day daily baseline; (D) Meta AI on the Meta Radar tab, posts in 24 hours at least 5 and percent rise above 0 when a percent rise is present. A blank or unverified percent rise is not a rise. Passing cases fill the Rising slots first and are ordered by how many signals agreed, then by the equal-weight average percent rise of the agreeing signals. Those weights are not applied before the gate. The rise field is still the Google Trends point change. When fewer than 3 cases pass, open Rising slots are filled so the list reaches 3 when that many cases exist. Fill rows did not pass the gate. They come after every case that passed, ordered by current level plus spike-day proximity, keep the since-last-peak delta, and have flatBoardFallback true.';

export const RISING_FLOORS = {
  xPosts24h: X_POSTS_24H_FLOOR,
  news24h: NEWS_24H_FLOOR,
  metaPosts24h: META_POSTS_24H_FLOOR,
  signalsRequired: RISING_SIGNALS_REQUIRED,
  signalsOf: RISING_SIGNALS_OF,
};

export const RISING_RANK = {
  afterGate: true,
  order: ['signalCount', 'weightedAverageRise'],
  weights: RISING_RANK_WEIGHTS,
  note: 'Weights rank cases that already passed the unweighted 2-of-4 gate. They do not add or remove a case. A flat board fills any open Rising slot separately, after those cases, and marks the filled rows.',
};

// Open Rising slots when fewer than RISING_SLOTS cases pass the 2-of-4 gate.
// Movers stay in front. The fill does not relax the gate.
export const FLAT_BOARD = {
  slots: RISING_SLOTS,
  when: 'Fewer than 3 cases pass the unweighted 2-of-4 gate.',
  rank: 'tiebreakValue = currentLevel + spikeDayProximity',
  flag: 'flatBoardFallback',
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

function percentOrNull(raw) {
  if (raw == null || raw === '') return null;
  const text = String(raw).replace(/%/g, '').trim();
  if (!text || text.toLowerCase() === 'null') return null;
  return finiteOrNull(text);
}

// Exact normalized title first. A short Meta name such as "Bryan Kohberger"
// still matches "The Idaho student murders: the Bryan Kohberger case".
export function rowForTitle(byTitle, title) {
  if (!byTitle) return undefined;
  const key = normCaseName(title);
  if (key && byTitle[key]) return byTitle[key];
  let best = null;
  let bestLen = 0;
  for (const [k, row] of Object.entries(byTitle)) {
    if (!k || k.length < 4 || !key) continue;
    const hit = key.includes(k) || k.includes(key);
    if (!hit) continue;
    if (k.length > bestLen) { best = row; bestLen = k.length; }
  }
  return best || undefined;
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
  const pctRise = percentOrNull(row.pctRise);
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
  if (!available) return { available: false, rising: false, news24h: null, priorCount: null, baselineDaily: null, provider: null, floor: NEWS_24H_FLOOR };
  const news24h = finiteOrNull(row?.news24h);
  const priorCount = finiteOrNull(row?.priorCount);
  const givenBaseline = finiteOrNull(row?.baselineDaily);
  const baseline = priorCount != null ? priorCount / 7 : givenBaseline;
  const metFloor = news24h != null && news24h >= NEWS_24H_FLOOR;
  const positive = news24h != null && baseline != null && news24h > baseline;
  const rising = metFloor && positive;
  const fromZero = rising && !(baseline > 0);
  const pctRise = baseline != null && baseline > 0 && news24h != null ? Math.round(((news24h - baseline) / baseline) * 1000) / 10 : null;
  // A prior-week baseline under one story a day turns an ordinary news day into a
  // four-digit percent (97 stories vs 0.43/day → +22533%). That ratio is not a
  // stable rate, so it must not be averaged into the search-index blend or the
  // hybrid speed. The signal can still vote "rising" for the 2-of-4 gate.
  const pctUnstable = pctRise != null && baseline != null && baseline < 1;
  return {
    available: true,
    rising,
    news24h,
    priorCount,
    baselineDaily: baseline == null ? null : Math.round(baseline * 100) / 100,
    metFloor,
    positive,
    floor: NEWS_24H_FLOOR,
    provider: row?.provider === 'gdelt' || row?.provider === 'google-news-rss' ? row.provider : null,
    ...(pctRise == null ? {} : { pctRise }),
    ...(pctUnstable ? { pctUnstable: true } : {}),
    ...(row?.gdeltError ? { gdeltError: row.gdeltError } : {}),
    ...(fromZero ? { fromZero: true } : {}),
  };
}

// Signal D. Floor is posts24h >= 5. When a percent rise is present it must be
// above 0. A null or unverified percent rise (the day-1 baseline) is not a rise:
// metFloor can be true while positive, pctRiseAvailable, and rising stay false.
export function metaSignal(row, { available = true } = {}) {
  if (!available) {
    return { available: false, rising: false, posts24h: null, pctRise: null, pctRiseAvailable: false, positive: false, metFloor: false, capped: false, floor: META_POSTS_24H_FLOOR };
  }
  if (!row) {
    return { available: true, inBatch: false, rising: false, posts24h: null, pctRise: null, pctRiseAvailable: false, positive: false, metFloor: false, capped: false, floor: META_POSTS_24H_FLOOR };
  }
  const posts24h = finiteOrNull(row.posts24h);
  const pctRise = percentOrNull(row.pctRise);
  const pctRiseAvailable = pctRise != null;
  const capped = row.capped === true || /^(?:true|yes|1|capped)$/i.test(String(row.capped ?? '').trim());
  const metFloor = posts24h != null && posts24h >= META_POSTS_24H_FLOOR;
  const positive = pctRiseAvailable && pctRise > 0;
  return {
    available: true,
    inBatch: true,
    rising: metFloor && positive,
    posts24h,
    pctRise,
    pctRiseAvailable,
    metFloor,
    positive,
    capped,
    floor: META_POSTS_24H_FLOOR,
  };
}

function newsForCase(external, title) {
  if (external.newsAvailable !== true) return newsSignal(null, { available: false });
  const row = rowForTitle(external.newsByTitle, title);
  if (!row || row.available === false) return newsSignal(row && row.available === false ? row : null, { available: false });
  return newsSignal(row, { available: true });
}

export function caseSignals(c, trends, external = {}) {
  const googleTrends = trendsSignal(seriesFor(c, trends));
  const grokRadar = grokSignal(external.radarAvailable === true ? rowForTitle(external.radarByTitle, c.title) : undefined, { available: external.radarAvailable === true });
  const news = newsForCase(external, c.title);
  const metaRadar = metaSignal(external.metaAvailable === true ? rowForTitle(external.metaByTitle, c.title) : undefined, { available: external.metaAvailable === true });
  const signals = [];
  if (googleTrends.rising) signals.push('googleTrends');
  if (grokRadar.rising) signals.push('grokRadar');
  if (news.rising) signals.push('news');
  if (metaRadar.rising) signals.push('metaRadar');
  return { googleTrends, grokRadar, news, metaRadar, signals, signalCount: signals.length, qualifies: signals.length >= RISING_SIGNALS_REQUIRED };
}

function signalPct(detail) {
  if (!detail?.rising || detail.pctUnstable === true || !Number.isFinite(detail.pctRise)) return null;
  return detail.pctRise;
}

function averageSpeed(sig) {
  const parts = [
    ['googleTrends', sig.googleTrends],
    ['grokRadar', sig.grokRadar],
    ['news', sig.news],
    ['metaRadar', sig.metaRadar],
  ];
  let weight = 0;
  let total = 0;
  for (const [id, detail] of parts) {
    const pct = signalPct(detail);
    if (pct == null) continue;
    const w = RISING_RANK_WEIGHTS[id];
    weight += w;
    total += w * pct;
  }
  if (!weight) return 0;
  return Math.round((total / weight) * 10) / 10;
}

const scaleRank = (s) => (s === 'shared' ? 0 : s === 'solo' ? 1 : 2);

// Public delta. Not the 7-day average, and not a stored snapshot from the last rebuild.
// The Google Trends daily series is the backbone (shared chart when the case is on it,
// otherwise that case's own chart). Past days stay on that reading: this feed has no
// daily history for Grok Radar, news, or Meta Radar, so those days are not backfilled.
// The latest point is that day's Trends value times (1 + the equal-weight mean percent
// rise of the proprietary signals that are available). A proprietary signal counts only
// when it is available, clears its existing floor, and has a finite percent rise. A null
// percent rise is left out, not treated as zero. If none qualify, the latest point stays
// on the Trends value. Signal A is that series. Its 3-day-versus-prior-7 rise is
// internalTrendsRise and is not applied a second time. peakValue is the highest blended
// point. peakDate is the last day that reached it. sincePeakDelta is the latest blended
// point minus peakValue, rounded to 1 decimal (0 at the peak, including when the latest
// point is a new high). sincePeakPct is that change as a percent of peakValue, rounded
// to 1 decimal. previousDayValue is the Google Trends reading on the day before the
// latest full day. dailyMove is the latest blended point minus that reading.
// dailyDirection is up, down, or flat. A case with no Trends series is null, and a
// series with no prior day leaves the daily-move fields null. Nothing here is invented
// from a missing series.
export const DELTA_BASIS = 'since-last-peak';

export const DELTA_SCALE = 'Since last peak on the blended scale. Google Trends daily values (shared chart when the case is on it, otherwise that case\'s own chart) are the backbone. Past days stay on that reading because Grok Radar, news, and Meta Radar have no daily history in this feed; they are not backfilled and they are not taken from a previous rebuild. The latest point multiplies that day\'s Trends value by (1 + the equal-weight mean percent rise of the proprietary signals that are available, clear their existing floor, and have a finite percent rise). A null percent rise is omitted. If none qualify, the latest point stays on the Trends value. The Google Trends 3-day-versus-prior-7 rise is internalTrendsRise and is not applied twice. peakValue is the highest blended point and peakDate is the last day that reached it. sincePeakDelta is the latest blended point minus peakValue, rounded to 1 decimal. sincePeakPct is that change as a percent of peakValue, rounded to 1 decimal. A case with no Trends series is null. previousDayValue is the Google Trends reading on the day before the latest full day. Proprietary signals are not applied to past days, so they are not applied to previousDayValue. previousDayDate is that day. dailyMove is the latest blended point minus previousDayValue, rounded to 1 decimal. dailyDirection is up when that move is positive, down when it is negative, and flat when it is zero. A series with no prior day leaves previousDayValue, previousDayDate, dailyMove, and dailyDirection null. A news percent whose prior-week baseline is below one story a day is left out of the blend and out of the hybrid speed, because that ratio is not a stable day-over-day rate.';

// Among cases that passed the gate, spike day breaks a tie only when two or
// more share the same signalCount and the same speed. It never outranks a
// higher signal count or a faster speed. On a flat board the same score
// (currentLevel + spikeDayProximity) orders the cases that fill open slots.
export const SPIKE_PROXIMITY_HORIZON_DAYS = 120;

export const SPIKE_TIEBREAK = {
  role: 'tiebreaker-and-flat-board-ranker',
  when: 'Two or more cases that already passed the unweighted 2-of-4 gate share the same signalCount and the same speed: tiebreakValue orders those tied cases and never outranks a higher signal count or a faster speed. When fewer than 3 cases pass, the same score orders the cases that fill the open Rising slots. Those filled rows are marked flatBoardFallback and did not pass the gate.',
  formula: 'tiebreakValue = currentLevel + spikeDayProximity',
  currentLevel: 'The current blended value on the since-last-peak scale. A case with no Trends series uses avg7.',
  proximity: '100 on the spike day or during its confirmed window, then a straight line to 0 at 120 days. 0 when the case has no confirmed upcoming spike day, when the date has passed, or when no as-of date was supplied. Measured to the first day of the window.',
  horizonDays: SPIKE_PROXIMITY_HORIZON_DAYS,
};

// Confirmed spike days. Court dates match the court calendar. The Kohberger date is
// the One Night in Idaho documentary premiere on the Watch Guide, not a hearing.
export const SPIKE_DAYS = [
  { keys: ['glossip'], names: ['richard glossip'], kind: 'sentencing', label: 'Sentencing', start: '2026-12-17', end: '2026-12-18' },
  { keys: ['kohberger'], names: ['bryan kohberger'], kind: 'documentary', label: 'One Night in Idaho documentary', start: '2026-12-28', end: '2026-12-28' },
  { keys: ['clancy'], names: ['lindsay clancy'], kind: 'appeal', label: 'Massachusetts SJC double-jeopardy appeal hearing', start: '2027-01-08', end: '2027-01-08' },
  { keys: [], names: ['rodrigo duterte'], kind: 'trial', label: 'ICC trial resumes', start: '2027-01-12', end: '2027-01-12' },
  { keys: ['bhatt'], names: ['naresh bhatt'], kind: 'sentencing', label: 'Sentencing', start: '2027-03-12', end: '2027-03-12' },
  { keys: ['rinderknecht'], names: ['jonathan rinderknecht'], kind: 'sentencing', label: 'Sentencing', start: '2027-03-17', end: '2027-03-17' },
];

export function round1(n) {
  if (!Number.isFinite(n)) return null;
  const sign = n < 0 ? -1 : 1;
  const rounded = sign * Math.round((Math.abs(n) + 1e-10) * 10) / 10;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function addDaysISO(iso, days) {
  const ms = Date.parse(`${iso}T00:00:00Z`) + days * 86400000;
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

export function spikeAsOfDate(explicit, now = new Date()) {
  if (explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)) return explicit;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  const year = get('year');
  const month = get('month');
  const day = get('day');
  return year && month && day ? `${year}-${month}-${day}` : null;
}

function catalogSpike(c) {
  const key = c?.trendKey || '';
  const name = normCaseName(c?.title);
  return SPIKE_DAYS.find((s) => (key && s.keys.includes(key)) || s.names.some((n) => name.includes(n))) || null;
}

export function daysUntilSpike(spike, asOf) {
  if (!spike?.start || !/^\d{4}-\d{2}-\d{2}$/.test(String(asOf || ''))) return null;
  const end = spike.end || spike.start;
  if (asOf >= spike.start && asOf <= end) return 0;
  if (asOf < spike.start) {
    const ms = Date.parse(`${spike.start}T00:00:00Z`) - Date.parse(`${asOf}T00:00:00Z`);
    return Math.round(ms / 86400000);
  }
  return null;
}

export function spikeDayProximityScore(daysUntil) {
  if (daysUntil == null || daysUntil < 0 || daysUntil >= SPIKE_PROXIMITY_HORIZON_DAYS) return 0;
  return round1(100 * (1 - daysUntil / SPIKE_PROXIMITY_HORIZON_DAYS));
}

export function spikeDayFor(c, asOf) {
  const found = catalogSpike(c);
  if (!found) return { spikeDay: null, daysUntil: null, proximity: 0 };
  const daysUntil = daysUntilSpike(found, asOf);
  const upcoming = daysUntil != null;
  return {
    spikeDay: upcoming || !asOf ? {
      kind: found.kind,
      label: found.label,
      start: found.start,
      end: found.end,
      daysUntil,
    } : null,
    daysUntil,
    proximity: spikeDayProximityScore(daysUntil),
  };
}

function proprietaryAdjustments(sig) {
  const parts = [];
  const sources = ['googleTrends'];
  const take = (id, detail, ok) => {
    if (!ok || !Number.isFinite(detail?.pctRise)) return;
    parts.push(detail.pctRise);
    sources.push(id);
  };
  take('grokRadar', sig?.grokRadar, sig?.grokRadar?.available === true && sig?.grokRadar?.metFloor === true);
  take('news', sig?.news, sig?.news?.available === true && sig?.news?.metFloor === true && sig?.news?.pctUnstable !== true);
  take('metaRadar', sig?.metaRadar, sig?.metaRadar?.available === true && sig?.metaRadar?.metFloor === true && sig?.metaRadar?.pctRiseAvailable === true);
  const meanPct = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
  return { meanPct, sources };
}

function emptyDelta() {
  return {
    deltaBasis: DELTA_BASIS,
    blendedValue: null,
    peakValue: null,
    peakDate: null,
    sincePeakDelta: null,
    sincePeakPct: null,
    internalTrendsRise: null,
    blendSources: [],
    proprietaryMeanPct: null,
    previousDayValue: null,
    previousDayDate: null,
    dailyMove: null,
    dailyDirection: null,
  };
}

export function sincePeakFor(c, trends, external = {}, sig = null) {
  const series = seriesFor(c, trends);
  if (!Array.isArray(series) || !series.length) return emptyDelta();
  const points = series.map((v) => {
    const n = typeof v === 'number' ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  });
  if (points.every((n) => n == null)) return emptyDelta();
  const signals = sig || caseSignals(c, trends, external);
  const { meanPct, sources } = proprietaryAdjustments(signals);
  const last = points[points.length - 1];
  const lastRaw = last == null ? 0 : last;
  const currentRaw = Math.max(0, lastRaw * (1 + meanPct / 100));
  let peakRaw = -Infinity;
  let peakIndex = -1;
  for (let i = 0; i < points.length - 1; i++) {
    if (points[i] == null) continue;
    if (points[i] >= peakRaw) {
      peakRaw = points[i];
      peakIndex = i;
    }
  }
  if (peakIndex < 0 || currentRaw >= peakRaw) {
    peakRaw = currentRaw;
    peakIndex = points.length - 1;
  }
  const anchor = trends?.lastFullDay || trends?.asOf;
  const peakDate = /^\d{4}-\d{2}-\d{2}$/.test(String(anchor || ''))
    ? addDaysISO(anchor, peakIndex - (points.length - 1))
    : null;
  const deltaRaw = currentRaw - peakRaw;
  const sincePeakPct = peakRaw > 0 ? round1((deltaRaw / peakRaw) * 100) : 0;
  const blendedValue = round1(currentRaw);
  const prevPoint = points.length >= 2 ? points[points.length - 2] : null;
  const previousDayValue = prevPoint == null ? null : round1(prevPoint);
  const dailyMove = previousDayValue == null ? null : round1(blendedValue - previousDayValue);
  const dailyDirection = dailyMove == null ? null : dailyMove > 0 ? 'up' : dailyMove < 0 ? 'down' : 'flat';
  const previousDayDate = previousDayValue != null && /^\d{4}-\d{2}-\d{2}$/.test(String(anchor || ''))
    ? addDaysISO(anchor, -1)
    : null;
  return {
    deltaBasis: DELTA_BASIS,
    blendedValue,
    peakValue: round1(peakRaw),
    peakDate,
    sincePeakDelta: round1(deltaRaw),
    sincePeakPct,
    internalTrendsRise: recentRise(points.map((n) => (n == null ? 0 : n))),
    blendSources: sources,
    proprietaryMeanPct: round1(meanPct),
    previousDayValue,
    previousDayDate,
    dailyMove,
    dailyDirection,
  };
}

function currentLevelOf(c, delta) {
  if (delta?.blendedValue != null) return delta.blendedValue;
  return Number.isFinite(c?.avg7) ? c.avg7 : 0;
}

function tiebreakFor(c, delta, asOf) {
  const spike = spikeDayFor(c, asOf);
  const currentLevel = currentLevelOf(c, delta);
  return {
    currentLevel,
    spikeDay: spike.spikeDay,
    spikeDayProximity: spike.proximity,
    tiebreakValue: round1(currentLevel + spike.proximity),
  };
}

function movementTie(rows) {
  const seen = new Set();
  for (const row of rows) {
    const key = `${row.sig.signalCount}\0${row.speed}`;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

function risingRow(c, sig, trends, external, asOf, flatBoardFallback) {
  const delta = sincePeakFor(c, trends, external, sig);
  const tie = tiebreakFor(c, delta, asOf);
  return { ...c, rise: sig.googleTrends.rise, speed: averageSpeed(sig), sig, delta, ...tie, flatBoardFallback };
}

function orderRising(ranked, trends, external = {}, opts = {}) {
  const asOf = opts.asOf || external.spikeAsOf || null;
  const movers = [];
  const pending = [];
  for (const c of ranked) {
    const sig = caseSignals(c, trends, external);
    if (sig.qualifies) movers.push(risingRow(c, sig, trends, external, asOf, false));
    else pending.push({ c, sig });
  }
  const spikeDayTiebreakUsed = movementTie(movers);
  movers.sort((a, b) => b.sig.signalCount - a.sig.signalCount || b.speed - a.speed || b.tiebreakValue - a.tiebreakValue || scaleRank(a.scale) - scaleRank(b.scale) || a._i - b._i);
  const open = Math.max(0, RISING_SLOTS - movers.length);
  const fills = [];
  if (open > 0) {
    for (const { c, sig } of pending) fills.push(risingRow(c, sig, trends, external, asOf, true));
    fills.sort((a, b) => b.tiebreakValue - a.tiebreakValue || scaleRank(a.scale) - scaleRank(b.scale) || a._i - b._i);
  }
  const filled = fills.slice(0, open);
  return { rows: movers.concat(filled), spikeDayTiebreakUsed, flatBoardFallback: filled.length > 0 };
}

export function risingCases(ranked, trends, external = {}, opts = {}) {
  return orderRising(ranked, trends, external, opts).rows;
}

export function risingHeader(external = {}) {
  return {
    risingBy: RISING_BY,
    risingFloors: RISING_FLOORS,
    risingRank: RISING_RANK,
    risingSignals: {
      googleTrends: {
        id: 'A',
        available: true,
        rankWeight: RISING_RANK_WEIGHTS.googleTrends,
        method: 'last 3 full days minus the 7 days before them, shared scale when the case is on that chart',
        rule: 'recent average above the prior 7-day average',
      },
      grokRadar: {
        id: 'B',
        available: external.radarAvailable === true,
        source: external.radarSource || 'unavailable',
        batch: external.radarBatch || null,
        capturedAt: external.radarCapturedAt || null,
        floor: X_POSTS_24H_FLOOR,
        rankWeight: RISING_RANK_WEIGHTS.grokRadar,
        rule: 'X posts 24h >= 10 and % rise > 0',
      },
      news: {
        id: 'C',
        available: external.newsAvailable === true,
        source: external.newsSource || 'unavailable',
        primary: 'gdelt',
        fallback: 'google-news-rss',
        providers: external.newsProviders || { gdelt: 0, 'google-news-rss': 0, unavailable: 0 },
        gdeltStatus: external.gdeltStatus || 'unused',
        checkedAt: external.newsCheckedAt || null,
        floor: NEWS_24H_FLOOR,
        rankWeight: RISING_RANK_WEIGHTS.news,
        baseline: 'story count in the prior 7 days, divided by 7',
        rule: 'news24h >= 3 and news24h > baselineDaily',
        fallbackRule: 'If GDELT times out, rate-limits, or returns an error for a case, that case is counted with Google News RSS. The floor is the same.',
        counts: Array.isArray(external.newsCases) ? external.newsCases : [],
      },
      metaRadar: {
        id: 'D',
        available: external.metaAvailable === true,
        source: external.metaSource || 'unavailable',
        batch: external.metaBatch || null,
        capturedAt: external.metaCapturedAt || null,
        floor: META_POSTS_24H_FLOOR,
        rankWeight: RISING_RANK_WEIGHTS.metaRadar,
        rule: 'posts24h >= 5 and % rise > 0 when % rise is present. A null or unverified % rise is not a rise.',
      },
    },
  };
}

function publicDelta(delta) {
  return {
    deltaBasis: delta.deltaBasis,
    blendedValue: delta.blendedValue,
    peakValue: delta.peakValue,
    peakDate: delta.peakDate,
    sincePeakDelta: delta.sincePeakDelta,
    sincePeakPct: delta.sincePeakPct,
    internalTrendsRise: delta.internalTrendsRise,
    blendSources: delta.blendSources,
    proprietaryMeanPct: delta.proprietaryMeanPct,
    previousDayValue: delta.previousDayValue,
    previousDayDate: delta.previousDayDate,
    dailyMove: delta.dailyMove,
    dailyDirection: delta.dailyDirection,
  };
}

// Public rising rows for trending-medals.json. `rank` is the same 7-day search
// rank as the medals (not a renumbering). Array order is the rising order:
// passing cases first (signal count, then speed, then tiebreakValue only when
// those two are tied), then flat-board fills when fewer than 3 cases passed.
// Legacy fields (title, avg7, rank, phase, rise, url) stay so NEP Watch Code.gs
// can keep reading rising.slice(0, 3). since-last-peak fields stay on every row.
// flatBoardFallback is true only on a row that did not pass the gate.
// Extra fields are additive.
export function risingBoard(ranked, trends, updated, phases = [], external = {}, opts = {}) {
  const label = Object.fromEntries((phases || []).map((p) => [p.key, p.label]));
  const { rows, spikeDayTiebreakUsed, flatBoardFallback } = orderRising(ranked, trends, external, opts);
  const rising = rows.map((c) => {
    // phase stays the catalog key. phaseLabel is the tag text, and a card may override it.
    const phaseLabel = c.phaseLabel || label[c.phase];
    return {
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
      metaRadar: c.sig.metaRadar,
      ...publicDelta(c.delta),
      currentLevel: c.currentLevel,
      spikeDay: c.spikeDay,
      spikeDayProximity: c.spikeDayProximity,
      tiebreakValue: c.tiebreakValue,
      flatBoardFallback: c.flatBoardFallback === true,
    };
  });
  return { spikeDayTiebreakUsed, flatBoardFallback, rising };
}

export function risingFeed(ranked, trends, updated, phases = [], external = {}, opts = {}) {
  return risingBoard(ranked, trends, updated, phases, external, opts).rising;
}

// Trending cases on /trending/ (Fastest rising). Same 4-source hybrid as the rising board:
// Google Trends, Grok Radar (X post count and percent change), news, and Meta Radar.
// X posts are the Grok Radar measurement, not a fifth source. Flat-board fillers
// are not gainers, so they stay off this list. A row also stays off when the
// headline percent (the largest real percent on the card) is below 0, or when
// the phase tag or status reads "Past the peak" in any capitalization. Most
// searched is rankCases and is not filtered here. Order is the hybrid order:
// more agreeing signals first, then the higher average percent of those signals.
export const HYBRID_SOURCE_LABEL = 'Google Trends, Grok Radar, Meta Radar, and X posts';
export const TRENDING_CASES_LIMIT = 5;

export function formatHeadlinePct(n) {
  const body = Math.abs(n).toFixed(1);
  if (n > 0) return `+${body}%`;
  if (n < 0) return `−${body}%`;
  return '0.0%';
}

// The number at the top of a card: the largest absolute real percent among
// Google Trends, X posts, and Meta Radar. A 7-day search average is the
// fallback when none of those percents exist. News is a gate signal only.
export function headlineStatFor(sig, c = {}) {
  const options = [];
  const add = (n, label, detail) => {
    if (!Number.isFinite(n)) return;
    options.push({
      kind: 'pct',
      n,
      label,
      detail,
      text: formatHeadlinePct(n),
      state: n > 0 ? 'up' : n < 0 ? 'down' : 'flat',
    });
  };
  const trendsPct = sig?.googleTrends;
  if (trendsPct?.pctUnstable !== true) add(trendsPct?.pctRise, 'Google Trends', 'Google Trends percent change, last 3 full days versus the 7 days before them.');
  const grok = sig?.grokRadar;
  if (grok?.pctUnstable !== true) {
    const posts = grok?.posts24h;
    const label = Number.isFinite(posts) ? `X posts · ${posts} in 24h` : 'X posts';
    const detail = Number.isFinite(posts)
      ? `Grok Radar percent change in X posts. ${posts} posts in 24 hours.`
      : 'Grok Radar percent change in X posts.';
    add(grok?.pctRise, label, detail);
  }
  const meta = sig?.metaRadar;
  if (meta?.pctRiseAvailable && meta?.pctUnstable !== true) add(meta?.pctRise, 'Meta Radar', 'Meta Radar percent change.');
  if (options.length) {
    options.sort((a, b) => Math.abs(b.n) - Math.abs(a.n) || b.n - a.n);
    return options[0];
  }
  if (c.scale && c.scale !== 'none' && Number.isFinite(c.avg7)) {
    return {
      kind: 'avg',
      n: c.avg7,
      label: '7-day search',
      detail: 'Google Trends 7-day average. On the shared chart, 100 is the peak across these cases.',
      text: String(c.avg7),
      state: 'flat',
    };
  }
  return null;
}

// Phase tag and status. Case, spacing, and punctuation do not let a variant through.
export function isPastThePeakText(value) {
  const norm = String(value ?? '').toLowerCase().replace(/[^a-z]+/g, ' ').replace(/\s+/g, ' ').trim();
  return norm.includes('past the peak');
}

export function isFastestRisingGainer(row) {
  if (!row || row.flatBoardFallback === true || !(row.speed > 0)) return false;
  const hero = headlineStatFor(row, row);
  if (hero?.kind === 'pct' && hero.n < 0) return false;
  if (isPastThePeakText(row.phaseLabel) || isPastThePeakText(row.status)) return false;
  return true;
}

export function rankTrendingHybrid(ranked, trends, updated, phases = [], external = {}, opts = {}) {
  const limit = opts.limit == null ? TRENDING_CASES_LIMIT : opts.limit;
  const board = risingBoard(ranked, trends, updated, phases, external, opts);
  const gainers = board.rising.filter((row) => isFastestRisingGainer(row));
  return gainers.slice(0, Math.max(0, limit));
}

// Every ranked case, including cases that are not in medals or rising.
// Medals themselves stay the top 3 by 7-day average.
export function caseDeltaFeed(ranked, trends, external = {}, opts = {}) {
  const asOf = opts.asOf || external.spikeAsOf || null;
  return ranked.map((c) => {
    const delta = sincePeakFor(c, trends, external);
    const tie = tiebreakFor(c, delta, asOf);
    return {
      rank: c.rank,
      title: c.title,
      avg7: c.avg7,
      scale: c.scale,
      ...publicDelta(delta),
      ...tie,
    };
  });
}
