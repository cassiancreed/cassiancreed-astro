import { JURY_CHESS_PRICE_TEXT } from './book-prices.mjs';
// NEP-20261018-CAL-04: reviewed case matches shared by every calendar surface.
// Only live, priced products and non-archived published posts are eligible.
// Source dates, court times, notes and legal posture remain in the original TSVs.
const EXISTING_CASE_GUIDES = {
  'burke-prelim': {
    url: 'https://cassiancreed.beehiiv.com/products/celeste-rivas-hernandez-d4vd-charges-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_d4vd_v2&utm_content=status_entry',
    text: 'Read the Case Chess guide: The D4vd Case — $1.99',
    bookKey: 'guide-la-arraignment',
    placement: 'court_calendar_d4vd_status_entry',
  },
  'parker-smith-first-appearance': {
    url: 'https://cassiancreed.beehiiv.com/products/both-sides-michelle-parker-guide-v3?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_parker_bothsides_v3&utm_content=first_appearance_entry',
    text: 'Both Sides of the Story: Michelle Parker — Can There Be a Murder Case With No Body?',
    bookKey: 'both-sides-michelle-parker-guide-v3',
    placement: 'court_calendar_parker_bothsides_first_appearance_entry',
  },
  'parker-smith-bond-hearing': {
    url: 'https://cassiancreed.beehiiv.com/products/both-sides-michelle-parker-guide-v3?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_parker_bothsides_v3&utm_content=bond_hearing_entry',
    text: 'Both Sides of the Story: Michelle Parker — Can There Be a Murder Case With No Body?',
    bookKey: 'both-sides-michelle-parker-guide-v3',
    placement: 'court_calendar_parker_bothsides_bond_hearing_entry',
  },
  'pike-execution': {
    url: 'https://cassiancreed.beehiiv.com/products/christa-pike-failed-execution-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_pike_v1&utm_content=next_step_entry',
    text: 'Get Case Chess: The Christa Pike Case — timeline, every court step, six paths ahead — $1.99',
    bookKey: 'christa-pike-failed-execution-guide',
    placement: 'court_calendar_pike_next_step_entry',
  },
  'pike-stay-denial-sep23': {
    url: 'https://cassiancreed.beehiiv.com/products/christa-pike-failed-execution-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_pike_v1&utm_content=stay_denial_entry',
    text: 'Get Case Chess: The Christa Pike Case — timeline, every court step, six paths ahead — $1.99',
    bookKey: 'christa-pike-failed-execution-guide',
    placement: 'court_calendar_pike_stay_denial_entry',
  },
  'pike-clemency-denial-sep28': {
    url: 'https://cassiancreed.beehiiv.com/products/christa-pike-failed-execution-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_pike_v1&utm_content=clemency_entry',
    text: 'Get Case Chess: The Christa Pike Case — timeline, every court step, six paths ahead — $1.99',
    bookKey: 'christa-pike-failed-execution-guide',
    placement: 'court_calendar_pike_clemency_entry',
  },
  'mangione-state-double-jeopardy-hearing': {
    url: 'https://cassiancreed.beehiiv.com/products/brian-thompson-luigi-mangione-two-courts?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_luigi_v1&utm_content=state_entry',
    text: 'Read the Case Chess guide: The Brian Thompson Case — $1.99',
    bookKey: 'brian-thompson-luigi-mangione-two-courts',
    placement: 'court_calendar_mangione_state_entry',
  },
  'mangione-federal-sentencing': {
    url: 'https://cassiancreed.beehiiv.com/products/brian-thompson-luigi-mangione-two-courts?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_luigi_v1&utm_content=federal_entry',
    text: 'Read the Case Chess guide: The Brian Thompson Case — $1.99',
    bookKey: 'brian-thompson-luigi-mangione-two-courts',
    placement: 'court_calendar_mangione_federal_entry',
  },
  'clancy-november-motions': {
    url: 'https://cassiancreed.beehiiv.com/products/lindsay-clancy-post-mistrial-field-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_clancy_v1&utm_content=november_entry',
    text: 'Read the Case Chess guide: The Lindsay Clancy Case — $1.99',
    bookKey: 'lindsay-clancy-post-mistrial-field-guide',
    placement: 'court_calendar_clancy_november_entry',
  },
  'clancy-status-hearing': {
    url: 'https://cassiancreed.beehiiv.com/products/lindsay-clancy-post-mistrial-field-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_clancy_v1&utm_content=status_entry',
    text: 'Read the Case Chess guide: The Lindsay Clancy Case — $1.99',
    bookKey: 'lindsay-clancy-post-mistrial-field-guide',
    placement: 'court_calendar_clancy_status_entry',
  },
  'clancy-trial': {
    url: 'https://cassiancreed.beehiiv.com/products/lindsay-clancy-post-mistrial-field-guide?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=explainer_clancy_v1&utm_content=mistrial_entry',
    text: 'Read the Case Chess guide: The Lindsay Clancy Case — $1.99',
    bookKey: 'lindsay-clancy-post-mistrial-field-guide',
    placement: 'court_calendar_clancy_mistrial_entry',
  },
  // patterson-appeal: guide link removed 2026-10-31. The Court of Appeal ruled
  // Oct. 30, 2026, after the guide's edition; the guide's cutoff date was not
  // verifiable, so no buy link runs until the listing carries a status note.
};

export const CALENDAR_EXPLAINER_CASES = [
  {
    "key": "parker",
    "entryIds": [
      "parker-smith-first-appearance",
      "parker-smith-bond-hearing"
    ],
    "free": [
      {
        "url": "/post/michelle-parker-case-dale-smith-charged-no-body/",
        "text": "The Michelle Parker Case: How Can There Be a Murder Charge When She Has Never Been Found?"
      }
    ],
    "paid": [
      "both-sides-michelle-parker-guide-v3"
    ]
  },
  {
    "key": "pike",
    "entryIds": [
      "pike-execution",
      "pike-stay-denial-sep23",
      "pike-clemency-denial-sep28"
    ],
    "free": [
      {
        "url": "/post/christa-pike-failed-execution-what-happens-next/",
        "text": "Christa Pike Case: What Happens After a Failed Execution?"
      }
    ],
    "paid": [
      "christa-pike-failed-execution-guide"
    ]
  },
  {
    "key": "clancy",
    "entryIds": [
      "clancy-trial",
      "clancy-status-hearing",
      "clancy-november-motions",
      "clancy-hearing-2026-11-16"
    ],
    "free": [
      {
        "url": "/post/lindsay-clancy-trial/",
        "text": "Lindsay Clancy trial tracker: Mistrial, pending charges and next hearing"
      },
      {
        "url": "/post/lindsay-clancy-trial-2026-postpartum-psychosis/",
        "text": "Postpartum psychosis and criminal responsibility: A careful guide to the Lindsay Clancy case"
      },
      {
        "url": "/post/lindsay-clancy-trial-postpartum-mental-health-legal-nexus/",
        "text": "The Legal Nexus of Postpartum Mental Health: An Investigative Report on the Lindsay Clancy Trial"
      },
      {
        "url": "/post/the-lindsay-clancy-case-three-children-one-trial-and-the-questions-massachusetts-must-answer/",
        "text": "The Lindsay Clancy Case: Three Children, One Trial, and the Questions Massachusetts Must Answer"
      },
      {
        "url": "/post/ngri-massachusetts-explainer/",
        "text": "'Not Criminally Responsible' Does Not Mean Walking Free: What the Verdict Actually Triggers in Massachusetts"
      },
      {
        "url": "/post/what-actually-happens-on-day-one-of-a-high-profile-trial/",
        "text": "What Actually Happens on Day One of a High-Profile Trial"
      }
    ],
    "paid": [
      "lindsay-clancy-post-mistrial-field-guide"
    ]
  },
  {
    "key": "murdaugh",
    "entryIds": [
      "murdaugh-retrial",
      "murdaugh-nov13-hearing",
      "murdaugh-venue-reserved"
    ],
    "free": [
      {
        "url": "/post/the-murdaugh-murders-how-alex-murdaugh-was-convicted-and-why-he-now-faces-a-new-trial/",
        "text": "The Murdaugh Murders: How Alex Murdaugh Was Convicted — and Why He Now Faces a New Trial"
      }
    ],
    "paid": [
      "murdaugh-retrial-guide"
    ]
  },
  {
    "key": "tupac",
    "entryIds": [
      "davis-tupac-openings"
    ],
    "free": [
      {
        "url": "/post/why-was-keffe-d-convicted-tupac-shakur/",
        "text": "Tupac Case: What Keffe D’s Reported Sentence Means"
      }
    ],
    "paid": [
      "tupac-shakur-keffe-d-case-guide"
    ]
  },
  {
    "key": "anthony",
    "entryIds": [
      "anthony-recusal",
      "anthony-new-trial"
    ],
    "free": [
      {
        "url": "/post/a-jury-convicted-a-family-still-grieves-karmelo-anthony-verdict/",
        "text": "A Jury Convicted. A Family Still Grieves. The Trial of Karmelo Anthony Is Over — What Comes Next."
      }
    ],
    "paid": [
      "guide-frisco-verdict"
    ]
  },
  {
    "key": "dominguez",
    "entryIds": [
      "dominguez-placement"
    ],
    "free": [
      {
        "url": "/post/what-a-racial-justice-act-violation-means-dominguez/",
        "text": "What a Racial Justice Act Violation Means in the Dominguez Retrial"
      }
    ],
    "paid": []
  },
  {
    "key": "peck",
    "entryIds": [
      "peck-pretrial"
    ],
    "free": [
      {
        "url": "/post/baby-boy-doe-mansfield-1985/",
        "text": "Baby Boy Doe Case Update: Dianne Curry Peck and DNA"
      }
    ],
    "paid": []
  },
  {
    "key": "millete",
    "entryIds": [
      "millete-sentencing"
    ],
    "free": [
      {
        "url": "/post/the-maya-millete-case-larry-milletes-no-body-murder-trial-explained/",
        "text": "The Maya Millete Case: Larry Millete's 'No-Body' Murder Trial, Explained"
      }
    ],
    "paid": []
  },
  {
    "key": "d4vd",
    "entryIds": [
      "burke-prelim",
      "burke-status-2027-01-11"
    ],
    "free": [
      {
        "url": "/post/what-happens-at-d4vds-monday-hearing/",
        "text": "What Happens at D4vd's Monday Hearing"
      }
    ],
    "paid": [
      "guide-la-arraignment"
    ]
  },
  {
    "key": "bridegan",
    "entryIds": [
      "gardner-pretrial-2026-10-27",
      "gardner-final-pretrial-2027-04-26",
      "gardner-jury-selection",
      "gardner-trial",
      "bridegan-fernandez-trial"
    ],
    "free": [
      {
        "url": "/post/jared-bridegan-case-explained/",
        "text": "The Jared Bridegan Case: Where It Stands and What Happens Next"
      }
    ],
    "paid": [
      "jared-bridegan-case-guide-v2"
    ]
  },
  {
    "key": "patterson",
    "entryIds": [
      "patterson-appeal"
    ],
    "free": [
      {
        "url": "/post/erin-patterson-case-explained/",
        "text": "The Erin Patterson Case: Appeal Dismissed, Sentence Raised to Life Without Parole"
      }
    ],
    "paid": []
  },
  {
    "key": "delphi",
    "entryIds": [
      "allen-appeal-argument"
    ],
    "free": [
      {
        "url": "/post/the-delphi-murders-how-a-victims-own-phone-helped-convict-richard-allen/",
        "text": "The Delphi Murders: How a Victim's Own Phone Helped Convict Richard Allen"
      }
    ],
    "paid": []
  },
  {
    "key": "irasema",
    "entryIds": [
      "unconfirmed-2"
    ],
    "free": [
      {
        "url": "/post/irasema-chavez-mayra-velasquez-arlington-cold-case/",
        "text": "Irasema Chavez Case: Mayra Velasquez Charged in 2012 Arlington Killing"
      }
    ],
    "paid": []
  },
  {
    "key": "taylor-parker",
    "entryIds": [
      "unconfirmed-3"
    ],
    "free": [
      {
        "url": "/post/the-taylor-parker-case-the-murder-of-reagan-simmons-hancock-and-where-it-stands-now/",
        "text": "The Taylor Parker Case: The Murder of Reagan Simmons-Hancock and Where It Stands Now"
      },
      {
        "url": "/post/maternal-instinct-netflix-forensic-evidence-taylor-parker/",
        "text": "What the Evidence in Maternal Instinct Actually Shows"
      }
    ],
    "paid": []
  },
  {
    "key": "soho-1979-disappearance",
    "entryIds": [
      "unconfirmed-4"
    ],
    "free": [
      {
        "url": "/post/soho-1979-disappearance-supreme-court-2026-conviction-reinstated/",
        "text": "The 1979 SoHo Disappearance — SCOTUS Reinstates Pedro Hernandez Conviction"
      }
    ],
    "paid": []
  },
  {
    "key": "kohberger",
    "entryIds": [
      "unconfirmed-6",
      "kohberger-disqualification-hearing"
    ],
    "free": [
      {
        "url": "/post/what-happened-in-the-idaho-student-murders-the-bryan-kohberger-case-explained/",
        "text": "The Idaho Student Murders: How Bryan Kohberger Was Caught, Pleaded Guilty, and Was Sentenced"
      }
    ],
    "paid": []
  },
  {
    "key": "apalachee-plea-hearing",
    "entryIds": [
      "completed-1"
    ],
    "free": [
      {
        "url": "/post/apalachee-plea-hearing-what-a-non-negotiated-plea-means/",
        "text": "Apalachee Plea Hearing: What a Non-Negotiated Plea Means"
      }
    ],
    "paid": []
  },
  {
    "key": "melgar",
    "entryIds": [
      "completed-3"
    ],
    "free": [
      {
        "url": "/post/nestor-hernandez-melgar-lindsay-geary-case/",
        "text": "The Nestor Hernandez Melgar Case: What Happened to Lindsay Geary"
      },
      {
        "url": "/post/nestor-hernandez-melgar-sentencing/",
        "text": "Nestor Hernandez Melgar Sentencing: Life in Prison in the Lindsay Geary Case"
      },
      {
        "url": "/post/anatomy-of-a-murder-trial-hernandez-melgar/",
        "text": "Anatomy of a Murder Trial: Hernandez Melgar and the Evidence That Convicted Without DNA"
      },
      {
        "url": "/post/how-washington-courts-work-hernandez-melgar/",
        "text": "How Washington State Courts Work: The Hernandez Melgar Case Explained"
      },
      {
        "url": "/post/murder-staged-as-suicide-hernandez-melgar/",
        "text": "The Jury Said Murder. The Medical Examiner Said Undetermined. Here's How Prosecutors Won Anyway."
      }
    ],
    "paid": []
  },
  {
    "key": "mangione",
    "entryIds": [
      "mangione-state-double-jeopardy-hearing",
      "mangione-state-prosecution-answer-oct9",
      "mangione-state-defense-reply-oct30",
      "mangione-federal-sentencing"
    ],
    "free": [
      {
        "url": "/post/luigi-mangione-psychiatric-defense-withdrawn-trial-2026/",
        "text": "Read the Brian Thompson case explainer"
      }
    ],
    "paid": [
      "brian-thompson-luigi-mangione-two-courts"
    ]
  },
  {
    "key": "nancy",
    "entryIds": [
      "inv-nancy-guthrie"
    ],
    "free": [
      {
        "url": "/post/nancy-guthrie-case-update-verified-timeline/",
        "text": "Nancy Guthrie Case Update: The Verified Timeline and What Changed"
      },
      {
        "url": "/post/nancy-guthrie-abduction-what-we-know/",
        "text": "Nancy Guthrie Update: What We Know About the Tucson Abduction"
      },
      {
        "url": "/post/nancy-guthrie-arizona-federal-kidnapping-jurisdiction/",
        "text": "Why Arizona and the FBI Are Both Involved in the Nancy Guthrie Case"
      },
      {
        "url": "/post/nancy-guthrie-ransom-notes-what-they-reveal/",
        "text": "Nancy Guthrie Ransom Notes: What They Reveal—and What They Do Not Prove"
      }
    ],
    "paid": []
  },
  {
    "key": "daybell",
    "entryIds": [
      "vallow-idaho-appeal-argument",
      "chad-daybell-appeal"
    ],
    "free": [
      {
        "url": "/post/lori-vallow-daybell-case-and-appeal/",
        "text": "Read the Lori Vallow Daybell case background"
      }
    ],
    "paid": []
  },
  {
    "key": "menendez",
    "entryIds": [
      "menendez-parole-watch"
    ],
    "free": [
      {
        "url": "/post/the-menendez-brothers-case-from-the-1989-murders-to-the-2025-resentencing-and-parole-fight/",
        "text": "The Menendez Brothers Case: From the 1989 Murders to the 2025 Resentencing and Parole Fight"
      }
    ],
    "paid": []
  },
  {
    "key": "combs",
    "entryIds": [
      "combs-appeal-watch"
    ],
    "free": [
      {
        "url": "/post/diddy-s-verdict-explained-what-sean-combs-was-convicted-of-and-what-the-jury-rejected/",
        "text": "Diddy's Verdict, Explained: What Sean Combs Was Convicted Of — and What the Jury Rejected"
      }
    ],
    "paid": []
  },
  {
    "key": "read",
    "entryIds": [
      "read-civil-watch"
    ],
    "free": [
      {
        "url": "/post/karen-read-was-acquitted-of-killing-john-o-keefe-his-family-is-still-waiting-for-answers/",
        "text": "Karen Read Was Acquitted of Killing John O'Keefe. His Family Is Still Waiting for Answers."
      }
    ],
    "paid": []
  },
  {
    "key": "heuermann",
    "entryIds": [
      "completed-4"
    ],
    "free": [
      {
        "url": "/post/rex-heuermann-sentencing-june-17-what-the-plea-established/",
        "text": "Rex Heuermann Sentenced in the Gilgo Beach Murders: What the Plea Established and What Comes Next"
      },
      {
        "url": "/post/the-gilgo-beach-murders-rex-heuermann-pleads-guilty-and-eight-women-are-finally-named/",
        "text": "The Gilgo Beach Murders: Inside the Long Island Serial Killer Case"
      },
      {
        "url": "/post/gilgo-beach-murders-science-unravels-nightmare/",
        "text": "The Gilgo Beach Murders: When Science Unravels a Decades-Long Nightmare"
      }
    ],
    "paid": []
  },
  {
    "key": "robinson",
    "entryIds": [
      "robinson-bindover-argument",
      "robinson-pretrial-conference",
      "robinson-trial-schedule-ruling-2026-11-09"
    ],
    "free": [
      {
        "url": "/post/tyler-robinson-trial-date-charlie-kirk-case/",
        "text": "When Is Tyler Robinson's Trial? No Date Yet in the Charlie Kirk Case"
      },
      {
        "url": "/post/inconclusive-ballistics-explained/",
        "text": "What 'Inconclusive Ballistics' Actually Means in a Criminal Case"
      }
    ],
    "paid": [
      "charlie-kirk-case-guide"
    ]
  },
  {
    "key": "great-wolf",
    "entryIds": [
      "great-wolf-lodge-harrison-preliminary"
    ],
    "free": [
      {
        "url": "/post/what-happened-at-great-wolf-lodge-poconos-case/",
        "text": "What Happened at Great Wolf Lodge in the Poconos? The Case Explained"
      }
    ],
    "paid": [
      "great-wolf-lodge-case-guide"
    ]
  },
  {
    "key": "alexander",
    "entryIds": [
      "alexander-brothers-sentencing"
    ],
    "free": [
      {
        "url": "/post/alexander-brothers-sentencing-what-sentence-did-they-get/",
        "text": "Alexander Brothers Sentencing: What Sentence Did They Get?"
      }
    ],
    "paid": [
      "alexander-brothers-case-guide"
    ]
  }
];
const HISTORICAL_ROUNDUPS = [
  {
    "url": "/post/this-week-in-court-august-30-2026/",
    "text": "This Week in Court: Aug. 30-Sept. 5 (background)",
    "keys": [
      "clancy",
      "tupac",
      "d4vd",
      "robinson"
    ],
    "ids": [
      "banks-federal-trial"
    ]
  },
  {
    "url": "/post/this-week-in-court-september-13-2026/",
    "text": "This Week in Court: Sept. 13-19 (background)",
    "keys": [],
    "ids": [
      "reiner-probate",
      "reiner-criminal-pretrial",
      "reiner-trust-access-oct23",
      "masud-lockerbie-status",
      "smith-pretrial-conference"
    ]
  },
  {
    "url": "/post/this-week-in-court-october-4-2026/",
    "text": "This Week in Court: Oct. 5-11 (background)",
    "keys": [],
    "ids": [
      "bhatt-jury-selection",
      "wiggins-triple-murder-trial",
      "reiner-probate",
      "reiner-criminal-pretrial",
      "reiner-trust-access-oct23",
      "kosowski-spencer-hearing"
    ]
  }
];
const WEEKLY_ROUNDUP_IDS = new Set(["farwell-trial-oct19","burke-prelim","sullivan-jury-trial","reiner-criminal-pretrial","reiner-trust-access-oct23","crum-spencer-hearing","robinson-pretrial-conference"]);
const WEEKLY_ROUNDUP = {"url":"/post/this-week-in-court-october-19-23-2026/","text":"This Week in Court: Oct. 19-23"};
export const LIVE_PRODUCTS = {
  "guide-frisco-verdict": {
    "url": "https://cassiancreed.beehiiv.com/products/austin-metcalf-karmelo-anthony-case-guide",
    "title": "Case Chess: The Karmelo Anthony Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "both-sides-michelle-parker-guide-v3": {
    "url": "https://cassiancreed.beehiiv.com/products/both-sides-michelle-parker-guide-v3",
    "title": "Both Sides of the Story: Michelle Parker — Can There Be a Murder Case With No Body?",
    "price": "$1.99"
  },
  "guide-la-arraignment": {
    "url": "https://cassiancreed.beehiiv.com/products/celeste-rivas-hernandez-d4vd-charges-guide",
    "title": "Case Chess: The D4vd Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "brian-thompson-luigi-mangione-two-courts": {
    "url": "https://cassiancreed.beehiiv.com/products/brian-thompson-luigi-mangione-two-courts",
    "title": "Case Chess: The Brian Thompson Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "christa-pike-failed-execution-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/christa-pike-failed-execution-guide",
    "title": "Case Chess: The Christa Pike Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "case-chess-erin-patterson": {
    "url": "https://cassiancreed.beehiiv.com/products/case-chess-erin-patterson",
    "title": "Case Chess: The Erin Patterson Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "lindsay-clancy-post-mistrial-field-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/lindsay-clancy-post-mistrial-field-guide",
    "title": "Case Chess: The Lindsay Clancy Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "jared-bridegan-case-guide-v2": {
    "url": "https://cassiancreed.beehiiv.com/products/jared-bridegan-case-guide-v2",
    "title": "Case Chess: The Jared Bridegan Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "eric-richins-kouri-evidence-verdict": {
    "url": "https://cassiancreed.beehiiv.com/products/eric-richins-kouri-evidence-verdict",
    "title": "Case Chess: The Eric Richins Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "jury-chess": {
    "url": "https://cassiancreed.beehiiv.com/products/jury-chess-authority-edition-v3-2",
    "title": "Jury Chess: How Criminal Jury Trials Actually Work",
    "price": JURY_CHESS_PRICE_TEXT
  },
  "tupac-shakur-keffe-d-case-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/tupac-shakur-keffe-d-case-guide",
    "title": "Case Chess: The Tupac Shakur Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "murdaugh-retrial-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/murdaugh-retrial-guide",
    "title": "Case Chess: The Alex Murdaugh Case — What's Actually Happening and What It Means",
    "price": "$1.99"
  },
  "great-wolf-lodge-case-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/great-wolf-lodge-case-guide",
    "title": "The Great Wolf Lodge Case Guide",
    "price": "$1.99"
  },
  "charlie-kirk-case-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/charlie-kirk-case-guide",
    "title": "The Charlie Kirk Case Guide",
    "price": "$1.99"
  },
  "alexander-brothers-case-guide": {
    "url": "https://cassiancreed.beehiiv.com/products/alexander-brothers-case-guide",
    "title": "The Alexander Brothers: A Reader's Case Guide (2026)",
    "price": "$1.99"
  }
};
const PRODUCT_CAMPAIGNS = {
  "great-wolf-lodge-case-guide": "explainer_great_wolf_v1",
  "charlie-kirk-case-guide": "explainer_robinson_v1",
  "alexander-brothers-case-guide": "explainer_alexander_v1",
  "murdaugh-retrial-guide": "explainer_murdaugh_v1",
  "guide-frisco-verdict": "explainer_anthony_v1",
  "jared-bridegan-case-guide-v2": "explainer_bridegan_v2",
  "tupac-shakur-keffe-d-case-guide": "explainer_tupac_v1"
};
const PUBLISHED_POSTS = new Set([
  "/post/alexander-brothers-sentencing-what-sentence-did-they-get/",
  "/post/a-jury-convicted-a-family-still-grieves-karmelo-anthony-verdict/",
  "/post/baby-boy-doe-mansfield-1985/",
  "/post/anatomy-of-a-murder-trial-hernandez-melgar/",
  "/post/clinton-county-iowa-1975-jane-doe-case-timeline/",
  "/post/can-you-be-convicted-of-murder-without-a-body/",
  "/post/clinton-county-iowa-1975-jane-doe-study-guide/",
  "/post/beyond-the-case-file-5-surprising-realities/",
  "/post/clinton-county-iowa-1975-jane-doe-identified-faq/",
  "/post/christa-pike-failed-execution-what-happens-next/",
  "/post/eugene-gligor-leslie-preer/",
  "/post/erin-patterson-case-explained/",
  "/post/chevy-chase-cold-case-dna/",
  "/post/does-criminal-profiling-actually-work/",
  "/post/soho-1979-disappearance-supreme-court-2026-conviction-reinstated/",
  "/post/apalachee-plea-hearing-what-a-non-negotiated-plea-means/",
  "/post/diddy-s-verdict-explained-what-sean-combs-was-convicted-of-and-what-the-jury-rejected/",
  "/post/how-washington-courts-work-hernandez-melgar/",
  "/post/how-a-family-tree-catches-killers/",
  "/post/how-are-missing-people-found-the-science-of-the-search/",
  "/post/inconclusive-ballistics-explained/",
  "/post/how-investigators-search-for-a-victims-remains/",
  "/post/first-degree-second-degree-manslaughter-what-s-the-difference/",
  "/post/how-investigators-weigh-evidence-plain-english/",
  "/post/gilgo-beach-murders-science-unravels-nightmare/",
  "/post/karen-read-was-acquitted-of-killing-john-o-keefe-his-family-is-still-waiting-for-answers/",
  "/post/leslie-preer-murder/",
  "/post/clinton-county-iowa-1975-jane-doe-identification/",
  "/post/lindsay-clancy-trial-2026-postpartum-psychosis/",
  "/post/irasema-chavez-mayra-velasquez-arlington-cold-case/",
  "/post/lindsay-clancy-trial-postpartum-mental-health-legal-nexus/",
  "/post/jane-hart-benton-county-jane-doe-identified/",
  "/post/jane-hart-1976-case-file/",
  "/post/jared-bridegan-case-explained/",
  "/post/lindsay-clancy-trial/",
  "/post/maternal-instinct-netflix-forensic-evidence-taylor-parker/",
  "/post/nancy-guthrie-abduction-what-we-know/",
  "/post/meet-ai-al-the-forensic-method/",
  "/post/murder-staged-as-suicide-hernandez-melgar/",
  "/post/mexico-surfer-trial-opening-days/",
  "/post/luigi-mangione-psychiatric-defense-withdrawn-trial-2026/",
  "/post/michelle-parker-case-dale-smith-charged-no-body/",
  "/post/nestor-hernandez-melgar-sentencing/",
  "/post/ngri-massachusetts-explainer/",
  "/post/nancy-guthrie-case-update-verified-timeline/",
  "/post/nestor-hernandez-melgar-lindsay-geary-case/",
  "/post/nancy-guthrie-arizona-federal-kidnapping-jurisdiction/",
  "/post/nancy-guthrie-ransom-notes-what-they-reveal/",
  "/post/othram-genetic-genealogy-leslie-preer-cold-case/",
  "/post/sara-gilson-jeremiah-duffey-owasso-case-file/",
  "/post/rachel-morin-case-timeline/",
  "/post/reading-the-crime-scene-what-forensics-reveals/",
  "/post/rex-heuermann-sentencing-june-17-what-the-plea-established/",
  "/post/stalking-documentation-digital-safety-finding-help/",
  "/post/the-frame-the-banfield-au-pair-affair-the-full-account/",
  "/post/the-gabby-petito-case-timeline-investigation-and-lasting-impact/",
  "/post/the-gilgo-beach-murders-rex-heuermann-pleads-guilty-and-eight-women-are-finally-named/",
  "/post/the-delphi-murders-how-a-victims-own-phone-helped-convict-richard-allen/",
  "/post/the-casey-goodson-jr-case-ex-deputy-jason-meade-reckless-homicide-conviction-explained/",
  "/post/the-frame-christine-banfield-joseph-ryan-fairfax-au-pair-murders/",
  "/post/the-btk-killer-how-dennis-rader-was-finally-caught/",
  "/post/the-golden-state-killer-how-genetic-genealogy-caught-joseph-deangelo/",
  "/post/the-menendez-brothers-case-from-the-1989-murders-to-the-2025-resentencing-and-parole-fight/",
  "/post/the-murdaugh-murders-how-alex-murdaugh-was-convicted-and-why-he-now-faces-a-new-trial/",
  "/post/the-lindsay-clancy-case-three-children-one-trial-and-the-questions-massachusetts-must-answer/",
  "/post/the-maya-millete-case-larry-milletes-no-body-murder-trial-explained/",
  "/post/the-laci-peterson-case-what-happened-and-where-scott-peterson-s-case-stands-now/",
  "/post/kouri-richins-eric-richins-murder/",
  "/post/the-murder-of-rachel-morin-how-her-case-was-solved/",
  "/post/lori-vallow-daybell-case-and-appeal/",
  "/post/the-trail-the-murder-of-rachel-morin-the-full-account/",
  "/post/this-week-in-court-september-13-2026/",
  "/post/the-killing-of-rachel-nickell-how-dna-caught-robert-napper-and-cleared-colin-stagg/",
  "/post/the-taylor-parker-case-the-murder-of-reagan-simmons-hancock-and-where-it-stands-now/",
  "/post/this-week-in-court-october-4-2026/",
  "/post/this-week-in-court-october-19-23-2026/",
  "/post/this-week-in-court-august-30-2026/",
  "/post/warning-signs-the-science-validates-a-safety-system/",
  "/post/two-names-that-come-first-dominic-russo-and-davion-flanagan/",
  "/post/tyler-robinson-trial-date-charlie-kirk-case/",
  "/post/what-happens-at-d4vds-monday-hearing/",
  "/post/what-happened-at-great-wolf-lodge-poconos-case/",
  "/post/what-a-racial-justice-act-violation-means-dominguez/",
  "/post/what-actually-happens-on-day-one-of-a-high-profile-trial/",
  "/post/what-happened-in-the-idaho-student-murders-the-bryan-kohberger-case-explained/",
  "/post/what-actually-happens-when-a-jury-deliberates/",
  "/post/why-was-keffe-d-convicted-tupac-shakur/",
  "/post/why-do-innocent-people-confess-to-crimes-they-didn-t-commit/",
  "/post/what-is-coercive-control-the-signs-examples-and-what-to-do/",
  "/post/why-do-some-murders-go-unsolved-linkage-blindness/",
  "/post/whose-consent-travels-across-borders/"
]);
// Reviewed event matches, not case names or stale IDs. No book is inferred
// from a hearing's notes, a grand jury, or an appellate reference to a verdict.
export const JURY_CHESS_ENTRY_IDS = new Set(["faith-hedgepeth-trial","murdaugh-retrial","salazar-clinkunbroomer-trial","bhatt-jury-selection","moore-sherman-trial","bohm-trial","mary-collins-trial","martin-risner-sentencing"]);
// killins-verdict-sentencing: living survivor.
export const JURY_CHESS_EXCLUDED_IDS = new Set(["goncalves-wsu-trial","aramburu-paris-trial","brianna-moore-trial","clancy-trial","virzi-trial","canyon-county-idaho-child-case-trial","crum-jury-recommendation","elmore-galveston-county-teen-manslaughter-trial","wagner-trial","gardner-jury-selection","gardner-trial","bridegan-fernandez-trial","farwell-jury-trial","farwell-trial-oct19","ryan-cavett-trial","killins-verdict-sentencing","eaton-burlington-trial","banks-federal-trial","conway-mo3-trial"]);
// Jury Chess only on US criminal jury events. Never civil, foreign, child-victim, juvenile, or cases with a living survivor. Owner may override per case.
export function juryChessEligible(entry) {
  if (JURY_CHESS_EXCLUDED_IDS.has(entry.id)) return false;
  return JURY_CHESS_ENTRY_IDS.has(entry.id);
}
export const JURY_CHESS_LINK = {
  url: 'https://cassiancreed.com/books/',
  text: 'Get Jury Chess',
  bookKey: 'jury-chess',
  placement: 'court_calendar_jury_chess',
  type: 'book',
  price: LIVE_PRODUCTS['jury-chess'].price,
  badge: 'BOOK ' + LIVE_PRODUCTS['jury-chess'].price,
  paid: false,
};
export const CALENDAR_LINK_TYPES = ['free', 'paid', 'book'];
// GUIDE-02: free page-1 previews. Each preview sits right after its paid guide
// link and is always a local /previews/ PDF, never a Beehiiv product URL.
// The Los Angeles guide has no preview: its Name Card did not pass and page 1 names the child.
// Its old preview address is in REMOVED_PREVIEWS and may not be linked again.
export const GUIDE_PREVIEWS = {
  'both-sides-michelle-parker-guide-v3': '/previews/michelle-parker-both-sides-v3-preview.pdf',
};
export const REMOVED_PREVIEWS = ['/previews/d4vd-guide-v2-preview.pdf'];
export const PREVIEW_LINK_TEXT = 'Read a free sample';
// Court-date case pages (/court-dates/<slug>/) are not calendar rows, so they
// cannot use calendarLinksFor. Pass a live product key and the same campaign
// the calendar uses. utm_medium stays court_dates so this surface is distinct
// from court_calendar and post_cta. Returns null when the product is not live.
export function courtDateGuideLink(bookKey, options = {}) {
  const product = LIVE_PRODUCTS[bookKey];
  if (!product) return null;
  const placement = options.content || 'court_dates_page';
  const params = new URLSearchParams({
    utm_source: 'cassiancreed.com',
    utm_medium: 'court_dates',
    utm_campaign: options.campaign || ('explainer_' + bookKey + '_v1'),
    utm_content: placement,
  });
  const link = classifyCalendarLink({
    url: product.url + '?' + params,
    text: 'Get the ' + product.price + ' guide: ' + product.title,
    bookKey,
    placement,
  });
  return { ...link, href: link.url, label: link.text + ' →' };
}
export function previewLinkFor(paidLink) {
  const url = GUIDE_PREVIEWS[paidLink?.bookKey];
  if (!url) return null;
  return classifyCalendarLink({ url, text: PREVIEW_LINK_TEXT, type: 'free', preview: true, previewFor: paidLink.bookKey, placement: paidLink.placement ? paidLink.placement + '_preview' : undefined });
}
export function classifyCalendarLink(link) {
  const path = pathKey(link.url);
  const product = Object.values(LIVE_PRODUCTS).find((item) => pathKey(item.url) === path);
  // A caller may never label a product checkout or Books destination FREE.
  let destination;
  try { destination = new URL(link.url, 'https://cassiancreed.com'); } catch { destination = { hostname:'', pathname:'' }; }
  const productDestination = destination.hostname.endsWith('.beehiiv.com') && destination.pathname.startsWith('/products/');
  const bookDestination = ((destination.hostname === 'cassiancreed.com' || destination.hostname === 'www.cassiancreed.com') && /^\/books(?:\/|$)/.test(destination.pathname))
    || /\/products\/(jury-chess(?:-authority-edition-v[0-9-]+)?|two-stories-one-verdict)\/?$/.test(destination.pathname) || link.bookKey === 'jury-chess';
  const type = bookDestination ? 'book' : productDestination ? 'paid' : link.type || 'free';
  const juryChessDestination = link.bookKey === 'jury-chess' || /^\/books(?:\/jury-chess)?\/?$/.test(destination.pathname) || /\/products\/jury-chess(?:-authority-edition-v[0-9-]+)?\/?$/.test(destination.pathname);
  const price = product?.price || link.price || (juryChessDestination ? LIVE_PRODUCTS['jury-chess'].price : undefined);
  if ((type === 'paid' || type === 'book') && !/^\$\d+\.\d{2}$/.test(price || '')) throw new Error('Missing verified calendar product price: ' + link.url);
  return { ...link, type, price, paid: type === 'paid', badge: type === 'free' ? 'FREE' : type === 'book' ? 'BOOK ' + price : price + ' GUIDE' };
}
export function calendarLinkTypesFor(entries) {
  return CALENDAR_LINK_TYPES.filter((type) => entries.some((entry) => (entry.explainerLinks || calendarLinksFor(entry)).some((link) => link.type === type)));
}
const byEntry = new Map(CALENDAR_EXPLAINER_CASES.flatMap((item) => item.entryIds.map((id) => [id, item])));
const pathKey = (url) => url.replace(/^https:\/\/cassiancreed\.com/, '').split('?')[0].replace(/\/$/, '');
const eligibleFree = (url) => !url.startsWith('/post/') || PUBLISHED_POSTS.has(url.split('?')[0]);

export function calendarLinksFor(entry) {
  const matched = byEntry.get(entry.id);
  const free = [];
  const paid = [];
  const seen = new Set();
  const addFree = (url, text) => {
    if (!url || !eligibleFree(url) || seen.has(pathKey(url))) return;
    seen.add(pathKey(url));
    free.push({ url, text, paid: false });
  };
  addFree(entry.link, entry.linkText || 'Read the case');
  addFree(entry.link2, entry.linkText2 || 'Read the case');
  for (const link of matched?.free || []) addFree(link.url, link.text);
  for (const link of HISTORICAL_ROUNDUPS) {
    if (link.keys.includes(matched?.key) || link.ids.includes(entry.id)) addFree(link.url, link.text);
  }
  const date = entry.dateISO || '';
  if (WEEKLY_ROUNDUP_IDS.has(entry.id) && date >= '2026-10-19' && date <= '2026-10-23') {
    addFree(WEEKLY_ROUNDUP.url, WEEKLY_ROUNDUP.text);
  }
  const addPaid = (guide) => {
    if (!guide || seen.has(pathKey(guide.url))) return;
    const product = Object.values(LIVE_PRODUCTS).find((item) => pathKey(item.url) === pathKey(guide.url));
    if (!product) return;
    seen.add(pathKey(guide.url));
    paid.push({ ...guide, paid: true });
  };
  for (const guide of [EXISTING_CASE_GUIDES[entry.id]].flat().filter(Boolean)) addPaid(guide);
  for (const key of matched?.paid || []) {
    const product = LIVE_PRODUCTS[key];
    if (!product) continue;
    addPaid({
      url: product.url + '?utm_source=cassiancreed.com&utm_medium=court_calendar&utm_campaign=' + (PRODUCT_CAMPAIGNS[key] || ('explainer_' + matched.key + '_v1')) + '&utm_content=' + entry.id.replace(/-/g, '_') + '_entry',
      text: product.title + ' — ' + product.price,
      bookKey: key,
      placement: 'court_calendar_' + entry.id.replace(/-/g, '_') + '_entry',
    });
  }
  const links = [...free, ...paid].map(classifyCalendarLink);
  if (juryChessEligible(entry) && !links.some((link) => link.type === 'book')) links.push({ ...JURY_CHESS_LINK });
  // The existing Jury Chess promo retains its approved wording; its BOOK link
  // now goes to the same Books page as the other trial entries.
  const sorted = links.filter((link) => link.type !== 'book' || juryChessEligible(entry))
    .map((link) => link.bookKey === 'jury-chess' ? { ...link, ...JURY_CHESS_LINK, text: link.text } : link)
    .sort((a, b) => CALENDAR_LINK_TYPES.indexOf(a.type) - CALENDAR_LINK_TYPES.indexOf(b.type));
  // A free preview follows directly after its paid guide link.
  return sorted.flatMap((link) => {
    const preview = link.type === 'paid' ? previewLinkFor(link) : null;
    return preview ? [link, preview] : [link];
  });
}
