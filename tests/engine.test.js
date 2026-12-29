"use strict";
// Tests for the Homestay Registration Compliance Wizard engine.
// Each group targets one way the tool could mislead its user (see README "scope").
const { test } = require("node:test");
const assert = require("node:assert/strict");
const E = require("../assets/engine.js");

const LAKH = 100000 * 100; // one lakh rupees, in paise

function item(answers, id) {
  return E.buildChecklist(answers).find((i) => i.id === id);
}

// --- Mislead 6: a typed amount silently misread (trap 25) -------------------
test("parseMoney: Indian grouping 20,00,000 = 20 lakh", () => {
  const r = E.parseMoney("20,00,000");
  assert.equal(r.ok, true);
  assert.equal(r.paise, 20 * LAKH);
});

test("parseMoney: international grouping 2,000,000 = 20 lakh", () => {
  assert.equal(E.parseMoney("2,000,000").paise, 20 * LAKH);
});

test("parseMoney: plain digits and a decimal", () => {
  assert.equal(E.parseMoney("2000000").paise, 20 * LAKH);
  assert.equal(E.parseMoney("1500.50").paise, 150050);
});

test("parseMoney: a decimal comma is refused, naming what was typed", () => {
  const r = E.parseMoney("80,50");
  assert.equal(r.ok, false);
  assert.match(r.error, /80,50/);
});

test("parseMoney: a misplaced group 1,00,00 is refused", () => {
  assert.equal(E.parseMoney("1,00,00").ok, false);
  assert.equal(E.parseMoney("1,5").ok, false);
});

test("parseMoney: blank is 'not entered', not zero", () => {
  assert.equal(E.parseMoney("").paise, null);
  assert.equal(E.parseMoney("  ").paise, null);
});

test("parseMoney: letters refused", () => {
  assert.equal(E.parseMoney("20 lakh").ok, false);
});

test("formatForInput round-trips through parseMoney", () => {
  for (const p of [0, 100, 150050, 20 * LAKH, 123456789]) {
    const written = E.formatForInput(p);
    assert.equal(E.parseMoney(written).paise, p, "round-trip " + p + " via '" + written + "'");
  }
});

// --- Mislead 1: wrong GST threshold for a special-category state ------------
test("GST: normal state, above Rs 20 lakh -> mandatory", () => {
  const d = E.gstDecision(25 * LAKH, "Rajasthan");
  assert.equal(d.status, "mandatory");
  assert.equal(d.thresholdLakh, 20);
  assert.equal(d.isSpecial, false);
});

test("GST: special-category state (Nagaland) uses Rs 10 lakh", () => {
  const d = E.gstDecision(12 * LAKH, "Nagaland");
  assert.equal(d.status, "mandatory");
  assert.equal(d.thresholdLakh, 10);
  assert.equal(d.isSpecial, true);
  // The same turnover in a normal state would NOT be mandatory.
  assert.equal(E.gstDecision(12 * LAKH, "Rajasthan").status, "below-threshold");
});

test("GST: liability needs turnover to EXCEED the threshold (s.22)", () => {
  assert.equal(E.gstDecision(20 * LAKH, "Rajasthan").status, "below-threshold"); // exactly 20 lakh
  assert.equal(E.gstDecision(20 * LAKH + 100, "Rajasthan").status, "mandatory"); // 20 lakh + Re 1
});

// --- Mislead 3: an unanswered question read as "all clear" ------------------
test("GST with no turnover is 'answer-needed', never 'below-threshold'", () => {
  const d = E.gstDecision(null, "Rajasthan");
  assert.equal(d.status, "answer-needed");
});

test("checklist: unanswered food/foreign guests are 'answer-needed', not 'not-required'", () => {
  const i = item({ state: "Goa" }, "fssai");
  assert.equal(i.status, "answer-needed");
  assert.equal(item({ state: "Goa" }, "form3").status, "answer-needed");
});

test("every checklist item states the rule it came from (no bare yes/no)", () => {
  const list = E.buildChecklist({ state: "Goa", turnoverPaise: 5 * LAKH, servesFood: true, foreignGuests: true });
  for (const i of list) assert.ok(i.rule && i.rule.length > 10, i.id + " has no rule");
});

// --- Mislead 2: old Form C instead of Form III ------------------------------
test("Form III item names Form III, OCI, and both 24-hour timers", () => {
  const i = item({ state: "Goa", foreignGuests: true }, "form3");
  assert.equal(i.status, "required");
  assert.match(i.rule, /Form III/);
  assert.match(i.rule, /OCI/);
  assert.match(i.rule, /24 hours of arrival/);
  assert.match(i.rule, /departure/);
  assert.doesNotMatch(i.rule, /Form C/);
});

// --- Mislead 5: NIDHI+ pointed at a state that no longer uses it ------------
test("NIDHI: a withdrawn state (Tamil Nadu) is sent to the state scheme", () => {
  const i = item({ state: "Tamil Nadu", type: "homestay" }, "homestay");
  assert.match(i.note, /no longer takes/);
});

test("NIDHI: a normal state (Rajasthan) may use the central portal", () => {
  const i = item({ state: "Rajasthan", type: "homestay" }, "homestay");
  assert.match(i.note, /NIDHI\+/);
});

// --- Mislead 4: invented fees shown as fact ---------------------------------
test("state/trade/fire fee items are flagged unverified", () => {
  for (const id of ["homestay", "trade", "fire"]) {
    assert.equal(item({ state: "Goa" }, id).unverified, true, id + " should be unverified");
  }
});

test("feeTotal counts entered fees and flags applicable-but-unentered ones", () => {
  const r = E.feeTotal([
    { applies: true, paise: 500000 },  // Rs 5000
    { applies: true, paise: null },    // applies but not entered -> unverified
    { applies: false, paise: 999 },    // does not apply -> ignored
    { applies: true, paise: 0 }        // entered as zero -> counted, not unverified
  ]);
  assert.equal(r.totalPaise, 500000);
  assert.equal(r.unverifiedCount, 1);
  assert.equal(r.countedCount, 2);
});

// --- MSME (Udyam) classification --------------------------------------------
test("msmeCategory: boundaries of micro / small", () => {
  const cr = (n) => E.fromRupees(n * 1e7);
  assert.equal(E.msmeCategory(cr(2), cr(8)).category, "micro");
  assert.equal(E.msmeCategory(cr(2.5), cr(10)).category, "micro");     // at the ceiling
  assert.equal(E.msmeCategory(cr(2.5), cr(10) + 100).category, "small"); // turnover tips it up
  assert.equal(E.msmeCategory(cr(30), cr(50)).category, "medium");
  assert.equal(E.msmeCategory(cr(200), cr(600)).category, "above");
  assert.equal(E.msmeCategory(null, null).category, "unknown");
});

// --- declaration is marked as a draft, not a prescribed form ----------------
test("declaration draft is labelled a working draft", () => {
  const txt = E.buildDeclaration({ ownerName: "A. Rao", bizName: "Hill View", state: "Goa" });
  assert.match(txt, /working draft/i);
  assert.match(txt, /A\. Rao/);
});
