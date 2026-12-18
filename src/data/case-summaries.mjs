// Compact case-summary index. Active rows come from the live court calendar's
// scheduled proceedings. Past rows come from completed calendar entries and the
// court-calendar archive. Links stay on routes this site already publishes.
import { parseCourtCalendar } from './court-calendar-parser.mjs';
import { buildCaseSummaryCards } from './case-summary-cards.mjs';

const SPECIAL_PAGES = [
  { match: (name) => name.includes('luigi mangione'), href: '/case-summaries/luigi-mangione/', name: 'Luigi Mangione' },
  { match: (name) => name.includes('karen read') && !name.includes('kearney') && !name.includes('turtleboy'), href: '/court-dates/karen-read/', name: 'Karen Read' },
  { match: (name) => name.includes('tyler robinson'), href: '/court-dates/tyler-robinson/', name: 'Tyler Robinson' },
  { match: (name) => name.includes('matthew farwell'), href: '/court-dates/matthew-farwell/', name: 'Matthew Farwell' },
  { match: (name) => name.includes('yella beezy') || name.includes('markies conway'), href: '/court-dates/yella-beezy/', name: 'Markies Conway (Yella Beezy)' },
];

function specialPage(caseName) {
  const name = caseName.toLowerCase();
  return SPECIAL_PAGES.find((page) => page.match(name)) ?? null;
}

function shortDate(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

function pickUpcoming(rows, today) {
  const upcoming = rows.filter((row) => row.dateISO && row.dateISO >= today)
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  if (upcoming.length) return upcoming[0];
  return [...rows].sort((a, b) => (b.dateISO || '').localeCompare(a.dateISO || ''))[0];
}

function pastHref(row, source) {
  const special = specialPage(row.case);
  if (special) return special.href;
  if (row.link && row.link.startsWith('/') && !row.link.startsWith('//')) return row.link;
  const base = source === 'archive' ? '/court-calendar/archive/' : '/court-calendar/';
  return `${base}#${row.id}`;
}

export function buildCaseSummaryIndex(liveTsv, archiveTsv, today = new Date().toISOString().slice(0, 10), trendingCases = []) {
  const live = parseCourtCalendar(liveTsv);
  const archive = parseCourtCalendar(archiveTsv);

  const activeGroups = new Map();
  for (const row of live.entries) {
    // Match the court calendar: a past date stays listed only while the
    // proceeding is marked ongoing. Otherwise the anchor would 404.
    if (!(row.ongoing || (row.dateISO && row.dateISO >= today))) continue;
    const special = specialPage(row.case);
    const key = special ? special.href : row.case;
    const group = activeGroups.get(key) ?? { rows: [], special };
    group.rows.push(row);
    activeGroups.set(key, group);
  }

  const active = [...activeGroups.values()].map((group) => {
    const next = pickUpcoming(group.rows, today);
    const special = group.special;
    return {
      name: special ? special.name : next.case,
      href: special ? special.href : `/court-calendar/#${next.id}`,
      date: shortDate(next.dateISO),
      sort: next.dateISO || '9999-99-99',
      pinned: Boolean(special && special.href === '/case-summaries/luigi-mangione/'),
    };
  }).sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.sort.localeCompare(b.sort) || a.name.localeCompare(b.name);
  });

  const pastGroups = new Map();
  for (const row of live.completed) addPast(pastGroups, row, 'live');
  for (const row of archive.completed) addPast(pastGroups, row, 'archive');

  const past = [...pastGroups.values()]
    .sort((a, b) => b.sort.localeCompare(a.sort) || a.name.localeCompare(b.name))
    .map(({ name, href, date }) => ({ name, href, date }));

  return { active: buildCaseSummaryCards(active, trendingCases), past };
}

function addPast(groups, row, source) {
  const special = specialPage(row.case);
  const href = pastHref(row, source);
  const key = special ? special.href : row.case;
  const current = groups.get(key);
  const sort = row.dateISO || '';
  if (current && current.sort >= sort) return;
  groups.set(key, {
    name: special ? special.name : row.case,
    href,
    date: shortDate(row.dateISO),
    sort,
  });
}
