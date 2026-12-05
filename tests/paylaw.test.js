// Run with: node --test
// Each test names the rule and the source it is checked against.
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../paylaw.js');

const near = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('GeM rule: the Ministry of Finance worked example (OM F.6/18/2019-PPD, 3 Jul 2020)', () => {
  // "if CRAC is generated on the 1st day of a month and payment is made ... on the 20th day ...
  //  interest for 10 days will be charged ... 10/30 multiplied by 1% i.e. 0.33%"
  const g = P.gemClock(20 - 1);
  assert.equal(g.late, 10);
  near(g.penalPct, 0.333, 0.001);
});

test('GeM rule: on time up to the 10th calendar day, late from the 11th', () => {
  assert.equal(P.gemClock(9).late, 0);   // paid on the 10th
  assert.equal(P.gemClock(10).late, 1);  // paid on the 11th
  assert.equal(P.gemClock(0).daysLeft, 9);
});

test('GeM rule: the 1% penalty is not paid to the seller (OM para 3)', () => {
  assert.equal(P.gemClock(40).paidToSeller, false);
});

test('MSMED s.15 and s.2(b): agreed days capped at 45, with 15 days if nothing was agreed', () => {
  assert.equal(P.msmedDueDays(''), 15);
  assert.equal(P.msmedDueDays(undefined), 15);
  assert.equal(P.msmedDueDays(30), 30);
  assert.equal(P.msmedDueDays(90), 45);
});

test('MSMED s.16: no interest before the limit', () => {
  assert.equal(P.msmedInterest(100000, 0, 6), 0);
  assert.equal(P.msmedClock(100000, 45, 45, 6).interest, 0);
});

test('MSMED s.16: 3 x Bank Rate, monthly rests (6% Bank Rate means 1.5% a month)', () => {
  near(P.msmedInterest(100000, 30, 6), 1500);           // one full month
  near(P.msmedInterest(100000, 60, 6), 3022.5);         // compounding: 100000 x (1.015^2 - 1)
  near(P.msmedInterest(100000, 45, 6), 2261.25);        // 1.5 months: 1.015 x (1 + 0.0075) - 1
});

test('Prototype sample: Rs 12.4 lakh, 60 days after CRAC, 45 agreed, 5.50% Bank Rate', () => {
  const m = P.msmedClock(1240000, 60, 45, 5.5);
  assert.equal(m.late, 15);
  near(m.interest, 8525);                               // 1240000 x (0.01375 x 15/30)
  assert.equal(P.gemClock(60).late, 51);
});

test('Entitlement E1: a medium enterprise cannot claim (s.2(n))', () => {
  const e = P.entitlement({ size: 'medium', activity: 'manufacturer', udyamBeforeOrder: true });
  assert.equal(e.verdict, 'no');
  assert.equal(e.checks[0].status, 'no');
});

test('Entitlement E2: a trader is flagged (MSME Ministry OM, 2 Jul 2021)', () => {
  const e = P.entitlement({ size: 'micro', activity: 'trader', udyamBeforeOrder: true });
  assert.equal(e.verdict, 'risk');
  assert.equal(e.checks[1].status, 'risk');
});

test('Entitlement E3: Udyam after the order is flagged (Silpi Industries, SC 2021)', () => {
  const e = P.entitlement({ size: 'small', activity: 'services', udyamBeforeOrder: false });
  assert.equal(e.verdict, 'risk');
  assert.equal(e.checks[2].status, 'risk');
});

test('Entitlement: micro manufacturer registered before the order passes all three', () => {
  const e = P.entitlement({ size: 'micro', activity: 'manufacturer', udyamBeforeOrder: true });
  assert.equal(e.verdict, 'ok');
});

test('Every source has a title and an https link', () => {
  for (const s of Object.values(P.SOURCES)) {
    assert.ok(s.t.length > 10);
    assert.match(s.u, /^https:\/\//);
  }
});

const lev = (o) => Object.fromEntries(P.buyerLevers(o).map(l => [l.id, l.status]));

test('Buyer levers: a government department gets the GeM incident and Samadhaan, not company-only levers', () => {
  const s = lev({ buyer: 'dept', covered: true, daysSinceAcceptance: 60, msmedLate: true });
  assert.deepEqual(s, { L1: 'now', L2: 'now', L3: 'na', L4: 'na', L5: 'na' });
});

test('Buyer levers: a CPSE adds Form MSME-1, s.43B(h) and TReDS', () => {
  const s = lev({ buyer: 'cpse', covered: true, daysSinceAcceptance: 60, msmedLate: true });
  assert.deepEqual(s, { L1: 'now', L2: 'now', L3: 'now', L4: 'now', L5: 'ready' });
});

test('Buyer levers: TReDS for a non-CPSE company only above Rs 250 crore turnover', () => {
  assert.equal(lev({ buyer: 'company', big: false, covered: true }).L5, 'na');
  assert.equal(lev({ buyer: 'company', big: true, covered: true }).L5, 'ready');
});

test('Buyer levers: nothing fires before the GeM and MSMED deadlines', () => {
  const s = lev({ buyer: 'cpse', covered: true, daysSinceAcceptance: 5, msmedLate: false });
  assert.equal(s.L1, 'wait'); assert.equal(s.L2, 'wait'); assert.equal(s.L3, 'wait'); assert.equal(s.L4, 'wait');
});

test('Buyer levers: a medium enterprise loses the micro-and-small-only levers', () => {
  const s = lev({ buyer: 'cpse', covered: false, daysSinceAcceptance: 60, msmedLate: true });
  assert.equal(s.L2, 'na'); assert.equal(s.L3, 'na'); assert.equal(s.L4, 'na');
  assert.equal(s.L1, 'now'); assert.equal(s.L5, 'ready');
});

test('Calendar: three deadlines on the dates the timeline shows (CRAC 6 Oct 2026, 45 days)', () => {
  const ev = P.paymentEvents({ acceptedOn: new Date(2026, 9, 6), agreedDays: 45, contract: 'GEMC-S-0097' });
  const d = e => [e.date.getFullYear(), e.date.getMonth() + 1, e.date.getDate()].join('-');
  assert.deepEqual(ev.map(d), ['2026-10-15', '2026-10-16', '2026-11-21']);
});

test('Calendar: valid iCalendar text (CRLF, 3 events, all-day dates, 9 am alerts, stable UIDs)', () => {
  const ev = P.paymentEvents({ acceptedOn: new Date(2026, 9, 6), agreedDays: 45, contract: 'GEMC-S-0097' });
  const txt = P.ics(ev, new Date(Date.UTC(2026, 11, 5, 4, 0, 0)));
  assert.ok(txt.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(txt.endsWith('END:VCALENDAR\r\n'));
  assert.equal((txt.match(/BEGIN:VEVENT/g) || []).length, 3);
  assert.match(txt, /DTSTART;VALUE=DATE:20261015\r\n/);
  assert.match(txt, /DTSTAMP:20261205T040000Z\r\n/);
  assert.equal((txt.match(/TRIGGER:PT9H/g) || []).length, 3);
  assert.match(txt, /UID:gemready-GEMC-S-0097-msmed@gem-ready/);
  assert.ok(!/[^\r]\n/.test(txt), 'every line ends in CRLF');
});

test('Calendar: commas and semicolons escaped, and no line longer than 75 octets', () => {
  const txt = P.ics([{ uid: 'x', date: new Date(2026, 0, 1), title: 'a, b; c', note: 'Rs 12,40,000; '.repeat(20) + '₹ ಕನ್ನಡ' }], new Date(0));
  assert.ok(txt.includes('SUMMARY:a' + String.fromCharCode(92) + ', b' + String.fromCharCode(92) + '; c'));
  for (const line of txt.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75, line);
});

test('Calendar: no agreed date means the MSMED event moves to day 16', () => {
  const ev = P.paymentEvents({ acceptedOn: new Date(2026, 9, 6), agreedDays: '', contract: 'C1' });
  assert.equal(ev[2].date.getDate(), 22); // 6 Oct + 16 days
});

const ids = l => l.steps.map(s => s.id);

test('Ladder: a CPSE buyer gets every lever, fastest first, with the formal claim last', () => {
  const l = P.ladder({ buyer: 'cpse', covered: true, daysSinceAcceptance: 60, msmedLate: true });
  assert.deepEqual(ids(l), ['R0', 'L1', 'L3', 'L4', 'L5', 'L2']);
  assert.deepEqual(l.steps.map(s => s.step), [1, 2, 3, 4, 5, 6]);
  assert.equal(l.next, 'R0');
  assert.deepEqual(l.notForBuyer, []);
});

test('Ladder: ticking steps moves "next" along; TReDS is optional so it is skipped', () => {
  const base = { buyer: 'cpse', covered: true, daysSinceAcceptance: 60, msmedLate: true };
  assert.equal(P.ladder({ ...base, done: ['R0'] }).next, 'L1');
  assert.equal(P.ladder({ ...base, done: ['R0', 'L1', 'L3', 'L4'] }).next, 'L2');
  assert.equal(P.ladder({ ...base, done: ['R0', 'L1', 'L3', 'L4', 'L2'] }).next, null);
});

test('Ladder: a government department gets three steps, and the rest are listed as not for this buyer', () => {
  const l = P.ladder({ buyer: 'dept', covered: true, daysSinceAcceptance: 60, msmedLate: true });
  assert.deepEqual(ids(l), ['R0', 'L1', 'L2']);
  assert.deepEqual(l.notForBuyer, ['L3', 'L4', 'L5']);
});

test('Ladder: nothing to do before the GeM deadline', () => {
  const l = P.ladder({ buyer: 'cpse', covered: true, daysSinceAcceptance: 5, msmedLate: false });
  assert.equal(l.next, null);
  assert.equal(l.steps[0].status, 'wait');
});
