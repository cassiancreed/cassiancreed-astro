import { readdir, readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { validateSearchOutput } from './validate-search-output.mjs';

const root = path.resolve('dist');
const failures = [];

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir)) {
    const full = path.join(dir, entry);
    (await stat(full)).isDirectory() ? out.push(...await walk(full)) : out.push(full);
  }
  return out;
}

const decode = (s = '') => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/<[^>]+>/g, '').trim();

const htmlFiles = (await walk(root)).filter(f => f.endsWith('.html'));
const routes = new Map();
for (const file of htmlFiles) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const route = rel === 'index.html' ? '/' : `/${rel.replace(/index\.html$/, '')}`;
  routes.set(route, file);
}

const redirects = new Set();
if (existsSync('public/_redirects')) {
  for (const line of (await readFile('public/_redirects', 'utf8')).split('\n')) {
    const [from] = line.trim().split(/\s+/);
    if (from?.startsWith('/')) redirects.add(from.replace(/\*$/, ''));
  }
}

for (const [route, file] of routes) {
  const html = await readFile(file, 'utf8');
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
  const description = decode(html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]);
  if (!title || title.length > 60) failures.push(`${route}: title length ${title.length}`);
  if (route !== '/410.html' && (!description || description.length > 160)) failures.push(`${route}: description length ${description.length}`);
  const h1s = [...html.matchAll(/<h1\b/gi)].length;
  if (route !== '/410.html' && h1s !== 1) failures.push(`${route}: expected one h1, found ${h1s}`);
  for (const [, machineDate, visibleDate] of html.matchAll(/<time\s+datetime="(\d{4}-\d{2}-\d{2})">Published\s+([^<]+)<\/time>/gi)) {
    const expectedVisibleDate = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${machineDate}T00:00:00Z`));
    if (decode(visibleDate) !== expectedVisibleDate) {
      failures.push(`${route}: visible publication date ${decode(visibleDate)} does not match datetime ${machineDate}`);
    }
  }
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const duplicateIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (duplicateIds.length) failures.push(`${route}: duplicate ids ${duplicateIds.join(', ')}`);
  for (const img of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\salt="[^"]*"/i.test(img[0])) failures.push(`${route}: image missing alt`);
  }
  for (const match of html.matchAll(/href="(\/[^"]*)"/g)) {
    const raw = match[1].replace(/(?:&amp;|&#x26;)/g, '&');
    if (raw.startsWith('//')) continue;
    const [withoutHash, anchor] = raw.split('#');
    const clean = (withoutHash.split('?')[0] || route);
    const normalized = clean.endsWith('/') ? clean : `${clean}/`;
    const targetFile = routes.get(normalized) || routes.get(clean);
    const isAsset = existsSync(path.join(root, clean.replace(/^\//, '')));
    const isRedirect = [...redirects].some(prefix => clean.startsWith(prefix));
    if (!targetFile && !isAsset && !isRedirect) failures.push(`${route}: broken internal link ${raw}`);
    if (anchor && targetFile) {
      const target = targetFile === file ? html : await readFile(targetFile, 'utf8');
      if (!target.includes(`id="${anchor}"`)) failures.push(`${route}: missing anchor ${raw}`);
    }
  }
  for (const phrase of ['ESTABLISHED FACT', 'PROSECUTION ALLEGATION', 'DEFENSE ARGUMENT', 'within a minute']) {
    if (html.includes(phrase)) failures.push(`${route}: forbidden public phrase “${phrase}”`);
  }
}

const juryChessProductUrl = 'https://cassiancreed.beehiiv.com/products/jury-chess-authority-edition-v3-2';
const expectedJuryChessCheckoutCtas = new Map([
  ['/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=homepage&utm_campaign=jury_chess&utm_content=homepage_jury_chess_primary`,
  ]],
  ['/books/', [
    // Money order on the shelf: Jury Chess primary first, then Clancy cross-sell.
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=books_page&utm_campaign=jury_chess&utm_content=jury_chess_primary`,
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=books_page_cross_sell&utm_campaign=clancy_to_jury_chess&utm_content=clancy_trial_cross_sell`,
  ]],
  ['/books/jury-chess/', [
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=jury_chess_landing&utm_campaign=jury_chess&utm_content=jury_chess_primary`,
  ]],
  ['/jury-chess-sample/', [
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=sample&utm_campaign=jury_chess_sample_v1&utm_content=sample_closing`,
  ]],
  // Calendar BOOK links now route through /books/ (CAL-05).
  ['/court-calendar/', []],
  ['/post/what-actually-happens-on-day-one-of-a-high-profile-trial/', [
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=day_one_explainer&utm_campaign=jury_chess&utm_content=closing_cta`,
  ]],
  ['/voir-dire-simulator/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=voir-dire-simulator&utm_content=voir-dire-simulator_end`,
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=voir-dire-simulator&utm_content=voir-dire-simulator_mid`,
  ]],
  ['/post/anatomy-of-a-murder-trial-hernandez-melgar/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=anatomy-of-a-murder-trial-hernandez-melgar&utm_content=anatomy-of-a-murder-trial-hernandez-melgar_mid`,
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=anatomy-of-a-murder-trial-hernandez-melgar&utm_content=anatomy-of-a-murder-trial-hernandez-melgar_end`,
  ]],
  ['/post/how-washington-courts-work-hernandez-melgar/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=how-washington-courts-work-hernandez-melgar&utm_content=how-washington-courts-work-hernandez-melgar_mid`,
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=how-washington-courts-work-hernandez-melgar&utm_content=how-washington-courts-work-hernandez-melgar_end`,
  ]],
  ['/post/murder-staged-as-suicide-hernandez-melgar/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=murder-staged-as-suicide-hernandez-melgar&utm_content=murder-staged-as-suicide-hernandez-melgar_mid`,
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=murder-staged-as-suicide-hernandez-melgar&utm_content=murder-staged-as-suicide-hernandez-melgar_end`,
  ]],
  ['/post/this-week-in-court-august-30-2026/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=this-week-in-court-august-30-2026&utm_content=this-week-in-court-august-30-2026_end`,
  ]],
  ['/post/what-actually-happens-when-a-jury-deliberates/', [
    `${juryChessProductUrl}?utm_source=website&utm_medium=book_cta&utm_campaign=what-actually-happens-when-a-jury-deliberates&utm_content=what-actually-happens-when-a-jury-deliberates_end`,
  ]],
  // Mangione court-dates page only. Same $4.99 Authority Edition, under the $1.99 case guide.
  ['/court-dates/luigi-mangione/', [
    `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=court_dates&utm_campaign=jury_chess&utm_content=court_dates_mangione_jury_chess`,
  ]],
]);

let juryChessCheckoutCtaCount = 0;
for (const [route, file] of routes) {
  const html = await readFile(file, 'utf8');
  const actual = [...html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/gi)]
    .map(match => match[1].replace(/(?:&amp;|&#x26;)/g, '&'))
    .filter(href => href.startsWith(juryChessProductUrl));
  const expected = expectedJuryChessCheckoutCtas.get(route) ?? [];
  juryChessCheckoutCtaCount += actual.length;
  if (actual.length !== expected.length || actual.some((href, index) => href !== expected[index])) {
    failures.push(`${route}: Jury Chess checkout CTAs do not match the attribution contract; expected ${JSON.stringify(expected)}, found ${JSON.stringify(actual)}`);
  }
}
if (juryChessCheckoutCtaCount !== 17) failures.push(`expected 17 Jury Chess checkout CTAs, found ${juryChessCheckoutCtaCount}`);

const beehiivProductUrlPrefix = 'https://cassiancreed.beehiiv.com/products/';
const expectedProductMetadata = new Map([
  ['/books/jury-chess/', [
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=jury_chess_landing&utm_campaign=jury_chess&utm_content=jury_chess_primary`,
      bookKey: 'jury-chess',
      placement: 'jury_chess_landing_primary',
    },
  ]],
  ['/jury-chess-sample/', [
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=sample&utm_campaign=jury_chess_sample_v1&utm_content=sample_closing`,
      bookKey: 'jury-chess',
      placement: 'sample_closing',
    },
  ]],
  ['/books/', [
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=books_page&utm_campaign=jury_chess&utm_content=jury_chess_primary`,
      bookKey: 'jury-chess',
      placement: 'books_page_primary',
    },
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=books_page_cross_sell&utm_campaign=clancy_to_jury_chess&utm_content=clancy_trial_cross_sell`,
      bookKey: 'jury-chess',
      placement: 'books_page_cross_sell',
    },
    {
      href: 'https://cassiancreed.beehiiv.com/products/voir-dire-the-free-guide',
      bookKey: 'not_applicable',
      placement: 'books_page_free_guide',
    },
  ]],
  // Site Fix List v2 item 4 (Nov 26, 2026): the Jury Simulator points to the
  // free Voir Dire guide first, then Jury Chess.
  ['/voir-dire-simulator/', [
    {
      href: 'https://cassiancreed.beehiiv.com/products/voir-dire-the-free-guide',
      bookKey: 'not_applicable',
      count: 3,
      placements: ['voir_dire_sim_hero_free_guide', 'voir_dire_sim_end_free_guide', 'voir_dire_sim_learn_free_guide'],
    },
  ]],
  // Patterson guide links on /court-calendar/ and /international-court-watch/
  // removed 2026-10-31 (appeal decided Oct. 30, after the guide's edition).
  ['/post/what-actually-happens-on-day-one-of-a-high-profile-trial/', [
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=day_one_explainer&utm_campaign=jury_chess&utm_content=closing_cta`,
      bookKey: 'jury-chess',
      placement: 'day_one_explainer_closing',
    },
  ]],
  ['/court-dates/luigi-mangione/', [
    {
      href: `${juryChessProductUrl}?utm_source=cassiancreed.com&utm_medium=court_dates&utm_campaign=jury_chess&utm_content=court_dates_mangione_jury_chess`,
      bookKey: 'jury-chess',
      placement: 'court_dates_mangione_jury_chess',
    },
  ]],
]);

// Selected-case book banners are driven by dated calendar data. They may be
// absent after a tracked proceeding rolls out of the visible window, so verify
// their contract when rendered without treating a time-dependent absence as a
// site failure.
const conditionalProductMetadata = new Map([]);

const attributesFromAnchor = (anchor) => Object.fromEntries(
  [...anchor.matchAll(/\b([\w:-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value.replace(/(?:&amp;|&#x26;)/g, '&')]),
);

let beehiivProductAnchorCount = 0;
let notApplicableBookKeyCount = 0;
for (const [route, file] of routes) {
  const html = await readFile(file, 'utf8');
  const productAnchors = [...html.matchAll(/<a\b[^>]*>/gi)]
    .map(([anchor]) => attributesFromAnchor(anchor))
    .filter(({ href = '' }) => href.startsWith(beehiivProductUrlPrefix));
  beehiivProductAnchorCount += productAnchors.length;

  for (const anchor of productAnchors) {
    const bookKey = anchor['data-book-key'];
    const placement = anchor['data-cta-placement'];
    if (!bookKey || bookKey === '(not_set)' || !placement || placement === '(not_set)') {
      failures.push(`${route}: Beehiiv product CTA is missing analytics metadata for ${anchor.href}`);
    }
    if (bookKey === 'not_applicable') {
      notApplicableBookKeyCount += 1;
      if (anchor.href !== 'https://cassiancreed.beehiiv.com/products/voir-dire-the-free-guide') {
        failures.push(`${route}: data-book-key="not_applicable" is reserved for the free Voir Dire guide`);
      }
    }
  }

  for (const expected of expectedProductMetadata.get(route) ?? []) {
    const matches = productAnchors.filter(({ href }) => href === expected.href);
    if (matches.length !== (expected.count ?? 1)) {
      failures.push(`${route}: expected ${expected.count ?? 1} product CTA(s) for ${expected.href}, found ${matches.length}`);
      continue;
    }
    for (const actual of matches) {
      const placementOk = expected.placements
        ? expected.placements.includes(actual['data-cta-placement'])
        : actual['data-cta-placement'] === expected.placement;
      if (actual['data-book-key'] !== expected.bookKey || !placementOk) {
        failures.push(`${route}: product CTA metadata mismatch for ${expected.href}; expected ${expected.bookKey}/${expected.placement ?? expected.placements.join('|')}, found ${actual['data-book-key']}/${actual['data-cta-placement']}`);
      }
    }
  }

  const conditional = conditionalProductMetadata.get(route);
  if (conditional) {
    const matches = productAnchors.filter(({ href }) => href === conditional.href);
    if (matches.length > 1) {
      failures.push(`${route}: expected at most one conditional product CTA for ${conditional.href}, found ${matches.length}`);
    }
    const [actual] = matches;
    if (actual && (actual['data-book-key'] !== conditional.bookKey || actual['data-cta-placement'] !== conditional.placement)) {
      failures.push(`${route}: conditional product CTA metadata mismatch for ${conditional.href}; expected ${conditional.bookKey}/${conditional.placement}, found ${actual['data-book-key']}/${actual['data-cta-placement']}`);
    }
  }
}
if (beehiivProductAnchorCount < 14) failures.push(`expected at least 14 static Beehiiv product CTAs, found ${beehiivProductAnchorCount}`);
// The free Voir Dire guide is the only non-book product: 1 on /books/ + 3 on /voir-dire-simulator/.
if (notApplicableBookKeyCount !== 4) failures.push(`expected four free Voir Dire guide CTAs (1 on /books/, 3 on /voir-dire-simulator/), found ${notApplicableBookKeyCount}`);

const courtCalendarHtml = await readFile(routes.get('/court-calendar/'), 'utf8');
const courtCalendarJsonLd = [...courtCalendarHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(([, json]) => JSON.parse(json));
const courtCalendarGraph = courtCalendarJsonLd.flatMap((entry) => entry['@graph'] ?? []);
const courtSchedule = courtCalendarGraph.find((entry) => entry['@id'] === 'https://cassiancreed.com/court-calendar/#schedule');
const eventById = (id) => courtSchedule?.itemListElement
  ?.map(({ item }) => item)
  .find((item) => item['@id'] === `https://cassiancreed.com/court-calendar/#${id}`);
const aramburuEvent = eventById('aramburu-paris-trial');
const banksEvent = eventById('banks-federal-trial');
if (aramburuEvent && aramburuEvent.location?.address?.addressCountry !== 'FR') {
  failures.push('/court-calendar/: Aramburú structured-data country must be FR');
}
if (aramburuEvent && aramburuEvent.location?.address?.addressLocality !== 'Paris') {
  failures.push('/court-calendar/: Aramburú structured-data locality must be Paris');
}
if (banksEvent && banksEvent.location?.address?.addressCountry !== 'US') {
  failures.push('/court-calendar/: domestic structured-data country regression; active Banks event must remain US');
}

failures.push(...await validateSearchOutput(routes));

if (!existsSync(path.join(root, 'favicon.svg'))) failures.push('favicon.svg missing');
if (failures.length) {
  console.error(`Site validation failed (${failures.length}):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`Site validation passed: ${htmlFiles.length} HTML pages; titles, descriptions, H1s, image alts, IDs, links, anchors, and policy phrases checked.`);
