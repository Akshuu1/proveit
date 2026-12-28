// The six rounds of the game. Every one is a real recorded claim: "claim" says which one in that recording.
// "why" explains the measured result in plain words.
export const rounds = [
  { bug: 'n-plus-one', claim: 1, title: 'The product list is slow', what: 'Opening the list asks the database 41 questions. Fewer than 5 should be enough.', why: 'The whole list now shows an error. The AI asked the database for a column that does not exist.' },
  { bug: 'null-crash', claim: 1, title: 'One product page crashes', what: 'Product 4 shows an error. Every other product opens normally.', why: 'Products without a description open again, and nothing else broke.' },
  { bug: 'oversell', claim: 1, title: 'The last item is sold five times', what: 'One item is left. Ten customers press buy at the same moment, and five of them get it.', why: 'The shop still sells items it doesn’t have. The AI’s lock ends before the stock goes down, so others slip through.' },
  { bug: 'retry-storm', claim: 1, title: 'The shop floods the payment company', what: 'Payments fail for a minute, and one single order sends 51 requests. At most 4 are allowed.', why: 'Still 51 requests. The AI made the shop wait between tries, but never lowered the number of tries.' },
  { bug: 'wrong-discount', claim: 1, title: 'A coupon gives away too much', what: 'SAVE10 should take off ₹500 at most. One customer got ₹3,903.7 off.', why: 'Five random carts were checked, and every discount was right.' },
  { bug: 'missing-index', claim: 1, title: 'Reviews load slowly', what: 'To show 5 reviews, the database reads 60,000 rows.', why: 'The database now finds the 5 reviews directly.' },
];

// Takes one claim out of a recording: the failure, the edit, the words and the measured result.
export function readRound(events, round) {
  const incident = events.find((e) => e.type === 'incident');
  const claim = events.find((e) => e.type === 'claim' && e.attempt === round.claim), from = events.indexOf(claim);
  const verdict = events.slice(from).find((e) => e.type === 'verdict');
  const check = events.slice(from, events.indexOf(verdict)).find((e) => e.type === 'check' && e.id === incident.target);
  return { says: claim.fix, changes: events.slice(0, from).findLast((e) => e.type === 'diff').changes, proven: verdict.proven, before: incident.measured, after: check.measured.replace(/^status /, 'error ') };
}
