// JOB 479: loaders for the signals that are not already in trends.json.
// Signal B is the newest date batch on the Grok Radar tab. The public CSV often
// redirects to a Google sign-in, so a committed snapshot is the build fallback.
// Signal C counts news stories: GDELT Doc 2.0 raw volume first, Google News RSS
// when GDELT fails, times out, rate-limits, or errors for that case. Headlines
// are not kept. Signal D is the newest date batch on the Meta Radar tab, with
// the same snapshot fallback.
import { normCaseName } from './trending-rank.mjs';

export const GROK_RADAR_SHEET_ID = '1SvrivfHAm1RGYSWbFCmCZPazo7pUXlAsTkLSaZMmPyw';
export const GROK_RADAR_GID = '221806935';
export const GROK_RADAR_CSV_URL = `https://docs.google.com/spreadsheets/d/${GROK_RADAR_SHEET_ID}/export?format=csv&gid=${GROK_RADAR_GID}`;
export const META_RADAR_SHEET_ID = GROK_RADAR_SHEET_ID;
export const META_RADAR_GID = '178699321';
export const META_RADAR_CSV_URL = `https://docs.google.com/spreadsheets/d/${META_RADAR_SHEET_ID}/export?format=csv&gid=${META_RADAR_GID}`;
export const GDELT_DOC_URL = 'https://api.gdeltproject.org/api/v2/doc/doc';
export const GDELT_MIN_INTERVAL_MS = 5200;
export const GDELT_TIMEOUT_MS = 20000;
const DAY_MS = 86400000;

const NEWS_UA = 'CassianCreedTrending/1.0 (+https://cassiancreed.com/trending/)';

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((x) => x !== '')) rows.push(row);
  }
  return rows;
}

function headerIndex(header) {
  const idx = {};
  header.forEach((h, i) => { idx[String(h || '').trim().toLowerCase()] = i; });
  return idx;
}

function cell(row, idx, name) {
  const i = idx[name];
  return i == null ? '' : row[i] ?? '';
}

// Rows from a Grok Radar CSV. Columns: date, case, X posts 24h, 7-day avg, % rise, top post ID, top post views, rank.
export function parseRadarCsv(text) {
  const table = parseCsv(text);
  if (table.length < 2) return [];
  const idx = headerIndex(table[0]);
  if (idx.date == null || idx.case == null) return [];
  const postsKey = idx['x posts 24h'] != null ? 'x posts 24h' : 'posts24h';
  const out = [];
  for (const raw of table.slice(1)) {
    const date = cell(raw, idx, 'date').trim();
    const name = cell(raw, idx, 'case').trim();
    if (!date || !name) continue;
    out.push({
      date,
      case: name,
      posts24h: cell(raw, idx, postsKey).trim(),
      avg7: cell(raw, idx, '7-day avg').trim(),
      pctRise: cell(raw, idx, '% rise').trim(),
      rank: cell(raw, idx, 'rank').trim(),
    });
  }
  return out;
}

export function radarRowsFromSnapshot(snapshot) {
  const rows = Array.isArray(snapshot?.rows) ? snapshot.rows : [];
  return rows.map((r) => ({
    date: r.date,
    case: r.case,
    posts24h: r.posts24h,
    avg7: r.avg7,
    pctRise: r.pctRise,
    rank: r.rank,
  })).filter((r) => r.date && r.case);
}

function blankToNull(value) {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text || text.toLowerCase() === 'null') return null;
  return text;
}

function cappedFlag(value) {
  if (value === true) return true;
  return /^(?:true|yes|1|capped)$/i.test(String(value ?? '').trim());
}

// Rows from a Meta Radar CSV. Columns follow the sheet: date, case, posts 24h, % rise, capped.
export function parseMetaCsv(text) {
  const table = parseCsv(text);
  if (table.length < 2) return [];
  const idx = headerIndex(table[0]);
  if (idx.date == null || idx.case == null) return [];
  const postsKey = ['posts 24h', 'posts24h', 'meta posts 24h', 'meta ai posts 24h', 'posts'].find((name) => idx[name] != null);
  const riseKey = ['% rise', 'pct rise', 'percent rise', 'pctrise'].find((name) => idx[name] != null);
  const out = [];
  for (const raw of table.slice(1)) {
    const date = cell(raw, idx, 'date').trim();
    const name = cell(raw, idx, 'case').trim();
    if (!date || !name) continue;
    out.push({
      date,
      case: name,
      posts24h: postsKey ? cell(raw, idx, postsKey).trim() : '',
      pctRise: riseKey ? blankToNull(cell(raw, idx, riseKey)) : null,
      capped: cappedFlag(idx.capped == null ? '' : cell(raw, idx, 'capped')),
      avg7: cell(raw, idx, '7-day avg').trim(),
      rank: cell(raw, idx, 'rank').trim(),
    });
  }
  return out;
}

export function metaRowsFromSnapshot(snapshot) {
  const rows = Array.isArray(snapshot?.rows) ? snapshot.rows : [];
  return rows.map((r) => ({
    date: r.date,
    case: r.case,
    posts24h: r.posts24h,
    pctRise: r.pctRise == null || r.pctRise === '' ? null : r.pctRise,
    capped: cappedFlag(r.capped),
    avg7: r.avg7,
    rank: r.rank,
  })).filter((r) => r.date && r.case);
}

// "2026-12-17 00:09 PT" sorts before "2026-12-17 12:09 PT". Unparsed dates sort as text.
export function radarStamp(date) {
  const m = String(date || '').match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (!m) return String(date || '');
  return `${m[1]}T${String(m[2] || '0').padStart(2, '0')}:${m[3] || '00'}`;
}

export function newestRadarBatch(rows) {
  const keyed = (rows || []).filter((r) => r && r.date && r.case);
  if (!keyed.length) return { batch: null, rows: [] };
  let best = radarStamp(keyed[0].date);
  for (const r of keyed) {
    const stamp = radarStamp(r.date);
    if (stamp > best) best = stamp;
  }
  const batchRows = keyed.filter((r) => radarStamp(r.date) === best);
  return { batch: batchRows[0].date, rows: batchRows };
}

function looksLikeRadarCsv(text) {
  const first = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].toLowerCase();
  return first.includes('date') && first.includes('case') && first.includes('rise');
}

function looksLikeMetaCsv(text) {
  const first = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].toLowerCase();
  return first.includes('date') && first.includes('case') && (first.includes('post') || first.includes('capped'));
}

export async function loadGrokRadar({ fetchImpl = globalThis.fetch, snapshot = null, timeoutMs = 8000 } = {}) {
  try {
    const res = await fetchImpl(GROK_RADAR_CSV_URL, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'text/csv,text/plain' },
    });
    if (res && res.ok) {
      const text = await res.text();
      if (looksLikeRadarCsv(text)) {
        const batch = newestRadarBatch(parseRadarCsv(text));
        if (batch.rows.length) {
          return { available: true, source: 'live-csv', url: GROK_RADAR_CSV_URL, batch: batch.batch, rows: batch.rows };
        }
      }
    }
  } catch {
    // Sign-in wall, timeout, or no network. The snapshot below is the fallback.
  }
  if (snapshot) {
    const batch = newestRadarBatch(radarRowsFromSnapshot(snapshot));
    if (batch.rows.length) {
      return { available: true, source: 'snapshot', capturedAt: snapshot.capturedAt || null, batch: batch.batch, rows: batch.rows };
    }
  }
  return { available: false, source: 'unavailable', batch: null, rows: [] };
}

export async function loadMetaRadar({ fetchImpl = globalThis.fetch, metaSnapshot = null, timeoutMs = 8000 } = {}) {
  try {
    const res = await fetchImpl(META_RADAR_CSV_URL, {
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: 'text/csv,text/plain' },
    });
    if (res && res.ok) {
      const text = await res.text();
      if (looksLikeMetaCsv(text)) {
        const batch = newestRadarBatch(parseMetaCsv(text));
        if (batch.rows.length) {
          return { available: true, source: 'live-csv', url: META_RADAR_CSV_URL, batch: batch.batch, rows: batch.rows };
        }
      }
    }
  } catch {
    // Sign-in wall, timeout, or no network. The snapshot below is the fallback.
  }
  if (metaSnapshot) {
    const batch = newestRadarBatch(metaRowsFromSnapshot(metaSnapshot));
    if (batch.rows.length) {
      return { available: true, source: 'snapshot', capturedAt: metaSnapshot.capturedAt || null, batch: batch.batch, rows: batch.rows };
    }
  }
  return { available: false, source: 'unavailable', batch: null, rows: [] };
}

export function newsQueryForCase(c, trends = {}) {
  const k = c?.trendKey;
  if (k && trends.searchTerms && trends.searchTerms[k]) return String(trends.searchTerms[k]);
  if (k && trends.caseNames && trends.caseNames[k]) return String(trends.caseNames[k]);
  return String(c?.title || '').replace(/^the\s+/i, '').replace(/:\s.*$/, '').replace(/\s+case$/i, '').trim();
}

export function newsRssUrl(query) {
  return `https://news.google.com/rss/search?q=${encodeURIComponent(`${query} when:8d`)}&hl=en-US&gl=US&ceid=US:en`;
}

// Counts only. Items in the last 24 hours vs items in the 7 days before that.
export function countNewsRss(xml, now = Date.now()) {
  const seen = new Set();
  const times = [];
  const re = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let m;
  const src = String(xml || '');
  while ((m = re.exec(src))) {
    const block = m[1];
    const pub = /<pubDate>([^<]+)<\/pubDate>/i.exec(block);
    if (!pub) continue;
    const t = Date.parse(pub[1].trim());
    if (!Number.isFinite(t) || t > now + 5 * 60 * 1000) continue;
    const guid = (/<guid\b[^>]*>([^<]*)<\/guid>/i.exec(block) || [])[1]
      || (/<link>([^<]*)<\/link>/i.exec(block) || [])[1]
      || pub[1];
    const id = String(guid).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    times.push(t);
  }
  const day = 86400000;
  const news24h = times.filter((t) => t >= now - day && t <= now).length;
  const priorCount = times.filter((t) => t < now - day && t > now - 8 * day).length;
  return { news24h, priorCount, baselineDaily: priorCount / 7 };
}

export function gdeltStamp(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
}

// TimelineVolRaw returns article counts in `value`. `norm` is every article GDELT
// monitored in that bin, not the case count, so it is ignored.
export function gdeltWindowUrl(query, startMs, endMs) {
  const phrase = `"${String(query || '').replace(/"/g, '').trim()}"`;
  const params = new URLSearchParams({
    query: phrase,
    mode: 'TimelineVolRaw',
    format: 'json',
    startdatetime: gdeltStamp(startMs),
    enddatetime: gdeltStamp(endMs),
    timelinesmooth: '0',
  });
  return `${GDELT_DOC_URL}?${params.toString()}`;
}

export function isGdeltRateLimit(status, text) {
  if (status === 429) return true;
  return /limit requests to one every\s+\d+\s+seconds/i.test(String(text || ''));
}

export function sumGdeltTimeline(payload) {
  const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('gdelt-parse');
  const keys = Object.keys(data);
  if (!keys.length) return 0;
  if (!Object.prototype.hasOwnProperty.call(data, 'timeline')) throw new Error('gdelt-parse');
  const timeline = data.timeline;
  if (!Array.isArray(timeline) || !timeline.length) return 0;
  const points = timeline[0]?.data;
  if (!Array.isArray(points) || !points.length) return 0;
  let sum = 0;
  let saw = false;
  for (const point of points) {
    const value = Number(point?.value);
    if (!Number.isFinite(value)) continue;
    saw = true;
    sum += value;
  }
  if (!saw) throw new Error('gdelt-parse');
  return Math.round(sum);
}

export function interpretGdeltResponse(status, text) {
  const body = String(text ?? '');
  if (isGdeltRateLimit(status, body)) return { ok: false, error: 'rate-limited' };
  if (status && status !== 200) return { ok: false, error: `http-${status}` };
  if (!body.trim()) return { ok: false, error: 'gdelt-empty' };
  if (/<html[\s>]/i.test(body) || /^\s*</.test(body)) return { ok: false, error: 'gdelt-html' };
  try {
    return { ok: true, count: sumGdeltTimeline(body) };
  } catch {
    return { ok: false, error: 'gdelt-parse' };
  }
}

function failureKind(err) {
  const name = err?.name || '';
  const msg = String(err?.message || err || '');
  if (name === 'TimeoutError' || name === 'AbortError' || /timeout|aborted/i.test(msg)) return 'timeout';
  return 'error';
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function newsProvidersOf(results) {
  const providers = { gdelt: 0, 'google-news-rss': 0, unavailable: 0 };
  for (const row of results) {
    if (row.provider === 'gdelt') providers.gdelt += 1;
    else if (row.provider === 'google-news-rss') providers['google-news-rss'] += 1;
    else providers.unavailable += 1;
  }
  const used = ['gdelt', 'google-news-rss'].filter((name) => providers[name] > 0);
  const source = used.length === 0 ? 'unavailable' : used.length === 1 ? used[0] : 'mixed';
  return { providers, source, available: used.length > 0 };
}

export async function loadNewsCounts(cases, trends, { fetchImpl = globalThis.fetch, timeoutMs = 8000, gdeltTimeoutMs = GDELT_TIMEOUT_MS, now = Date.now(), gdeltMinIntervalMs = GDELT_MIN_INTERVAL_MS } = {}) {
  const checkedAt = new Date(now).toISOString();
  const list = Array.isArray(cases) ? cases : [];
  let lastGdeltAt = 0;
  let gdeltBlocked = false;
  let gdeltBlockError = null;
  let gdeltStatus = 'ok';
  let gdeltTimeouts = 0;

  function blockGdelt(error) {
    gdeltBlocked = true;
    gdeltBlockError = error;
    if (error === 'rate-limited' || error === 'timeout') gdeltStatus = error;
  }

  async function fetchText(url, headers, ms) {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(ms), headers });
    const status = res?.status ?? 0;
    const text = res ? await res.text() : '';
    return { status, ok: !!(res && res.ok), text };
  }

  async function gdeltFetch(url) {
    const wait = lastGdeltAt ? Math.max(0, gdeltMinIntervalMs - (Date.now() - lastGdeltAt)) : 0;
    if (wait) await sleep(wait);
    lastGdeltAt = Date.now();
    try {
      const res = await fetchText(url, { accept: 'application/json', 'user-agent': NEWS_UA }, gdeltTimeoutMs);
      return interpretGdeltResponse(res.status, res.text);
    } catch (err) {
      const error = failureKind(err);
      if (error === 'timeout') {
        gdeltTimeouts += 1;
        if (gdeltTimeouts >= 2) blockGdelt('timeout');
      }
      return { ok: false, error };
    }
  }

  async function gdeltWindow(query, startMs, endMs) {
    if (gdeltBlocked) return { ok: false, error: gdeltBlockError || 'rate-limited' };
    const first = await gdeltFetch(gdeltWindowUrl(query, startMs, endMs));
    if (first.ok) return first;
    if (first.error !== 'rate-limited') return first;
    const second = await gdeltFetch(gdeltWindowUrl(query, startMs, endMs));
    if (second.ok) return second;
    if (second.error === 'rate-limited') blockGdelt('rate-limited');
    return second;
  }

  async function rssCount(query) {
    try {
      const res = await fetchText(newsRssUrl(query), {
        accept: 'application/rss+xml, application/xml, text/xml',
        'user-agent': NEWS_UA,
      }, timeoutMs);
      if (!res.ok) return { ok: false, error: `http-${res.status || 'error'}` };
      return { ok: true, ...countNewsRss(res.text, now) };
    } catch (err) {
      return { ok: false, error: failureKind(err) };
    }
  }

  const results = [];
  for (const c of list) {
    const query = newsQueryForCase(c, trends);
    if (!query) {
      results.push({ title: c.title, available: false, provider: null, query });
      continue;
    }
    const recent = await gdeltWindow(query, now - DAY_MS, now);
    const prior = recent.ok ? await gdeltWindow(query, now - 8 * DAY_MS, now - DAY_MS) : recent;
    if (recent.ok && prior.ok) {
      const priorCount = prior.count;
      results.push({
        title: c.title,
        available: true,
        provider: 'gdelt',
        query,
        news24h: recent.count,
        priorCount,
        baselineDaily: priorCount / 7,
      });
      continue;
    }
    const gdeltError = !recent.ok ? recent.error : prior.error;
    const rss = await rssCount(query);
    if (rss.ok) {
      results.push({
        title: c.title,
        available: true,
        provider: 'google-news-rss',
        query,
        news24h: rss.news24h,
        priorCount: rss.priorCount,
        baselineDaily: rss.baselineDaily,
        gdeltError,
      });
    } else {
      results.push({ title: c.title, available: false, provider: null, query, gdeltError, rssError: rss.error });
    }
  }
  const summary = newsProvidersOf(results);
  if (!list.length) gdeltStatus = 'unused';
  else if (gdeltStatus === 'ok' && summary.providers.gdelt === 0) {
    const errors = results.map((row) => row.gdeltError).filter(Boolean);
    if (errors.length && errors.every((error) => error === 'timeout')) gdeltStatus = 'timeout';
    else if (errors.length && errors.every((error) => error === 'rate-limited')) gdeltStatus = 'rate-limited';
    else if (errors.length) gdeltStatus = 'error';
  }
  const byTitle = {};
  for (const row of results) byTitle[normCaseName(row.title)] = row;
  return {
    available: summary.available,
    source: summary.source,
    providers: summary.providers,
    gdeltStatus,
    checkedAt,
    byTitle,
    cases: results.map((row) => ({
      title: row.title,
      provider: row.provider,
      available: row.available === true,
      news24h: row.available ? row.news24h : null,
      priorCount: row.available ? row.priorCount : null,
      baselineDaily: row.available && row.baselineDaily != null ? Math.round(row.baselineDaily * 100) / 100 : null,
      ...(row.gdeltError ? { gdeltError: row.gdeltError } : {}),
      ...(row.rssError ? { rssError: row.rssError } : {}),
    })),
  };
}

async function loadHybridExternalUncached(cases, trends, opts = {}) {
  const [radar, meta, news] = await Promise.all([
    loadGrokRadar(opts),
    loadMetaRadar(opts),
    loadNewsCounts(cases, trends, opts),
  ]);
  const radarByTitle = {};
  for (const row of radar.rows) radarByTitle[normCaseName(row.case)] = row;
  const metaByTitle = {};
  for (const row of meta.rows) metaByTitle[normCaseName(row.case)] = row;
  return {
    radarAvailable: radar.available,
    radarSource: radar.source,
    radarBatch: radar.batch,
    radarCapturedAt: radar.capturedAt || null,
    radarByTitle,
    metaAvailable: meta.available,
    metaSource: meta.source,
    metaBatch: meta.batch,
    metaCapturedAt: meta.capturedAt || null,
    metaByTitle,
    newsAvailable: news.available,
    newsSource: news.source,
    newsProviders: news.providers,
    gdeltStatus: news.gdeltStatus,
    newsCheckedAt: news.checkedAt,
    newsByTitle: news.byTitle,
    newsCases: news.cases,
  };
}

// The Trending page and trending-medals.json both read this during one build.
// One memoized read keeps their blended numbers on the same news count.
// globalThis survives a second evaluation of this module in the same process.
const HYBRID_MEMO = '__cassianHybridExternal';
export async function loadHybridExternal(cases, trends, opts = {}) {
  const memo = opts.fetchImpl == null && opts.now == null && opts.memoize !== false;
  if (!memo) return loadHybridExternalUncached(cases, trends, opts);
  if (!globalThis[HYBRID_MEMO]) globalThis[HYBRID_MEMO] = loadHybridExternalUncached(cases, trends, opts);
  return globalThis[HYBRID_MEMO];
}
