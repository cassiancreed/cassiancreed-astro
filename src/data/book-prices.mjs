// Direct Jury Chess offer: shared by the book pages and calendar badges.
// This is the USD price shown on cassiancreed.com for the Beehiiv checkout.
//
// Holiday deal (Dec 15 to Dec 29, 2026, Pacific time): the site shows the
// deal price only on builds made inside that window, so the price drops on
// the first deploy on or after Dec 15 and goes back to the regular price on
// the first deploy after Dec 29. The Beehiiv product price must match: lower
// it to $4.99 for the window and raise it back to $5.99 afterward.
export const JURY_CHESS_REGULAR_PRICE = '5.99';
export const JURY_CHESS_DEAL_PRICE = '4.99';
export const JURY_CHESS_DEAL_START = '2026-12-15T00:00:00-08:00';
export const JURY_CHESS_DEAL_END = '2026-12-30T00:00:00-08:00'; // end is exclusive

export function juryChessDealActive(now = new Date()) {
  const t = now.getTime();
  return t >= Date.parse(JURY_CHESS_DEAL_START) && t < Date.parse(JURY_CHESS_DEAL_END);
}

export const JURY_CHESS_DEAL_ACTIVE = juryChessDealActive();
export const JURY_CHESS_PRICE = JURY_CHESS_DEAL_ACTIVE ? JURY_CHESS_DEAL_PRICE : JURY_CHESS_REGULAR_PRICE;
export const JURY_CHESS_PRICE_TEXT = '$' + JURY_CHESS_PRICE;
// Short note shown next to the price on the book pages while the deal runs.
export const JURY_CHESS_DEAL_NOTE = JURY_CHESS_DEAL_ACTIVE ? 'Holiday price through Dec. 29' : '';
