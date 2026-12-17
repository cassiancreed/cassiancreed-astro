// JOB 479: loaders for the two signals that are not already in trends.json.
// Signal B is the newest date batch on the Grok Radar tab. The public CSV often
// redirects to a Google sign-in, so a committed snapshot is the build fallback.
// Signal C counts Google News RSS items. Headlines are not kept.
import { normCaseName } from './trending-rank.mjs';

export const GROK_RADAR_SHEET_ID = '1SvrivfHAm1RGYSWbFCmCZPazo7pUXlAsTkLSaZMmPyw';
export const GROK_RADAR_GID = '221806935';
export const GROK_RADAR_CSV_URL = `https://docs.google.com/spreadsheets/d/${GROK_RADAR_SHEET_ID}/export?format=csv&gid=${GROK_RADAR_GID}`;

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

export async function loadNewsCounts(cases, trends, { fetchImpl = globalThis.fetch, timeoutMs = 8000, now = Date.now() } = {}) {
  const checkedAt = new Date(now).toISOString();
  const list = Array.isArray(cases) ? cases : [];
  const results = await Promise.all(list.map(async (c) => {
    const query = newsQueryForCase(c, trends);
    if (!query) return { title: c.title, available: false, query };
    try {
      const res = await fetchImpl(newsRssUrl(query), {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/rss+xml, application/xml, text/xml', 'user-agent': NEWS_UA },
      });
      if (!res || !res.ok) return { title: c.title, available: false, query };
      const counts = countNewsRss(await res.text(), now);
      return { title: c.title, available: true, query, ...counts };
    } catch {
      return { title: c.title, available: false, query };
    }
  }));
  const byTitle = {};
  let ok = 0;
  for (const r of results) {
    byTitle[normCaseName(r.title)] = r;
    if (r.available) ok++;
  }
  return { available: ok > 0, source: ok > 0 ? 'google-news-rss' : 'unavailable', checkedAt, byTitle };
}

export async function loadHybridExternal(cases, trends, opts = {}) {
  const [radar, news] = await Promise.all([
    loadGrokRadar(opts),
    loadNewsCounts(cases, trends, opts),
  ]);
  const radarByTitle = {};
  for (const row of radar.rows) radarByTitle[normCaseName(row.case)] = row;
  return {
    radarAvailable: radar.available,
    radarSource: radar.source,
    radarBatch: radar.batch,
    radarCapturedAt: radar.capturedAt || null,
    radarByTitle,
    newsAvailable: news.available,
    newsSource: news.source,
    newsCheckedAt: news.checkedAt,
    newsByTitle: news.byTitle,
  };
}
