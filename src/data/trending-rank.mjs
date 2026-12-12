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
