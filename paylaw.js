/*
 * GeM-Ready payment-law engine.
 * Pure functions with no network calls. Each rule names its source, and tests/paylaw.test.js checks
 * the maths against the worked example the government itself published.
 * This is an estimate tool, not legal advice. The seller checks with their CA before filing anything.
 */
(function (root) {
  'use strict';

  const SOURCES = {
    gemOM: {
      t: 'Ministry of Finance (Dept of Expenditure) OM No. F.6/18/2019-PPD, 3 Jul 2020',
      u: 'https://www.staffnews.in/2020/07/charging-of-interest-on-delayed-payments-in-government-e-marketplace-gem.html'
    },
    gemIncident: {
      t: 'GeM Incident Management policy v14.1: "Delay in payment post CRAC generation" (over 10 days) is a buyer incident, and sellers can raise incidents (para 1.5.1)',
      u: 'https://assets-bg.gem.gov.in/resources/pdf/incident_management_policy_v14.1.pdf'
    },
    msmed: {
      t: 'MSMED Act 2006: s.2(b) appointed day, s.2(n) supplier, s.15 payment within 45 days, s.16 interest',
      u: 'https://prsindia.org/files/bills_acts/acts_parliament/2006/the-micro-small-and-medium-enterprises-development-act-2006.pdf'
    },
    traders: {
      t: 'MSME Ministry OM, 2 Jul 2021: Udyam benefits for retail and wholesale traders limited to priority-sector lending (RBI circular, 7 Jul 2021)',
      u: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12126&Mode=0'
    },
    silpi: {
      t: 'Silpi Industries (SC 2021) and Mahakali Foods (SC 2023): register before the contract. NBCC (SC 2025) referred this to a larger bench',
      u: 'https://www.livelaw.in/articles/register-msmes-arbitration-act-287903'
    },
    samadhaan: {
      t: 'MSME Samadhaan: free online filing of delayed-payment cases with the state MSE Facilitation Council',
      u: 'https://samadhaan.msme.gov.in/'
    },
    msme1: {
      t: 'MCA order, 22 Jan 2019 (Companies Act s.405): companies report dues to micro and small enterprises pending over 45 days in half-yearly Form MSME-1',
      u: 'https://taxguru.in/company-law/form-msme-1-furnishing-return-roc.html/'
    },
    s43bh: {
      t: 'Income-tax Act s.43B(h), from FY 2023-24: a buyer may deduct a payment to a micro or small enterprise only in the year it is paid, if paid after the MSMED limit',
      u: 'https://taxguru.in/income-tax/finance-ministry-clarifies-section-43bh-45-day-msme-payment-rule.html'
    },
    treds: {
      t: 'MSME Ministry notification, Nov 2024: all CPSEs and companies with turnover over Rs 250 crore must be on TReDS invoice-discounting platforms (by 31 Mar 2025)',
      u: 'https://taxmann.com/post/blog/companies-with-turnover-above-rs-250-crore-must-get-onboarded-on-trade-receivables-discounting-platforms'
    },
    odr: {
      t: 'Rajya Sabha reply, reported by KNN on 31 Mar 2026: 26 of 14,814 cases on the MSME ODR portal resolved by 10 Mar 2026; CPSEs owed MSEs Rs 2,406 crore in Feb 2026',
      u: 'https://knnindia.co.in/news/newsdetails/msme/over-rs-2400-crore-msme-dues-pending-from-cpses'
    },
    bankRate: {
      t: 'RBI policy, 5 Aug 2026: repo 5.25%, so Bank Rate = repo + 0.25 = 5.50%. Check rbi.org.in before filing',
      u: 'https://www.business-standard.com/finance/news/rbi-mpc-repo-rate-unchanged-neutral-stance-inflation-growth-126080500325_1.html'
    }
  };

  const whole = n => Math.max(0, Math.floor(Number(n) || 0));

  /*
   * GeM rule (MoF OM, 3 Jul 2020): the buyer pays within 10 calendar days of CRAC.
   * The OM's own example: CRAC on day 1, payment on day 20 means 10 days of interest at 10/30 x 1% = 0.33%.
   * So the CRAC day counts as day 1 of the 10. Here daysSinceCrac is the difference in dates
   * (paid on day 20 with CRAC on day 1 gives 19), so the buyer is late after 9 elapsed days.
   * The 1% a month is penal interest that GeM keeps in its own account: it is NOT paid to the seller.
   */
  function gemClock(daysSinceCrac) {
    const d = whole(daysSinceCrac);
    const late = Math.max(0, d - 9);
    return { dueAfterDays: 9, late, daysLeft: Math.max(0, 9 - d), penalPct: late / 30, paidToSeller: false };
  }

  /*
   * MSMED Act s.15: the agreed period cannot exceed 45 days from acceptance.
   * With no written agreement, s.2(b) sets the appointed day after 15 days.
   */
  function msmedDueDays(agreedDays) {
    if (agreedDays === null || agreedDays === undefined || agreedDays === '') return 15;
    return Math.min(45, whole(agreedDays));
  }

  /*
   * MSMED Act s.16: compound interest with monthly rests at three times the RBI Bank Rate.
   * Convention used here (to confirm with a CA): a month is 30 days, and a part month is pro-rated.
   */
  function msmedInterest(amount, lateDays, bankRatePct) {
    const P = Math.max(0, Number(amount) || 0);
    const late = whole(lateDays);
    const m = 3 * (Number(bankRatePct) || 0) / 100 / 12;
    const full = Math.floor(late / 30), rem = late % 30;
    return P * (Math.pow(1 + m, full) * (1 + m * rem / 30) - 1);
  }

  function msmedClock(amount, daysSinceAcceptance, agreedDays, bankRatePct) {
    const due = msmedDueDays(agreedDays);
    const d = whole(daysSinceAcceptance);
    const late = Math.max(0, d - due);
    return {
      dueDays: due,
      late,
      daysLeft: Math.max(0, due - d),
      monthlyRate: 3 * (Number(bankRatePct) || 0) / 100 / 12,
      interest: msmedInterest(amount, late, bankRatePct)
    };
  }

  /*
   * Can this seller claim MSMED interest at all? Three checks, each tied to a source.
   * status: 'ok' (passes), 'no' (blocks the claim), 'risk' (claim possible but contested; see a lawyer).
   */
  function entitlement(input) {
    const size = input && input.size;
    const activity = input && input.activity;
    const before = !!(input && input.udyamBeforeOrder);
    const checks = [
      {
        id: 'E1', label: 'Micro or small enterprise',
        status: size === 'medium' ? 'no' : 'ok',
        why: size === 'medium'
          ? 'Only micro and small enterprises count as a "supplier" under s.2(n). A medium enterprise cannot claim MSMED interest.'
          : 'Micro and small enterprises count as a "supplier" under s.2(n).',
        src: SOURCES.msmed
      },
      {
        id: 'E2', label: 'Manufacturer or service provider, not a trader',
        status: activity === 'trader' ? 'risk' : 'ok',
        why: activity === 'trader'
          ? 'Retail and wholesale traders on Udyam get priority-sector lending benefits only. Check with a lawyer before claiming interest.'
          : 'Manufacturing and services enterprises get the full MSMED benefits.',
        src: SOURCES.traders
      },
      {
        id: 'E3', label: 'Udyam registration dated before the order',
        status: before ? 'ok' : 'risk',
        why: before
          ? 'Registered before the contract, which is what Silpi Industries requires.'
          : 'Registered after the contract: the Supreme Court has said this can bar the claim, and a larger bench is reviewing that. See a lawyer.',
        src: SOURCES.silpi
      }
    ];
    const verdict = checks.some(c => c.status === 'no') ? 'no' : checks.some(c => c.status === 'risk') ? 'risk' : 'ok';
    return { verdict, checks };
  }

  /*
   * Which levers does the seller have against THIS buyer? It depends on who the buyer is.
   * buyer: 'dept' (central or state government department), 'cpse' (central PSU), 'company' (state PSU or other company)
   * big: buyer's turnover is over Rs 250 crore (decides TReDS for a non-CPSE company)
   * covered: the seller is micro or small (E1 passes); MSE-only levers need it
   * status: 'now' (use it today), 'ready' (available whenever you want), 'wait' (not yet), 'na' (not for this buyer)
   */
  function buyerLevers(input) {
    const buyer = input && input.buyer;
    const company = buyer === 'cpse' || buyer === 'company';
    const covered = !!(input && input.covered);
    const d = whole(input && input.daysSinceAcceptance);
    const gemLate = gemClock(d).late > 0;
    const msmedLate = !!(input && input.msmedLate);
    const L = [];
    L.push({ id: 'L1', label: 'GeM incident: "Delay in payment post CRAC generation"',
      status: gemLate ? 'now' : 'wait',
      why: 'Raised inside GeM once payment is more than 10 days late. It goes on the buyer\'s GeM record.', src: SOURCES.gemIncident });
    L.push({ id: 'L2', label: 'MSME Samadhaan claim (with MSMED interest)',
      status: !covered ? 'na' : msmedLate ? 'now' : 'wait',
      why: covered ? 'Free to file, and interest keeps running until payment. But it is slow: by 10 Mar 2026 the new ODR portal had resolved 26 of 14,814 cases. Use the faster levers too.' : 'Only micro and small enterprises can file.', src: SOURCES.odr });
    L.push({ id: 'L3', label: 'Buyer must report the dues to MCA (Form MSME-1)',
      status: !company || !covered ? 'na' : d > 45 ? 'now' : 'wait',
      why: company ? 'A company buyer reports dues to micro and small enterprises pending over 45 days every half year. A polite mention in your reminder is legitimate.' : 'Applies to companies, not government departments.', src: SOURCES.msme1 });
    L.push({ id: 'L4', label: 'Buyer\'s tax deduction is deferred (Income-tax s.43B(h))',
      status: !company || !covered ? 'na' : msmedLate ? 'now' : 'wait',
      why: company ? 'If a company pays you after the MSMED limit, it can deduct the expense only in the year it pays. Our reading; confirm with a CA.' : 'Affects buyers that claim business deductions, such as companies. Our reading: not a government department.', src: SOURCES.s43bh });
    const tredsBuyer = buyer === 'cpse' || (buyer === 'company' && !!(input && input.big));
    L.push({ id: 'L5', label: 'Get paid now: discount the invoice on TReDS',
      status: tredsBuyer ? 'ready' : 'na',
      why: tredsBuyer ? 'This buyer should be on a TReDS platform, so you can sell the accepted invoice for cash now, at a discount.' : 'TReDS registration is mandatory only for CPSEs and companies with turnover over Rs 250 crore.', src: SOURCES.treds });
    return L;
  }

  /*
   * The escalation ladder: every lever that applies to this buyer, fastest and cheapest first.
   * The formal claim (L2) comes last because it is slow: 26 of 14,814 ODR cases resolved by 10 Mar 2026.
   * input.done lists step ids the seller has ticked; next is the first usable step not yet done.
   */
  const LADDER_ORDER = ['R0', 'L1', 'L3', 'L4', 'L5', 'L2'];
  const SPEED = { R0: 'Today, free', L1: 'Inside GeM, free', L3: 'Mentioned in your reminder', L4: 'Mentioned in your reminder', L5: 'Cash in days, at a discount', L2: 'Free, but slow' };
  function ladder(input) {
    const gemLate = gemClock(input && input.daysSinceAcceptance).late > 0;
    const reminder = {
      id: 'R0', label: 'Send the polite reminder (draft below)', status: gemLate ? 'now' : 'wait',
      why: 'The fastest, cheapest step. It cites the GeM 10-day rule and starts your written record.', src: SOURCES.gemOM
    };
    const all = [reminder].concat(buyerLevers(input));
    const notForBuyer = all.filter(s => s.status === 'na').map(s => s.id);
    const done = new Set((input && input.done) || []);
    const steps = all.filter(s => s.status !== 'na')
      .sort((a, b) => LADDER_ORDER.indexOf(a.id) - LADDER_ORDER.indexOf(b.id))
      .map((s, i) => Object.assign({}, s, { step: i + 1, speed: SPEED[s.id], done: done.has(s.id) }));
    const next = steps.find(s => s.status === 'now' && !s.done);
    return { steps, next: next ? next.id : null, notForBuyer };
  }

  /*
   * Calendar file (RFC 5545) so the deadlines land in the seller's phone calendar, with a 9 am alert.
   * UIDs are fixed per contract, so importing again updates the events instead of duplicating them.
   */
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  const plusDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const octets = ch => { const c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; };
  function fold(line) { // lines over 75 octets continue on the next line after a space
    const out = []; let cur = '', n = 0;
    for (const ch of line) {
      const b = octets(ch);
      if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; }
      cur += ch; n += b;
    }
    out.push(cur);
    return out.join('\r\n ');
  }

  function paymentEvents(input) {
    const acc = input.acceptedOn, ref = input.contract || 'contract';
    const due = msmedDueDays(input.agreedDays);
    const g = plusDays(acc, 9);
    return [
      { uid: `gemready-${ref}-gem-due`, date: g, title: `GeM: payment due today for ${ref} (10-day rule)`,
        note: 'The buyer must pay within 10 days of CRAC (Ministry of Finance OM F.6/18/2019-PPD, 3 Jul 2020). Nothing to do yet.' },
      { uid: `gemready-${ref}-gem-late`, date: plusDays(g, 1), title: `If unpaid: remind the buyer or raise a GeM incident (${ref})`,
        note: 'Send the polite reminder from GeM-Ready, or raise a "Delay in payment post CRAC generation" incident on GeM. You send it; GeM-Ready never contacts the buyer.' },
      { uid: `gemready-${ref}-msmed`, date: plusDays(acc, due + 1), title: `If unpaid: MSMED interest has started (${ref})`,
        note: `Compound interest at 3 x RBI Bank Rate runs from today (MSMED Act s.16; limit ${due} days). Check your claim in GeM-Ready, then file on samadhaan.msme.gov.in yourself.` }
    ];
  }

  function ics(events, stamp) {
    const t = stamp || new Date(0);
    const dtstamp = t.getUTCFullYear() + pad(t.getUTCMonth() + 1) + pad(t.getUTCDate()) + 'T' + pad(t.getUTCHours()) + pad(t.getUTCMinutes()) + pad(t.getUTCSeconds()) + 'Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GeM-Ready//Payment guard//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const e of events) {
      lines.push('BEGIN:VEVENT', 'UID:' + e.uid + '@gem-ready', 'DTSTAMP:' + dtstamp,
        'DTSTART;VALUE=DATE:' + ymd(e.date), 'DTEND;VALUE=DATE:' + ymd(plusDays(e.date, 1)),
        'SUMMARY:' + icsEsc(e.title), 'DESCRIPTION:' + icsEsc(e.note),
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT9H', 'DESCRIPTION:' + icsEsc(e.title), 'END:VALARM', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  const PayLaw = { SOURCES, gemClock, msmedDueDays, msmedInterest, msmedClock, entitlement, buyerLevers, ladder, paymentEvents, ics };
  if (typeof module === 'object' && module.exports) module.exports = PayLaw;
  else root.PayLaw = PayLaw;
})(typeof self !== 'undefined' ? self : this);
