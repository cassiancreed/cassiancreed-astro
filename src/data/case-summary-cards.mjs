// Visible case-summary cards. Facts come from src/data/trending.json and the
// live court-calendar / international-watch rows already published on this site.
// Do not add a fact that is not already in those sources.

const PAID = {
  mangione: {
    bookKey: 'brian-thompson-luigi-mangione-two-courts',
    campaign: 'explainer_luigi_v1',
    label: 'Get the $1.99 guide',
  },
  clancy: {
    bookKey: 'lindsay-clancy-post-mistrial-field-guide',
    campaign: 'explainer_clancy_v1',
    label: 'Get the $1.99 guide',
  },
  murdaugh: {
    bookKey: 'murdaugh-retrial-guide',
    campaign: 'explainer_murdaugh_v1',
    label: 'Get the $1.99 guide',
  },
  bridegan: {
    bookKey: 'jared-bridegan-case-guide-v2',
    campaign: 'explainer_bridegan_v2',
    label: 'Get the $1.99 guide',
  },
  d4vd: {
    bookKey: 'guide-la-arraignment',
    product: 'celeste-rivas-hernandez-d4vd-charges-guide',
    campaign: 'explainer_d4vd_v2',
    label: 'Get the $1.99 guide',
  },
  greatWolf: {
    bookKey: 'great-wolf-lodge-case-guide',
    campaign: 'explainer_great_wolf_v1',
    label: 'Get the $1.99 guide',
  },
  robinson: {
    bookKey: 'charlie-kirk-case-guide',
    campaign: 'explainer_robinson_v1',
    label: 'Get the $1.99 guide',
  },
};

function paidGuide(spec, content) {
  if (!spec) return null;
  return {
    href: `https://cassiancreed.beehiiv.com/products/${spec.product || spec.bookKey}?utm_source=cassiancreed.com&utm_medium=case_summaries&utm_campaign=${spec.campaign}&utm_content=${content}`,
    bookKey: spec.bookKey,
    label: spec.label,
  };
}

const CARDS = [
  {
    match: (name) => /mangione/i.test(name),
    bullets: [
      'Brian Thompson was shot and killed in Manhattan in December 2024.',
      'On Dec. 18, 2026, a federal judge sentenced Luigi Mangione to 425 months in prison after his guilty plea to federal stalking charges.',
      'In the separate New York case he has pleaded not guilty to murder and is presumed innocent. That trial is set for Feb. 9, 2027.',
    ],
    freeHref: '/post/luigi-mangione-psychiatric-defense-withdrawn-trial-2026/',
    paid: PAID.mangione,
    paidContent: 'case_summaries_mangione',
  },
  {
    match: (name) => /clancy/i.test(name),
    bullets: [
      'Lindsay Clancy is charged with murder in the deaths of her three children. She has pleaded not guilty and is presumed innocent.',
      'Her first trial ended in a mistrial in September 2026. A mistrial is not a verdict.',
      'Prosecutors filed their state-high-court brief ahead of Jan. 8, 2027 arguments. A retrial is still set for March 29, 2027.',
    ],
    freeHref: '/post/lindsay-clancy-trial/',
    paid: PAID.clancy,
    paidContent: 'case_summaries_clancy',
  },
  {
    match: (name) => /murdaugh/i.test(name),
    bullets: [
      'Alex Murdaugh’s 2023 murder convictions were overturned in May 2026. That was not an acquittal.',
      'He is waiting for a new trial on two murder charges. He has pleaded not guilty and is presumed innocent of those charges.',
      'The retrial is set to begin April 5, 2027, in Sumter County. The date can change.',
    ],
    freeHref: '/post/the-murdaugh-murders-how-alex-murdaugh-was-convicted-and-why-he-now-faces-a-new-trial/',
    paid: PAID.murdaugh,
    paidContent: 'case_summaries_murdaugh',
  },
  {
    match: (name) => /bridegan|gardner|tenon/i.test(name),
    bullets: [
      'Mario Fernandez Saldana was sentenced to life in prison for first-degree murder in the killing of Jared Bridegan.',
      'Shanna Gardner and Henry Tenon are charged with first-degree murder. Both are presumed innocent.',
      'Jury selection for their joint trial is set for May 3, 2027.',
    ],
    freeHref: '/post/jared-bridegan-case-explained/',
    paid: PAID.bridegan,
    paidContent: 'case_summaries_bridegan',
  },
  {
    match: (name) => /rinderknecht|palisades/i.test(name),
    bullets: [
      'A federal jury found Jonathan Rinderknecht guilty on Nov. 20, 2026, of fire-related charges tied to the Palisades Fire.',
      'Prosecutors said he started the fire that grew into the January 2025 Palisades Fire, which killed 12 people.',
      'He has not been sentenced. Sentencing is set for March 17, 2027. A conviction can be challenged on appeal.',
    ],
    freeHref: '/post/jonathan-rinderknecht-palisades-fire-verdict-explained/',
  },
  {
    match: (name) => /bhatt/i.test(name),
    bullets: [
      'A Virginia jury found Naresh Bhatt guilty of first-degree murder in the death of his wife, Mamta Kafle Bhatt.',
      'He has not been sentenced. Sentencing is set for March 12, 2027.',
      'A conviction can be challenged on appeal.',
    ],
  },
  {
    match: (name) => /d4vd|david anthony burke/i.test(name),
    bullets: [
      'David Anthony Burke, the singer known as D4vd, is charged in the death of a 14-year-old girl.',
      'He has pleaded not guilty and is presumed innocent.',
      'His next listed court date is a status conference on Jan. 11, 2027. A status conference does not decide guilt.',
    ],
    freeHref: '/post/what-happens-at-d4vds-monday-hearing/',
    paid: PAID.d4vd,
    paidContent: 'case_summaries_d4vd',
  },
  {
    match: (name) => /harrison|great wolf/i.test(name),
    bullets: [
      'Metallica Rose Harrison is charged with two counts of criminal homicide in the deaths of her husband, Charles Harrison, and their 3-year-old son.',
      'She waived her preliminary hearing on Nov. 3, 2026. That is not a guilty plea. She is presumed innocent.',
      'A formal arraignment is listed for Jan. 7, 2027. That date comes from one news report and has not been confirmed on the court portal.',
    ],
    freeHref: '/post/what-happened-at-great-wolf-lodge-poconos-case/',
    paid: PAID.greatWolf,
    paidContent: 'case_summaries_great_wolf',
  },
  {
    match: (name) => /tyler robinson/i.test(name),
    bullets: [
      'Tyler Robinson is charged with aggravated murder and six other counts in the Charlie Kirk case.',
      'He has pleaded not guilty and is presumed innocent. Prosecutors are seeking the death penalty.',
      'Jury selection is set to begin June 21, 2028. The judge said the schedule could change.',
    ],
    freeHref: '/post/tyler-robinson-trial-date-charlie-kirk-case/',
    paid: PAID.robinson,
    paidContent: 'case_summaries_robinson',
  },
  {
    match: (name) => /morphew/i.test(name),
    bullets: [
      'Suzanne Morphew disappeared on Mother’s Day 2020. Her remains were found in 2023.',
      'Barry Morphew is charged with first-degree murder, has pleaded not guilty and is presumed innocent.',
      'The court lists a motions hearing for March 10-11, 2027. Trial is targeted for July 2027.',
    ],
    freeHref: '/post/barry-morphew-case-explained/',
  },
  {
    match: (name) => /kearney|turtleboy/i.test(name),
    bullets: [
      'Aidan Kearney is charged with witness intimidation and conspiracy counts tied to his coverage of the Karen Read case.',
      'On Dec. 16, 2026, a judge revoked his bail and he was taken into custody. He has pleaded not guilty and is presumed innocent.',
      'A hearing on how long the bail revocation lasts is listed for Dec. 23, 2026.',
    ],
  },
  {
    match: (name) => /karen read/i.test(name) && !/kearney|turtleboy/i.test(name),
    bullets: [
      'This is a civil case, not a criminal one. The family of John O’Keefe is suing Karen Read and two Canton bars.',
      'Read was acquitted of murder and manslaughter in June 2025.',
      'No court has found her liable in this lawsuit. A hearing is listed for Jan. 21, 2027.',
    ],
    freeHref: '/post/karen-read-was-acquitted-of-killing-john-o-keefe-his-family-is-still-waiting-for-answers/',
  },
  {
    match: (name) => /farwell/i.test(name),
    bullets: [
      'A federal jury found Matthew Farwell guilty on Nov. 10, 2026, in the death of Sandra Birchmore.',
      'He has not been sentenced. Sentencing is listed for Feb. 3, 2027.',
      'The verdict can still be challenged in post-trial motions and on appeal.',
    ],
    freeHref: '/court-dates/matthew-farwell/',
  },
  {
    match: (name) => /brevard/i.test(name),
    bullets: [
      'A D.C. jury found Gerald Brevard III guilty on Oct. 27, 2026, on 16 counts, including first-degree murder while armed.',
      'He has not been sentenced, so no judgment has been entered.',
      'Sentencing is set for Jan. 29, 2027.',
    ],
    freeHref: '/post/gerald-brevard-verdict-dc-homelessness-bias-law/',
  },
  {
    match: (name) => /gendron/i.test(name),
    bullets: [
      'Payton Gendron faces federal hate-crime charges in the May 14, 2022, shooting at a Tops supermarket in Buffalo.',
      'Ten people were killed. Prosecutors are seeking the death penalty.',
      'He is presumed innocent of the federal charges. Testimony ended Dec. 17. Closing arguments are set for Dec. 21, 2026.',
    ],
  },
  {
    match: (name) => /walsh/i.test(name),
    bullets: [
      'Corie Walsh is charged with first-degree murder in her young son’s death.',
      'She has pleaded not guilty and remains presumed innocent.',
      'The next listed court date is Jan. 5, 2027, to consider a defense request for pretrial release.',
    ],
  },
  {
    match: (name) => /mas.?ud|pan am|lockerbie/i.test(name),
    bullets: [
      'Abu Agila Mohammad Mas’ud Kheir Al-Marimi is charged in the 1988 bombing of Pan Am Flight 103.',
      'He has pleaded not guilty and is presumed innocent.',
      'A final pretrial conference is listed for Jan. 6, 2027. Jury selection is listed for Jan. 19, 2027.',
    ],
  },
  {
    match: (name) => /wagner|rhoden/i.test(name),
    bullets: [
      'George “Billy” Wagner III is charged in the 2016 killings of eight members of the Rhoden family.',
      'He has pleaded not guilty and is presumed innocent.',
      'The trial date stays Jan. 11, 2027. Reports say the trial is set in Seneca County, Ohio.',
    ],
  },
  {
    match: (name) => /reiner/i.test(name),
    bullets: [
      'Nick Reiner is charged with two murder counts in the deaths of Rob Reiner and Michele Singer Reiner.',
      'He pleaded not guilty in February 2026 and is presumed innocent.',
      'A hearing is listed for Jan. 13, 2027. That hearing does not decide guilt.',
    ],
  },
  {
    match: (name) => /lund|calcagni/i.test(name),
    bullets: [
      'Richard Lund is charged with murder and firearm-related offenses in the death of Mark Calcagni.',
      'He has pleaded not guilty and remains presumed innocent.',
      'A jury trial is listed for Jan. 15, 2027.',
    ],
  },
  {
    match: (name) => /arndt/i.test(name),
    bullets: [
      'Isaac Arndt was found guilty on Nov. 19, 2026.',
      'Sentencing is reported for Jan. 20, 2027, at 9 a.m.',
      'One outlet reported that date and time. Dates can change.',
    ],
  },
  {
    match: (name) => /elkins/i.test(name),
    bullets: [
      'A Macomb County jury found the defendant guilty of first-degree premeditated murder in the death of Ashley Elkins.',
      'The defendant’s name is left off because outlets spell it different ways.',
      'Sentencing is set for Jan. 21, 2027. The verdict can be challenged on appeal.',
    ],
  },
  {
    match: (name) => /bohm/i.test(name),
    bullets: [
      'Niamh Rolston, Peyton Stewart, Asha Weir and Deslyn Williams were killed in a Malibu crash.',
      'Fraser Michael Bohm is charged with four counts of murder and four counts of vehicular manslaughter. He has pleaded not guilty and is presumed innocent.',
      'Jury selection is set for Jan. 25, 2027.',
    ],
  },
  {
    match: (name) => /moore/i.test(name),
    bullets: [
      'Brianna Moore has pleaded not guilty to aggravated manslaughter of a child, child neglect and unlawfully moving a dead body.',
      'She is presumed innocent. Her November trial was canceled.',
      'The next hearing is set for Feb. 23, 2027. No new trial date has been set.',
    ],
  },
  {
    match: (name) => /wondra/i.test(name),
    bullets: [
      'Stacey Wondra is charged with first-degree murder, second-degree kidnapping and other counts.',
      'Wondra has pleaded not guilty and is presumed innocent.',
      'Jury selection and trial are listed to begin March 29, 2027.',
    ],
  },
  {
    match: (name) => /goncalves/i.test(name),
    bullets: [
      'This is a civil lawsuit, not a criminal case. The family of Kaylee Goncalves is suing Washington State University.',
      'Bryan Kohberger is not a defendant in this case.',
      'Nothing has been decided. A trial is listed for Sept. 13, 2027.',
    ],
  },
];

const TRENDING_EXTRAS = [
  {
    match: (title) => /duterte/i.test(title),
    name: 'Rodrigo Duterte — ICC case',
    href: '/international-court-watch/#duterte-trial-opening',
    date: 'Jan 12, 2027',
    sort: '2027-01-12',
    bullets: [
      'Former Philippine President Rodrigo Duterte is on trial at the International Criminal Court in The Hague.',
      'He is accused of crimes against humanity tied to the “war on drugs.” He pleaded not guilty and is presumed innocent.',
      'The court broke for the year. Hearings resume Jan. 12, 2027.',
    ],
    freeHref: '/post/how-an-icc-trial-works-duterte-case/',
  },
  {
    match: (title) => /susan smith/i.test(title),
    name: 'Susan Smith — parole hearing',
    href: '/court-calendar/#smith-susan-second-parole-hearing',
    date: 'Nov 19, 2026',
    sort: '2026-11-19',
    bullets: [
      'Susan Smith was convicted in 1995 of murder in the deaths of her two sons.',
      'On Nov. 19, 2026, South Carolina’s parole board voted to deny her parole.',
      'Under the law for her sentence, she can ask again in two years.',
    ],
    freeHref: '/post/susan-smith-parole-denied-2026-explained/',
  },
  {
    match: (title) => /glossip/i.test(title),
    name: 'Richard Glossip — Barry Van Treese case',
    href: '/court-calendar/#glossip-sentencing-2026-12-17',
    date: 'Dec 17, 2026',
    sort: '2026-12-17',
    bullets: [
      'Barry Van Treese was killed at an Oklahoma City motel in 1997.',
      'On Nov. 12, 2026, Richard Glossip pleaded guilty to accessory to first-degree murder.',
      'On Dec. 17, a judge sentenced him to 35 years, gave credit for time served, and ordered probation. He will not return to prison under this sentence.',
    ],
  },
  {
    match: (title) => /dwain hall/i.test(title),
    name: 'Dwain Hall — Sonia Exelby case',
    href: '/court-calendar/#dwain-hall-trial-2026-11-17',
    date: 'Nov 20, 2026',
    sort: '2026-11-20',
    bullets: [
      'A Florida jury found Dwain Hall guilty of first-degree murder and kidnapping in the death of Sonia Exelby.',
      'The judge sentenced him the same day, Nov. 20, 2026, to two life terms, served back to back.',
      'A conviction can be challenged on appeal.',
    ],
  },
  {
    match: (title) => /kosowski/i.test(title),
    name: 'Tomasz Kosowski — Steven Cozzi case',
    href: '/court-calendar/#kosowski-spencer-hearing',
    date: 'Nov 20, 2026',
    sort: '2026-11-20',
    bullets: [
      'A judge found Tomasz Kosowski guilty of first-degree murder in the death of attorney Steven Cozzi.',
      'On Nov. 20, 2026, the judge sentenced him to death.',
      'The sentence can be challenged on appeal.',
    ],
    freeHref: '/post/tomasz-kosowski-death-sentence-explained/',
  },
  {
    match: (title) => /kohberger|idaho student/i.test(title),
    name: 'Bryan Kohberger — Idaho student murders',
    href: '/court-calendar/#kohberger-disqualification-hearing',
    date: 'Dec 10, 2026',
    sort: '2026-12-10',
    bullets: [
      'Kaylee Goncalves, Madison Mogen, Xana Kernodle and Ethan Chapin were killed in 2022.',
      'Bryan Kohberger pleaded guilty and was sentenced to four life terms in July 2025. He is now asking to withdraw that plea.',
      'On Dec. 10, 2026, the judge refused to step aside from that case. No ruling on the plea itself has been reported here.',
    ],
    freeHref: '/post/what-happened-in-the-idaho-student-murders-the-bryan-kohberger-case-explained/',
  },
  {
    match: (title) => /allen|delphi/i.test(title),
    name: 'Richard Allen — Delphi murders appeal',
    href: '/court-calendar/#allen-appeal-argument',
    date: 'Dec 18, 2026',
    sort: '2026-12-18',
    bullets: [
      'Two teenage girls were killed near Delphi, Indiana, in February 2017.',
      'On Dec. 18, 2026, an appeals court overturned Richard Allen’s 2024 murder convictions and ordered a new trial.',
      'The ruling is not an acquittal. Allen is presumed innocent. No new trial date has been announced.',
    ],
    freeHref: '/post/the-delphi-murders-how-a-victims-own-phone-helped-convict-richard-allen/',
  },
];

function cardFor(name) {
  return CARDS.find((card) => card.match(name)) ?? null;
}

function decorate(row) {
  const card = cardFor(row.name);
  if (!card) {
    throw new Error(`case-summaries: no 3-bullet card for "${row.name}"`);
  }
  if (!Array.isArray(card.bullets) || card.bullets.length !== 3) {
    throw new Error(`case-summaries: "${row.name}" must have exactly 3 bullets`);
  }
  return {
    ...row,
    bullets: card.bullets,
    freeHref: card.freeHref || (row.href.startsWith('/post/') || row.href.startsWith('/court-dates/') || row.href.startsWith('/case-summaries/') ? row.href : null),
    paid: paidGuide(card.paid, card.paidContent || 'case_summaries_card'),
  };
}

function cardKey(name) {
  const card = cardFor(name);
  if (card) return card.match.toString();
  const extra = TRENDING_EXTRAS.find((item) => item.match(name));
  return extra ? extra.match.toString() : name.toLowerCase();
}

export function buildCaseSummaryCards(active, trendingCases = []) {
  const cards = [];
  const seen = new Set();

  for (const row of active.map(decorate)) {
    const key = cardKey(row.name);
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push(row);
  }

  for (const trend of trendingCases) {
    const extra = TRENDING_EXTRAS.find((item) => item.match(trend.title));
    if (extra) {
      const key = extra.match.toString();
      if (seen.has(key) || cards.some((row) => extra.match(row.name))) continue;
      cards.push({
        name: extra.name,
        href: extra.href,
        date: extra.date,
        sort: extra.sort,
        pinned: false,
        bullets: extra.bullets,
        freeHref: extra.freeHref || null,
        paid: paidGuide(extra.paid, extra.paidContent || 'case_summaries_card'),
      });
      seen.add(key);
      continue;
    }
    const already = cards.some((row) => cardFor(row.name)?.match(trend.title));
    if (!already && !CARDS.some((card) => card.match(trend.title))) {
      throw new Error(`case-summaries: trending case "${trend.title}" is not listed`);
    }
  }

  return cards.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (a.sort || '9999-99-99').localeCompare(b.sort || '9999-99-99') || a.name.localeCompare(b.name);
  });
}
