/*
 * GeM-Ready pre-bid rules engine (R1 to R11).
 * The AI model only finds a clause, its page and its exact words. These pure functions decide the verdict.
 * tests/bidrules.test.js replays the facts of real court cases against these rules, so a change that would
 * let a known disqualification slip through fails the build.
 * Verdicts: PASS, FAIL (blocker), CHECK (a human must look), NA (does not apply).
 */
(function (root) {
  'use strict';

  const CONFIDENCE_GATE = 0.85;

  const CASES = {
    travel: { t: 'M/s Travel Service v. UoI, Gauhati HC, 24 Mar 2026: 11 of 13 bidders provisionally disqualified for missing undertakings', u: 'https://indiankanoon.org/doc/108541088/' },
    bothra: { t: 'Bothra Shipping Services v. UoI, Delhi HC, 13 Jan 2026: CA certificate under the wrong head; a corrected one sent after disqualification was refused', u: 'https://delhihighcourt.nic.in/app/showFileJudgment/59413012026CW83972025_174103.pdf' },
    glomet: { t: 'Glomet Corp LLP v. UoI, Delhi HC, 9 May 2025: a trader\'s MSE EMD exemption was refused (manufacturers only)', u: 'https://delhihighcourt.nic.in/app/showFileJudgment/59409052025CW61982025_115243.pdf' },
    trijal: { t: 'Trijal Construction v. UoI, Patna HC (LiveLaw, 14 May 2026): experience certificates not backed by work orders in time', u: 'https://www.livelaw.in/high-court/patna-high-court/patna-high-court-enforceable-right-survives-expiry-bid-validity-period-tender-process-534198' },
    master: { t: 'Master Enterprise v. FCI, Gujarat HC, 2025 (secondary source): disqualified for illegible certificates; its lowest bid lost', u: 'https://supremetoday.ai/repeated-submission-of-illegible-documents-justifies-bid-disqualification-employer-s-discretion-upheld-gujarat-high-court-INDGUJ00000145298' }
  };

  const RULES = [
    { id: 'R1', name: 'Identity', logic: 'normalise(name) equal across PAN, GST, Udyam', src: 'Bid p.2' },
    { id: 'R2', name: 'EMD waiver', logic: 'seller is a manufacturer AND Udyam valid; a reseller claiming it is a blocker', src: 'Bid p.3', k: 'glomet' },
    { id: 'R3', name: 'Bid security', logic: 'EMD waived ⇒ signed Bid Security Declaration present', src: 'Bid p.3' },
    { id: 'R4', name: 'Cert validity', logic: 'certificate expiry ≥ closing date + bid validity', src: 'Bid p.5' },
    { id: 'R5', name: 'Turnover', logic: 'average of last 3 FY ≥ threshold OR MSE relaxation on', src: 'Bid p.7' },
    { id: 'R6', name: 'Experience', logic: '(years ≥ required OR relaxation on) AND backed by work orders', src: 'Bid p.7', k: 'trijal' },
    { id: 'R7', name: 'UDIN', logic: 'CA certificate carries a UDIN', src: 'Bid p.8' },
    { id: 'R8', name: 'Low confidence', logic: 'extraction confidence < 85% ⇒ a human reads the page', src: 'Engine', k: 'master' },
    { id: 'R9', name: 'OEM letter', logic: 'reseller ⇒ OEM authorisation present', src: 'Bid p.6' },
    { id: 'R10', name: 'Undertakings', logic: 'every undertaking the bid requires ⇒ signed copy present', src: 'Bid p.4', k: 'travel' },
    { id: 'R11', name: 'Cert matches clause', logic: 'certificate format and head = clause wording, else a human check', src: 'Bid p.8', k: 'bothra' }
  ];

  // "Peenya C.N.C. Works", "PEENYA CNC WORKS" and "Peenya CNC Works" are the same seller.
  const normName = s => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const avg = a => (a && a.length ? a.reduce((x, y) => x + (Number(y) || 0), 0) / a.length : 0);

  /*
   * seller: { names:{pan,gst,udyam}, type:'manufacturer'|'reseller', udyamValid, bsdSigned,
   *           certExpiresInDays, turnover:[lakh x3], expYears, expBackedByOrders, udin,
   *           oemLetter, undertakingsSigned:[...], caFormat }
   * bid:    { closesInDays, validityDays, minTurnover, turnRelax, reqExpYears, expRelax,
   *           undertakingsRequired:[...], caFormatRequired, confidence:{R8:0.72,...} }
   */
  function evaluate(seller, bid) {
    const s = seller || {}, b = bid || {};
    const R = {};
    const names = s.names || {};
    const keys = [names.pan, names.gst, names.udyam].map(normName);
    const nameOk = keys.every(k => k && k === keys[0]);
    R.R1 = { st: nameOk ? 'PASS' : 'FAIL', mismatch: !nameOk };

    const reseller = s.type === 'reseller';
    R.R2 = { st: reseller ? 'FAIL' : (s.udyamValid ? 'PASS' : 'FAIL') };
    const emdWaived = R.R2.st === 'PASS';
    R.R3 = { st: !emdWaived ? 'NA' : (s.bsdSigned ? 'PASS' : 'CHECK') };

    const needDays = (Number(b.closesInDays) || 0) + (Number(b.validityDays) || 0);
    const certDays = Number(s.certExpiresInDays);
    R.R4 = { st: certDays >= needDays ? 'PASS' : 'FAIL', shortBy: Math.max(0, needDays - certDays) };

    const a = avg(s.turnover);
    R.R5 = { st: a >= (Number(b.minTurnover) || 0) || b.turnRelax ? 'PASS' : 'FAIL', average: a };

    const yearsOk = (Number(s.expYears) || 0) >= (Number(b.reqExpYears) || 0) || !!b.expRelax;
    R.R6 = { st: yearsOk && s.expBackedByOrders !== false ? 'PASS' : 'FAIL', unbacked: s.expBackedByOrders === false };

    R.R7 = { st: s.udin ? 'PASS' : 'FAIL' };

    const conf = (b.confidence && b.confidence.R8 != null) ? Number(b.confidence.R8) : 1;
    R.R8 = { st: conf < CONFIDENCE_GATE ? 'CHECK' : 'PASS', confidence: conf };

    R.R9 = { st: !reseller ? 'NA' : (s.oemLetter ? 'PASS' : 'CHECK') };

    const signed = new Set((s.undertakingsSigned || []).map(norm));
    const missing = (b.undertakingsRequired || []).filter(u => !signed.has(norm(u)));
    R.R10 = { st: missing.length ? 'FAIL' : 'PASS', missing };

    const fmtOk = !b.caFormatRequired || norm(s.caFormat) === norm(b.caFormatRequired);
    R.R11 = { st: fmtOk ? 'PASS' : 'CHECK' };

    return R;
  }

  /*
   * Any extracted clause below the gate becomes CHECK, whatever the rule said: the seller reads the page.
   * And a quote is trusted only if it appears word for word in the page text (whitespace and case ignored).
   */
  function gate(verdict, confidence) {
    return Number(confidence) < CONFIDENCE_GATE && verdict !== 'NA' ? 'CHECK' : verdict;
  }
  function quoteOnPage(quote, pageText) {
    const q = norm(String(quote || '').replace(/<[^>]+>/g, ''));
    return q.length > 0 && norm(pageText).includes(q);
  }

  const BidRules = { CONFIDENCE_GATE, CASES, RULES, normName, evaluate, gate, quoteOnPage };
  if (typeof module === 'object' && module.exports) module.exports = BidRules;
  else root.BidRules = BidRules;
})(typeof self !== 'undefined' ? self : this);
