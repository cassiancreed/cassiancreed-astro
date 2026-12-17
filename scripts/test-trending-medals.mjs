// JOB 479: trending-medals.json keeps the Biggest Cases medals and adds `rising`
// for the NEP Watch Trending panel (title or name, optional avg7; also rank, phase, url).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rankCases, MEDALS, recentRise, risingFeed } from '../src/data/trending-rank.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), 'utf8'));
const cards = read('trending.json');
const trends = read('trends.json');

const medalsOf = (ranked, updated) => ranked.slice(0, 3).map((c, i) => ({
  medal: MEDALS[i], rank: c.rank, title: c.title, status: c.status, avg7: c.avg7, scale: c.scale, checked: c.checked || updated, url: 'https://cassiancreed.com/trending/',
}));

const climb = [1, 1, 1, 1, 1, 1, 1, 5, 5, 5];
const drop = [10, 10, 10, 10, 10, 10, 10, 2, 2, 2];
const flat = [3, 3, 3, 3, 3, 3, 3, 3, 3, 3];

test('recent rise is the last 3 days minus the 7 days before them', () => {
  assert.equal(recentRise(climb), 4);
  assert.equal(recentRise(drop), -8);
  assert.equal(recentRise(flat), 0);
  assert.equal(recentRise([1, 2, 3]), null);
  assert.equal(recentRise(null), null);
});

test('rising feed lists only cases whose interest is up, shared scale first', () => {
  const sampleTrends = { top5: ['up', 'down'], shared: { up: climb, down: drop }, solo: { own: climb } };
  const ranked = [
    { trendKey: 'down', title: 'Down', phase: 'fade', status: 'S', avg7: 9, scale: 'shared', rank: 1, _i: 1, checked: '2026-12-16' },
    { trendKey: 'own', title: 'Own scale', phase: 'spike', status: 'S', avg7: 4, scale: 'solo', rank: 3, _i: 2, checked: '2026-12-16' },
    { trendKey: 'up', title: 'Up', phase: 'buildup', status: 'S', avg7: 2, scale: 'shared', rank: 2, _i: 0, checked: '2026-12-16' },
  ];
  const phases = [{ key: 'buildup', label: 'Building up' }, { key: 'spike', label: 'In the spotlight now' }];
  const rising = risingFeed(ranked, sampleTrends, '2026-12-16', phases);
  assert.deepEqual(rising.map((r) => r.title), ['Up', 'Own scale']);
  assert.equal(rising[0].rise, 4);
  assert.equal(rising[0].avg7, 2);
  assert.equal(rising[0].rank, 2);
  assert.equal(rising[0].phase, 'buildup');
  assert.equal(rising[0].phaseLabel, 'Building up');
  assert.equal(rising[0].url, 'https://cassiancreed.com/trending/');
  assert.equal(rising[1].scale, 'solo');
  assert.equal(rising[1].phaseLabel, 'In the spotlight now');
});

test('live medals stay the top 3 by 7-day average, and rising is a separate list', () => {
  const ranked = rankCases(cards.cases, trends);
  const medals = medalsOf(ranked, cards.updated);
  assert.equal(medals.length, 3);
  assert.deepEqual(medals.map((m) => m.medal), ['gold', 'silver', 'bronze']);
  for (let i = 0; i < 3; i++) {
    assert.equal(medals[i].title, ranked[i].title);
    assert.equal(medals[i].rank, ranked[i].rank);
    assert.equal(medals[i].avg7, ranked[i].avg7);
    assert.equal(medals[i].status, ranked[i].status);
    assert.equal(medals[i].scale, ranked[i].scale);
    assert.deepEqual(Object.keys(medals[i]), ['medal', 'rank', 'title', 'status', 'avg7', 'scale', 'checked', 'url']);
  }
  const rising = risingFeed(ranked, trends, cards.updated, cards.phases);
  assert.ok(Array.isArray(rising));
  const titles = new Set(ranked.map((c) => c.title));
  for (const row of rising) {
    assert.equal(typeof row.title, 'string');
    assert.ok(titles.has(row.title));
    assert.equal(typeof row.avg7, 'number');
    assert.ok(row.rise > 0);
    assert.equal(typeof row.phase, 'string');
    assert.equal(typeof row.rank, 'number');
    assert.equal(row.url, 'https://cassiancreed.com/trending/');
    assert.ok(row.phaseLabel);
  }
  const medalTitles = new Set(medals.map((m) => m.title));
  for (const row of rising) {
    const src = ranked.find((c) => c.title === row.title);
    const series = src.scale === 'shared' ? trends.shared[src.trendKey] : trends.solo[src.trendKey];
    assert.equal(row.rise, recentRise(series));
    assert.equal(row.avg7, src.avg7);
    if (medalTitles.has(row.title)) assert.equal(row.avg7, medals.find((m) => m.title === row.title).avg7);
  }
});
