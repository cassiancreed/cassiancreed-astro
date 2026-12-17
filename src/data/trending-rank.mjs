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
// Medals = highest 7-day average (most overall interest).
// Rising = search interest moving up right now: average of the last 3 full days
// minus the average of the 7 days before those 3, on the same series rankCases uses
// (the shared chart for a top-5 case, otherwise that case's own chart).
// Only a rise above 0 is listed. Shared-scale rises come first (one scale, so they
// can be compared), then own-scale rises. Highest rise first. Ties keep trending.json order.
export function recentRise(vals) {
  if (!Array.isArray(vals) || vals.length < 4) return null;
  const last3 = vals.slice(-3);
  const prior = vals.slice(Math.max(0, vals.length - 10), -3);
  if (!prior.length) return null;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.round((mean(last3) - mean(prior)) * 10) / 10;
}

function seriesFor(c, trends) {
  const k = c.trendKey;
  if (!k) return null;
  if (c.scale === 'shared' && trends.shared && trends.shared[k]) return trends.shared[k];
  if (c.scale === 'solo' && trends.solo && trends.solo[k]) return trends.solo[k];
  return null;
}

export function risingCases(ranked, trends) {
  const rows = [];
  for (const c of ranked) {
    const series = seriesFor(c, trends);
    if (!series) continue;
    const rise = recentRise(series);
    if (!(rise > 0)) continue;
    rows.push({ ...c, rise });
  }
  rows.sort((a, b) => (a.scale === b.scale ? 0 : a.scale === 'shared' ? -1 : 1) || b.rise - a.rise || a._i - b._i);
  return rows;
}

// Public rising rows for trending-medals.json. `rank` is the same 7-day search
// rank as the medals (not a renumbering). Array order is the rising order.
export function risingFeed(ranked, trends, updated, phases = []) {
  const label = Object.fromEntries((phases || []).map((p) => [p.key, p.label]));
  return risingCases(ranked, trends).map((c) => {
    const row = {
      rank: c.rank,
      title: c.title,
      phase: c.phase,
      ...(label[c.phase] ? { phaseLabel: label[c.phase] } : {}),
      status: c.status,
      avg7: c.avg7,
      rise: c.rise,
      scale: c.scale,
      checked: c.checked || updated,
      url: 'https://cassiancreed.com/trending/',
    };
    return row;
  });
}
