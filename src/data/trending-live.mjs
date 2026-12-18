// JOB 493: peak-versus-peak and daily-move text for /trending/.
// The page paints these figures from the build first. It then pulls
// https://cassiancreed.com/trending-medals.json and replaces a figure only when
// the live row has that figure. A failed fetch, a non-JSON body, or a missing
// field leaves the painted fallback in place. Local preview uses the same live
// URL first. It does not switch to a local file.
import { normCaseName } from './trending-rank.mjs';

export const TRENDING_MEDALS_URL = 'https://cassiancreed.com/trending-medals.json';

const signed1 = (n) => {
  const v = Math.abs(n).toFixed(1);
  return n < 0 ? `−${v}` : n > 0 ? `+${v}` : '0.0';
};

const finiteOrNull = (v) => {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

// The colored number is sincePeakDelta: negative (below the previous peak) or
// zero (at that peak, including when the latest point is a new high). A positive
// value is accepted if a later feed publishes one. The arrow is the separate
// day-over-day move. A missing dailyMove omits the arrow instead of inventing one.
export function peakDayMove(delta) {
  const since = finiteOrNull(delta?.sincePeakDelta);
  if (since == null) return null;
  const cooling = since < 0;
  const peakText = since === 0 ? '0.0' : signed1(since);
  const state = cooling ? 'cool' : 'rise';
  const current = finiteOrNull(delta.blendedValue);
  const peak = finiteOrNull(delta.peakValue);
  const when = delta.peakDate ? ` on ${delta.peakDate}` : '';
  const srPeak = cooling
    ? `${Math.abs(since).toFixed(1)} below previous peak`
    : since > 0
      ? `${since.toFixed(1)} above previous peak`
      : 'at previous peak';
  const move = finiteOrNull(delta.dailyMove);
  const offScale = (current != null && current > 100) || (peak != null && peak > 100) || (move != null && Math.abs(move) > 100);
  const titlePeak = !offScale && current != null && peak != null
    ? `Current ${current.toFixed(1)} versus previous peak ${peak.toFixed(1)}${when}. ${srPeak}.`
    : `${srPeak}.`;
  let dayText = '';
  let srDay = '';
  let titleDay = '';
  // A one-day move on this 0–100 index cannot exceed 100 points. A larger
  // figure is the percent blend, not the day's search change (Glossip's
  // "up 2329.2", and the same blend at a smaller scale). Leave the arrow off.
  if (move != null && Math.abs(move) <= 100) {
    const arrow = move > 0 ? '↑' : move < 0 ? '↓' : '→';
    const size = Math.abs(move).toFixed(1);
    dayText = `${arrow} ${size}`;
    if (move > 0) srDay = `, up ${size} from the previous day`;
    else if (move < 0) srDay = `, down ${size} from the previous day`;
    else srDay = ', unchanged from the previous day';
    const prev = finiteOrNull(delta.previousDayValue);
    titleDay = ` Daily move ${signed1(move)}.${prev == null ? '' : ` Previous day ${prev.toFixed(1)}.`}`;
  }
  return {
    peakText,
    state,
    dayText,
    srPeak,
    srDay,
    titlePeak,
    titleDay,
    sr: `${srPeak}${srDay}`,
    title: `${titlePeak}${titleDay}`.trim(),
  };
}

export function viewFromFeedRow(row) {
  if (!row) return null;
  const daily = finiteOrNull(row.dailyMove);
  const blended = finiteOrNull(row.blendedValue);
  const peak = finiteOrNull(row.peakValue);
  // A 0–100 search index cannot jump by thousands in one day. That number is a
  // percent blend that blew up (Richard Glossip, "up 2329.2"). Reject the row
  // and leave the painted fallback in place.
  if ((daily != null && Math.abs(daily) > 100) || (blended != null && blended > 200) || (peak != null && peak > 200)) return null;
  return peakDayMove({
    sincePeakDelta: row.sincePeakDelta,
    blendedValue: row.blendedValue,
    peakValue: row.peakValue,
    peakDate: row.peakDate || null,
    dailyMove: row.dailyMove,
    previousDayValue: row.previousDayValue,
  });
}

function feedScore(row) {
  let score = 0;
  if (finiteOrNull(row?.sincePeakDelta) != null) score += 2;
  if (finiteOrNull(row?.dailyMove) != null) score += 1;
  return score;
}

// cases is the full board and wins a tie. medals stay the top-3 summary and
// do not carry the delta, so they cannot replace a richer row.
export function indexFeed(body) {
  const map = new Map();
  const consider = (row) => {
    const key = normCaseName(row?.title);
    if (!key) return;
    const prev = map.get(key);
    if (!prev || feedScore(row) >= feedScore(prev)) map.set(key, row);
  };
  for (const list of [body?.medals, body?.rising, body?.cases]) {
    if (Array.isArray(list)) list.forEach(consider);
  }
  return map;
}

export function patchMoveElement(el, row) {
  const view = viewFromFeedRow(row);
  if (!view || !el || typeof el.querySelector !== 'function') return false;
  const peak = el.querySelector('[data-peak]');
  if (!peak) return false;
  peak.textContent = view.peakText;
  if (peak.classList) {
    peak.classList.remove('trend-card__peak--cool', 'trend-card__peak--rise');
    peak.classList.add(view.state === 'cool' ? 'trend-card__peak--cool' : 'trend-card__peak--rise');
  }
  el.setAttribute('data-sr-peak', view.srPeak);
  el.setAttribute('data-title-peak', view.titlePeak);
  if (view.dayText) {
    const day = el.querySelector('[data-day]');
    if (day) day.textContent = view.dayText;
    el.setAttribute('data-sr-day', view.srDay);
    el.setAttribute('data-title-day', view.titleDay);
  }
  const sr = el.querySelector('[data-sr]');
  if (sr) sr.textContent = `${el.getAttribute('data-sr-peak') || ''}${el.getAttribute('data-sr-day') || ''}`;
  const title = `${el.getAttribute('data-title-peak') || ''}${el.getAttribute('data-title-day') || ''}`.trim();
  if (title) el.setAttribute('title', title);
  return true;
}

export function applyLiveBoard(doc, body) {
  if (!doc || typeof doc.querySelectorAll !== 'function' || !body || typeof body !== 'object') return 0;
  const index = indexFeed(body);
  let patched = 0;
  doc.querySelectorAll('[data-trend-move]').forEach((el) => {
    const row = index.get(normCaseName(el.getAttribute('data-trend-title')));
    if (row && patchMoveElement(el, row)) patched += 1;
  });
  return patched;
}

export async function fetchLiveMedals(url = TRENDING_MEDALS_URL, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') return null;
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res || !res.ok || typeof res.json !== 'function') return null;
    const body = await res.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    return body;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function applyLiveTrendMoves(doc = globalThis.document, fetchImpl = globalThis.fetch) {
  const body = await fetchLiveMedals(TRENDING_MEDALS_URL, fetchImpl);
  if (!body) return 0;
  return applyLiveBoard(doc, body);
}
