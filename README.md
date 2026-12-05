# GeM-Ready

[![tests](https://github.com/aryannvrao/gem-ready/actions/workflows/test.yml/badge.svg)](https://github.com/aryannvrao/gem-ready/actions/workflows/test.yml)

**Other tools help you bid. GeM-Ready makes sure you get paid, in your language.**

**Try it:** [aryannvrao.github.io/gem-ready](https://aryannvrao.github.io/gem-ready/). The **Proof** tab puts the competitor comparison, the tests and what we have not proven yet on one page.

GeM-Ready is a prototype for small sellers on India's Government e-Marketplace (GeM). It does two jobs:

1. **Bid check (before you bid).** It reads a bid document and your company documents. Then it flags what would get you disqualified, citing the page, quoting the clause word for word, and naming the real court case each rule comes from.
2. **Order-to-payment guard (after you win).** It runs two payment clocks: GeM's 10-day rule from the day your goods are accepted (CRAC), and the MSMED Act limit from the day you delivered. It checks whether you can claim late-payment interest at all, estimates that interest, and drafts a polite reminder and a summary for the MSME ODR portal. You send or file these yourself. It can also put the deadlines in your phone calendar (an .ics file with 9 am alerts) and hand the reminder to WhatsApp or email through your phone's share sheet.

Explanations are in English, Kannada and Hindi. The Kannada and Hindi lines are draft translations for the team to verify.

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8765
```

All sellers, bids and orders in the prototype are fictional.

## What GeM-Ready never does

- Log in to or scrape the GeM portal.
- Set or suggest a price.
- Submit a bid.
- Sign with your Digital Signature Certificate (DSC).
- Contact a buyer or file a claim for you.

Final review, DSC signing and portal upload stay 100% with the seller.

## Why the payment guard is different

As of 5 Dec 2026, we read the public features and pricing pages of five Indian tender tools: BidCompass, ClearBid, Grovia, TenderKosh and TenderTiger. Several offer eligibility checks. **None says it tracks a seller's order after award, runs a payment clock, or calculates MSMED Act interest.** That claim is provisional: it rests on public pages, not on using the products.

We also checked official and private tools. Each one covers a single piece:
- GeM shows payment status for each invoice.
- The MSME ODR portal guides a seller through a claim.
- Free MSMED interest calculators exist.
- Apps like Vyapar and Khatabook send payment reminders, but none of them knows GeM.

What we did not find anywhere is a tool that turns a seller's delivery and CRAC dates into both deadlines, checks whether that seller can claim, ranks the next step by buyer type and puts the dates on their phone.

## Why it matters: the evidence

**The market.** 12.25 lakh micro and small enterprises are registered on GeM ([Ministry release via India Shipping News, 8 Aug 2026](https://indiashippingnews.com/business/gem-completes-a-decade-of-transforming-public-procurement-with-cumulative-gmv-exceeding-%E2%82%B920-lakh-crore/)). GeM orders from MSMEs reached ₹2.37 lakh crore in FY 2025-26 ([KNN, 12 Aug 2026](https://knnindia.co.in/news/newsdetails/msme/gem-msme-procurement-reaches-rs-237-lakh-crore-in-fy-2025-26)).

**Late payment.** No public figure says how often GeM buyers pay late. We searched Parliament replies, PIB, GeM and CAG reports (Dec 2026) and found none. GeM's CEO said in June 2023 that there were issues getting timely payments from buyers, "particularly state governments" ([The Hans India, 28 Jun 2023](https://www.thehansindia.com/business/penal-interest-on-ministries-for-payment-delay-805900)). The national figures below come from news reports of Parliament replies:

- Micro and small enterprises filed 2,56,892 delayed-payment cases worth ₹55,244 crore by Dec 2025, and ₹22,097 crore was still outstanding. Source: Rajya Sabha reply, [KNN, 17 Mar 2026](https://knnindia.co.in/news/newsdetails/msme/delayed-payments-remain-a-big-challenge-for-msmes-mos-karandlaje).
- Central PSUs still owed micro and small enterprises ₹2,406 crore in Feb 2026. Source: Rajya Sabha reply, [KNN, 31 Mar 2026](https://knnindia.co.in/news/newsdetails/msme/over-rs-2400-crore-msme-dues-pending-from-cpses).
- Nearly 40% of delayed payments are owed by government agencies and PSUs. Source: Delayed Payments Report 3.0 by GAME, FISME and C2FO, via [Swarajya, 9 Jan 2026](https://swarajyamag.com/amp/story/economy/beyond-gem-portal-why-msmes-are-still-waiting-for-their-money-from-government-buyers).
- **The formal route is slow.** Since 15 Oct 2025, new cases go through the MSME ODR portal, which had resolved 26 of 14,814 cases by 10 Mar 2026 (same KNN report, 31 Mar 2026). So GeM-Ready puts the faster levers first: the reminder, the GeM incident and the company-only levers, plus TReDS for cash now.

## The law behind the payment guard

Every rule is in [`paylaw.js`](paylaw.js) and cites its source.

| Rule | What it means for the seller | Source |
| --- | --- | --- |
| GeM 10-day rule | The buyer pays within 10 calendar days of CRAC and online bill submission. After that, 1% a month penal interest applies, but GeM keeps it in its own account and **does not pay it to the seller**. | Ministry of Finance OM No. F.6/18/2019-PPD, 3 Jul 2020 ([copy](https://www.staffnews.in/2020/07/charging-of-interest-on-delayed-payments-in-government-e-marketplace-gem.html)); [GeM GTC v1.29](https://assets-bg.gem.gov.in/resources/upload/shared_doc/gtc/new-GTC-on-1774431996.pdf), cl.12(A)(i), 25 Mar 2026 |
| GeM incident | A seller can raise a "Delay in payment post CRAC generation" incident against the buyer. Policy v14.10 allows it from CRAC until payment shows "Completed", once GeM makes that function live. GeM-Ready suggests it after the 10-day deadline, when the payment is actually late. | [GeM Incident Management policy v14.10](https://assets-bg.gem.gov.in/resources/upload/shared_doc/im-policy_1785130926.pdf), applies from 9 Jun 2026, clause 3.2(v) and item 23 |
| MSMED limit | Payment is due within the agreed period, capped at 45 days from acceptance, or within 15 days if nothing was agreed. Acceptance is the **delivery** day unless the buyer objects in writing within 15 days, so this clock usually starts before CRAC. | [MSMED Act 2006](https://prsindia.org/files/bills_acts/acts_parliament/2006/the-micro-small-and-medium-enterprises-development-act-2006.pdf), s.2(a), s.2(b), s.15 |
| MSMED interest | Compound interest with monthly rests at 3 × the RBI Bank Rate. This is the money that is actually owed to the seller. The Bank Rate is 6.25% since 4 Dec 2026, so the rate is 18.75% a year. | MSMED Act s.16; [RBI, 4 Dec 2026](https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=64116) |
| E1: size | Only micro and small enterprises can claim. Medium enterprises cannot. | MSMED Act s.2(n) |
| E2: traders | Retail and wholesale traders on Udyam get priority-sector lending benefits only, so they are flagged as at risk. | [MSME Ministry OM, 2 Jul 2021, via RBI](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12126&Mode=0) |
| E3: timing | Udyam registration after the contract can bar the claim (Silpi Industries, SC 2021; Mahakali Foods, SC 2023). A larger bench is reviewing this (NBCC, SC 2025). | [LiveLaw explainer](https://www.livelaw.in/articles/register-msmes-arbitration-act-287903) |

### Levers by buyer type

A company or PSU buyer has legal duties that a government department does not. GeM-Ready shows only the levers that apply to *this* buyer, and says when each one is usable.

| Lever | Department | CPSE | State PSU / other company | Source |
| --- | --- | --- | --- | --- |
| L1 GeM "Delay in payment post CRAC generation" incident | Yes | Yes | Yes | GeM Incident Management v14.1 |
| L2 MSME ODR portal claim with interest (replaced Samadhaan for new cases from 15 Oct 2025) | Yes | Yes | Yes | [odr.msme.gov.in](https://odr.msme.gov.in/) |
| L3 Buyer reports dues over 45 days in Form MSME-1 | No | Yes | Yes | [MCA order, 22 Jan 2019](https://taxguru.in/company-law/form-msme-1-furnishing-return-roc.html/) |
| L4 Buyer's tax deduction deferred until paid, s.43B(h) (now s.37(2)(g) of the Income-tax Act 2025) | No | Yes | Yes | [Income-tax s.43B(h)](https://taxguru.in/income-tax/finance-ministry-clarifies-section-43bh-45-day-msme-payment-rule.html) |
| L5 Sell the accepted invoice for cash on TReDS | No | Yes: since 30 Jun 2026 every CPSE must settle MSME invoices on TReDS, so raise it at invoice time | Only if turnover > ₹250 crore | [PIB, 10 Jul 2026](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2283195); [MSME Ministry notification, Nov 2024](https://taxmann.com/post/blog/companies-with-turnover-above-rs-250-crore-must-get-onboarded-on-trade-receivables-discounting-platforms) |

L2 to L4 need the seller to be micro or small.

**The escalation ladder.** GeM-Ready puts these levers in order, fastest and cheapest first:

1. polite reminder;
2. GeM incident;
3. Form MSME-1 mention;
4. s.43B(h) mention;
5. TReDS;
6. MSME ODR portal claim.

The seller ticks each step off and GeM-Ready highlights the next one. TReDS is optional, so it never becomes the step it highlights next. The formal claim comes last because the ODR portal had resolved 26 of 14,814 cases by 10 Mar 2026. For a company buyer, the reminder letter politely mentions L3 and L4 once payment is past 45 days. The L4 reading that it does not reach government departments is ours; confirm it with a CA. The L3, L4 and L5 links are secondary summaries of the official orders.

**Open question for a CA or lawyer:** if GeM's 10-day term counts as the "agreed date" under s.15, MSMED interest runs from 10 days after CRAC, not 45 days after delivery. We found no court ruling or council award on this (Dec 2026). The prototype shows both figures and uses the lower one by default.

## Proof: tests

```
node --test
```

42 tests, run on every push by GitHub Actions.

- **Payment law** ([`tests/paylaw.test.js`](tests/paylaw.test.js), 30 tests): the payment maths is checked against the Ministry of Finance's own worked example. CRAC on the 1st and payment on the 20th must give 10 days of interest at 10/30 × 1% = 0.33%. The tests also cover the 45-day cap counted from delivery, the 15-day default, the RBI Bank Rate history, monthly compounding, the three claim checks, the buyer levers, the escalation ladder order, and the calendar file (dates, CRLF lines, 75-octet folding, escaping).
- **Bid rules** ([`tests/bidrules.test.js`](tests/bidrules.test.js), 12 tests): court-case regression tests. Each replays the facts of a real disqualification, so a change that would let a known failure slip through breaks the build.

| Rule | Real case it is tested against | What must happen |
| --- | --- | --- |
| R2 EMD waiver | Glomet Corp v. UoI, Delhi HC, 2025 | A trader claiming the MSE EMD exemption is a blocker |
| R6 Experience | Trijal Construction v. UoI, Patna HC, 2026 | Years not backed by work orders fail, even if enough |
| R8 Low confidence | Master Enterprise v. FCI, Gujarat HC, 2025 | An unreadable page goes to a human, never an automatic pass |
| R10 Undertakings | Travel Service v. UoI, Gauhati HC, 2026 | One missing undertaking is a blocker, and it is named |
| R11 Certificate format | Bothra Shipping v. UoI, Delhi HC, 2026 | A CA certificate in the wrong format is never passed silently |

The bid rules live in [`bidrules.js`](bidrules.js). The AI model only finds a clause, its page and its exact words; these functions decide the verdict. A quote is trusted only if it appears word for word on the page.

## Status

- This is a sprint prototype, not a product.
- **No GeM seller has used it yet.**
- The interest figure is an estimate. Confirm with your CA before you file.
- The RBI Bank Rate is 6.25% from 4 Dec 2026 (5.75% from 7 Oct, 5.50% from 5 Aug), from RBI's policy statements. The engine keeps this history because courts have not settled which date's rate applies. Check rbi.org.in for today's rate.

Team 5 Arsenal, Atria University BYOX Sprint.
