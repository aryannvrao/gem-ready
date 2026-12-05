// Run with: node --test
// Court-case regression tests: each replays the facts of a real disqualification against the rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../bidrules.js');

// The prototype's fictional seller and sample bid S-0142.
const SELLER = {
  names: { pan: 'PEENYA CNC WORKS', gst: 'Peenya CNC Works', udyam: 'Peenya C.N.C. Works' },
  type: 'manufacturer', udyamValid: true, bsdSigned: false, certExpiresInDays: 40,
  turnover: [18.0, 19.5, 16.0], expYears: 3.5, expBackedByOrders: true, udin: true, oemLetter: false,
  undertakingsSigned: ['not debarred or blacklisted', 'local content (Make in India)'], caFormat: 'own'
};
const BID = {
  closesInDays: 9, validityDays: 120, minTurnover: 20, turnRelax: false, reqExpYears: 3, expRelax: true,
  undertakingsRequired: ['no near relative employed with the buyer', 'not debarred or blacklisted', 'local content (Make in India)'],
  caFormatRequired: 'Annexure-III', confidence: { R8: 0.72 }
};
const with_ = (base, patch) => ({ ...base, ...patch });
const st = R => Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.st]));

test('Sample bid: 3 blockers, 3 to check, 4 passed (what the prototype shows)', () => {
  const s = st(B.evaluate(SELLER, BID));
  assert.deepEqual(s, { R1: 'PASS', R2: 'PASS', R3: 'CHECK', R4: 'FAIL', R5: 'FAIL', R6: 'PASS', R7: 'PASS', R8: 'CHECK', R9: 'NA', R10: 'FAIL', R11: 'CHECK' });
});

test('Glomet Corp v. UoI (Delhi HC, 2025): a trader claiming the MSE EMD exemption is a blocker', () => {
  const R = B.evaluate(with_(SELLER, { type: 'reseller' }), BID);
  assert.equal(R.R2.st, 'FAIL');
  assert.equal(R.R3.st, 'NA');      // EMD is paid, so no Bid Security Declaration
  assert.equal(R.R9.st, 'CHECK');   // and the reseller needs an OEM letter
});

test('Travel Service v. UoI (Gauhati HC, 2026): one missing undertaking is a blocker, and it is named', () => {
  const R = B.evaluate(SELLER, BID);
  assert.equal(R.R10.st, 'FAIL');
  assert.deepEqual(R.R10.missing, ['no near relative employed with the buyer']);
  const all = with_(SELLER, { undertakingsSigned: BID.undertakingsRequired.map(u => u.toUpperCase()) });
  assert.equal(B.evaluate(all, BID).R10.st, 'PASS');
});

test('Bothra Shipping v. UoI (Delhi HC, 2026): a CA certificate in the wrong format is never passed silently', () => {
  assert.equal(B.evaluate(SELLER, BID).R11.st, 'CHECK');
  assert.equal(B.evaluate(with_(SELLER, { caFormat: 'annexure-iii' }), BID).R11.st, 'PASS');
});

test('Trijal Construction v. UoI (Patna HC, 2026): experience not backed by work orders fails, even with enough years', () => {
  const R = B.evaluate(with_(SELLER, { expYears: 5, expBackedByOrders: false }), BID);
  assert.equal(R.R6.st, 'FAIL');
  assert.equal(R.R6.unbacked, true);
});

test('Master Enterprise v. FCI (Gujarat HC, 2025): an unreadable page goes to a human, never to an automatic pass', () => {
  assert.equal(B.evaluate(SELLER, with_(BID, { confidence: { R8: 0.6 } })).R8.st, 'CHECK');
  assert.equal(B.gate('PASS', 0.84), 'CHECK');
  assert.equal(B.gate('PASS', 0.85), 'PASS');
  assert.equal(B.gate('NA', 0.2), 'NA');
});

test('R1: names match after removing dots, spaces and case; a different legal name does not', () => {
  assert.equal(B.normName('Peenya C.N.C. Works'), B.normName('PEENYA CNC WORKS'));
  const R = B.evaluate(with_(SELLER, { names: { ...SELLER.names, gst: 'Peenya CNC Works Pvt Ltd' } }), BID);
  assert.equal(R.R1.st, 'FAIL');
});

test('R4: a certificate valid to the last day of bid validity passes; one day short fails', () => {
  assert.equal(B.evaluate(with_(SELLER, { certExpiresInDays: 129 }), BID).R4.st, 'PASS');
  const R = B.evaluate(with_(SELLER, { certExpiresInDays: 128 }), BID);
  assert.equal(R.R4.st, 'FAIL');
  assert.equal(R.R4.shortBy, 1);
});

test('R5: short on turnover fails unless the buyer allows MSE relaxation', () => {
  const R = B.evaluate(SELLER, BID);
  assert.ok(Math.abs(R.R5.average - 17.833) < 0.001);
  assert.equal(B.evaluate(SELLER, with_(BID, { turnRelax: true })).R5.st, 'PASS');
});

test('R2: a manufacturer without a valid Udyam cannot take the EMD waiver', () => {
  assert.equal(B.evaluate(with_(SELLER, { udyamValid: false }), BID).R2.st, 'FAIL');
});

test('Quote check: a quote is trusted only if it is word for word on the page', () => {
  const page = 'EMD exemption is available to  MSEs who are manufacturers of the offered item.';
  assert.equal(B.quoteOnPage('EMD exemption is available to <mark>MSEs who are manufacturers</mark>', page), true);
  assert.equal(B.quoteOnPage('EMD exemption is available to all MSEs', page), false);
  assert.equal(B.quoteOnPage('', page), false);
});

test('Every rule with a court case points to a case with a title and an https link', () => {
  for (const r of B.RULES.filter(r => r.k)) {
    const c = B.CASES[r.k];
    assert.ok(c && c.t.length > 20, r.id);
    assert.match(c.u, /^https:\/\//);
  }
  assert.equal(B.RULES.length, 11);
});
