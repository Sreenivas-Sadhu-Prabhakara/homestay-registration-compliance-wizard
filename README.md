# Homestay Registration Compliance Wizard

A free, single-page wizard that helps a new homestay, bed-and-breakfast or small-hotel owner
in India see **which registrations and licences apply to them** — Udyam, the GST-threshold
decision, their state's homestay scheme, trade and fire licences, FSSAI if they serve food,
and Form III foreigner reporting — each shown **with the rule it comes from**. Part of the
**Open MSME** family of free tools for micro and small businesses in India and the Philippines.

## What it does

Answer a few questions about your property — state, type, rooms, turnover, whether you serve
food, whether you host foreign guests, whether you list on an OTA — and the wizard builds:

- a **personalised checklist**, one card per registration, each marked *required / optional /
  likely / may apply / answer needed* with the authority and the rule behind it;
- a **state-aware GST threshold decision** (₹20 lakh, or ₹10 lakh in the four special-category
  states), shown as mandatory or optional with the section it rests on;
- a **fee worksheet** where you enter the fees your own state and local body charge (the tool
  ships no fee figure), with a running total and a count of fees that apply but you haven't entered;
- a **self-declaration draft** you can edit, print or copy.

Everything runs in your browser. **No data leaves your device**, and there are no network calls.

## Who it's for

New and informal homestay, B&B and small-hotel operators in India who don't yet know the
registration stack and want a plain, state-aware starting checklist.

## The named rules it implements

| Rule / figure | Value used | Source | Checked |
|---|---|---|---|
| GST registration threshold, service supplier | turnover must **exceed** ₹20 lakh | [CGST Act 2017, s.22](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter6/section22_v1.00.html) | 2026-12-22 |
| GST threshold, special-category states (Manipur, Mizoram, Nagaland, Tripura) | ₹10 lakh | [CGST Act 2017, s.22](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter6/section22_v1.00.html) | 2026-12-22 |
| MSME (Udyam) classification, revised | micro ≤ ₹2.5 cr inv & ≤ ₹10 cr turnover; small ≤ ₹25 cr & ≤ ₹100 cr; medium ≤ ₹125 cr & ≤ ₹500 cr | [Ministry of MSME, effective 1 Apr 2025](https://udyamregistration.gov.in/) | 2026-12-22 |
| Foreigner stay reporting — **Form III** (replaced Form C from 1 Sep 2025); arrival & departure each within 24 h; keep record ≥ 1 year; OCI included | 24 h / 24 h / 1 year | [Immigration and Foreigners Rules 2025, rr.17-18](https://www.thc.nic.in/Central%20Governmental%20Rules/Immigration%20and%20Foreigners%20Rules,%202025..pdf) | 2026-12-22 |
| Foreigner-report penalty (as described, not confirmed against the Act) | up to ₹3 lakh / up to 3 yrs / both | [LKS note](https://www.lkslaw.com/insights/articles/india-s-immigration-act-one-year-on-what-employers-need-to-know) | 2026-12-22 |
| NIDHI+ homestay classification withdrawn for AP, KA, PY, TN, KL, TG (B&B for the first four); hotel project-approval scheme ended 16 Mar 2026 | — | [Ministry of Tourism NIDHI+](https://nidhi.tourism.gov.in/) | 2026-12-22 |

Every statutory figure above lives in one file, [`assets/rules.js`](assets/rules.js), each with its
source and the date it was checked. The revised MSME **medium-enterprise investment** ceiling
(₹125 cr) is from secondary reports and is marked unverified in the tool.

**State homestay fees, trade-licence fees, fire-NOC fees and fire-NOC room thresholds are set
locally and differ everywhere, so the tool ships none of them.** It marks each "check current
rules" and asks you to enter the figure from your own authority.

## Install and run

A static page — no build step, no dependencies, no network. Serve the folder and open it:

```sh
python3 -m http.server 8310
```

Then visit <http://localhost:8310/>, or open `index.html` directly.

Run the tests (the core logic is exported for Node):

```sh
node --test
```

## Scope and accuracy — what it does NOT do

- It is a **planning aid, not legal advice and not a compliance certificate.** It never claims
  you are registered, compliant, certified or eligible. Every card is a to-do item with its rule.
- It does **not file, submit or send** anything. It prepares a checklist and a draft; you apply
  on the official portals yourself.
- It treats a homestay as a **service supplier** for GST, so it uses the ₹20 lakh / ₹10 lakh
  service threshold on turnover alone. Listing on an OTA or supplying across state lines can
  change your GST position — the tool flags this but does not decide it.
- The **self-declaration is this tool's own wording**, not a prescribed government form. Check it
  against the current form of each authority before you sign or file.
- State schemes, fees, thresholds and deadlines **change**. Confirm every figure against the
  authority named on its card before you rely on it. `law_check` for this tool was verified on
  22 December 2026; later changes are yours to check.
- Your answers are saved **only in this browser** (its `localStorage`), so they survive a reload
  while you look up fees on official pages. Nothing is ever sent anywhere. Anyone who can use this
  browser profile on this computer can read what you entered — including your property name and
  address — so clear it with **Clear all** on a shared machine. Your light/dark theme choice is the
  only other thing stored.

MIT licensed.
