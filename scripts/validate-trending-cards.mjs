// JOB 234-1211 (Dec 11, 2026): the Trending cards went stale for 9 days (last checked Dec. 2) while the daily
// Trending run kept refreshing only the chart (src/data/trends.json). This check makes the daily run refresh
// the cards too: when trends.json is refreshed, the cards in src/data/trending.json must have been re-checked
// within 1 day of that refresh, and every card must carry its own "checked" date.
// It compares the two data files only (never today's clock), so it cannot block unrelated site pushes.
import { readFileSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'));
const cards = read('trending.json');
const trends = read('trends.json');
const day = (iso) => Date.parse(String(iso).slice(0, 10) + 'T00:00:00Z') / 86400000;
const errors = [];
const refreshed = trends.refreshedAt || trends.asOf;
const lag = day(refreshed) - day(cards.updated);
if (!(lag <= 1)) errors.push(`Cards last checked ${cards.updated} but the chart was refreshed ${refreshed} (${lag} days apart; max 1). FIX: re-check every card in src/data/trending.json against 2+ live sources, set each card's "checked" and the top-level "updated"/"updatedText" to today, in the same PR as the trends.json refresh.`);
for (const c of cards.cases) {
  if (!c.checked) errors.push(`Card "${c.title}" has no "checked" date.`);
  else if (day(cards.updated) - day(c.checked) > 1) errors.push(`Card "${c.title}" checked ${c.checked}, older than the page's "updated" ${cards.updated}.`);
  if (c.trendKey && !(trends.solo && trends.solo[c.trendKey])) errors.push(`Card "${c.title}" trendKey "${c.trendKey}" has no solo series in trends.json.`);
}
if (errors.length) { console.error('Trending cards check FAILED:\n- ' + errors.join('\n- ')); process.exit(1); }
console.log(`Trending cards check passed: ${cards.cases.length} cards checked ${cards.updated}; chart refreshed ${refreshed}.`);
