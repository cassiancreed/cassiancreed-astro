// JOB 234-1211: gold, silver and bronze from the Trending page, for NEP Watch and other readers.
// JOB 479: `rising` is the hybrid 2-of-4 list (see trending-rank.mjs). Cases that
// pass fill the slots first. When fewer than 3 pass, open slots are filled by
// currentLevel + spikeDayProximity and marked flatBoardFallback. since-last-peak
// fields stay on every rising row. NEP Watch Code.gs reads rising.slice(0, 3);
// this file does not change Code.gs.
// The medals array is the top 3 by 7-day average. Do not change that mapping.
// JOB 493: rising and cases rows also carry previousDayValue, previousDayDate,
// dailyMove, and dailyDirection. Those fields are additive. sincePeakDelta,
// peakValue, and the medal objects are unchanged.
import data from '../data/trending.json';
import trends from '../data/trends.json';
import snapshot from '../data/grok-radar.snapshot.json';
import metaSnapshot from '../data/meta-radar.snapshot.json';
import { rankCases, MEDALS, risingBoard, risingHeader, caseDeltaFeed, DELTA_BASIS, DELTA_SCALE, SPIKE_TIEBREAK, FLAT_BOARD, spikeAsOfDate } from '../data/trending-rank.mjs';
import { loadHybridExternal } from '../data/trending-signals.mjs';

export async function GET() {
  const ranked = rankCases(data.cases, trends);
  const external = await loadHybridExternal(data.cases, trends, { snapshot, metaSnapshot });
  const spikeAsOf = spikeAsOfDate();
  const board = risingBoard(ranked, trends, data.updated, data.phases, external, { asOf: spikeAsOf });
  const body = {
    source: 'https://cassiancreed.com/trending/',
    rankedBy: 'Google Trends, U.S., 7-day average (shared scale for the top 5)',
    deltaBasis: DELTA_BASIS,
    deltaScale: DELTA_SCALE,
    spikeAsOf,
    spikeDayTiebreakUsed: board.spikeDayTiebreakUsed,
    flatBoardFallback: board.flatBoardFallback,
    spikeTiebreak: SPIKE_TIEBREAK,
    flatBoard: FLAT_BOARD,
    trendsLastFullDay: trends.lastFullDay,
    cardsChecked: data.updated,
    medals: ranked.slice(0, 3).map((c, i) => ({ medal: MEDALS[i], rank: c.rank, title: c.title, status: c.status, avg7: c.avg7, scale: c.scale, checked: c.checked || data.updated, url: 'https://cassiancreed.com/trending/' })),
    ...risingHeader(external),
    rising: board.rising,
    cases: caseDeltaFeed(ranked, trends, external, { asOf: spikeAsOf }),
  };
  return new Response(JSON.stringify(body, null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
