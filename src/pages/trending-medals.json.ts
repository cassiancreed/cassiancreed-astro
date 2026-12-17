// JOB 234-1211: gold, silver and bronze from the Trending page, for NEP Watch and other readers.
// JOB 479: `rising` is the cases whose search interest is up right now (see trending-rank.mjs).
// Same ranking as /trending/ (src/data/trending-rank.mjs). Read-only feed.
// The medals array is the top 3 by 7-day average. Do not change that mapping.
import data from '../data/trending.json';
import trends from '../data/trends.json';
import { rankCases, MEDALS, risingFeed } from '../data/trending-rank.mjs';

export async function GET() {
  const ranked = rankCases(data.cases, trends);
  const body = {
    source: 'https://cassiancreed.com/trending/',
    rankedBy: 'Google Trends, U.S., 7-day average (shared scale for the top 5)',
    trendsLastFullDay: trends.lastFullDay,
    cardsChecked: data.updated,
    medals: ranked.slice(0, 3).map((c, i) => ({ medal: MEDALS[i], rank: c.rank, title: c.title, status: c.status, avg7: c.avg7, scale: c.scale, checked: c.checked || data.updated, url: 'https://cassiancreed.com/trending/' })),
    risingBy: 'Google Trends, U.S.: last 3 full days minus the 7 days before them (shared scale first, then each case\'s own scale). Only cases whose interest is up.',
    rising: risingFeed(ranked, trends, data.updated, data.phases),
  };
  return new Response(JSON.stringify(body, null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
