/* Open MSME — Homestay Registration Compliance Wizard
 * engine.js — pure logic. No DOM, no network. Node imports it for tests; the
 * browser attaches it to window.HRCW.
 *
 * Money is handled in integer paise (1 rupee = 100 paise) — never binary floats.
 * Every verdict carries the rule it came from; an unanswered question is reported
 * as "answer needed", never as "nothing to do". Nothing here claims a user is
 * compliant, registered or certified.
 */
(function (root, factory) {
  "use strict";
  var ENGINE = factory(typeof require === "function" ? require("./rules.js") : (root && root.HRCW_RULES));
  if (typeof module !== "undefined" && module.exports) module.exports = ENGINE;
  if (root) root.HRCW = ENGINE;
})(typeof window !== "undefined" ? window : null, function (RULES) {
  "use strict";

  // ---- money -------------------------------------------------------------

  // Parse a rupee amount typed by a human into integer paise.
  // Accepts plain digits, Indian grouping (1,00,000) or international grouping
  // (100,000), with an optional 1-2 digit decimal after a single dot.
  // Refuses malformed commas and a decimal comma, saying what was typed. A blank
  // string is valid and means "not entered" (paise === null).
  function parseMoney(raw) {
    if (raw === null || raw === undefined) return { ok: true, paise: null };
    var s = String(raw).trim();
    if (s === "") return { ok: true, paise: null };
    if (/[^0-9.,]/.test(s)) return bad(s, "use only digits, commas and a decimal point");
    if (s.indexOf(".") !== s.lastIndexOf(".")) return bad(s, "more than one decimal point");

    var dot = s.indexOf(".");
    var intPart = dot >= 0 ? s.slice(0, dot) : s;
    var decPart = dot >= 0 ? s.slice(dot + 1) : "";

    if (dot >= 0 && !/^[0-9]{1,2}$/.test(decPart)) return bad(s, "keep 1 or 2 digits after the decimal point");
    if (intPart === "") intPart = "0"; // ".50"
    if (intPart.indexOf(",") < 0) {
      if (!/^[0-9]+$/.test(intPart)) return bad(s, "whole-rupee part is not a number");
    } else if (!validGrouping(intPart)) {
      return bad(s, "the commas are not a valid thousands grouping (try 1,00,000 or 100,000)");
    }
    var digits = intPart.replace(/,/g, "");
    if (digits.length > 15) return bad(s, "amount is too large");
    var paise = parseInt(digits, 10) * 100 + (decPart === "" ? 0 : parseInt((decPart + "0").slice(0, 2), 10));
    return { ok: true, paise: paise };
  }

  function bad(s, why) { return { ok: false, paise: null, error: 'Could not read "' + s + '": ' + why + "." }; }

  // true if the comma grouping is a well-formed Indian (…,00,000) or
  // international (…,000,000) thousands separator. Rejects 1,5 / 1,00,00 / 80,50.
  function validGrouping(intPart) {
    var g = intPart.split(",");
    if (g.length < 2) return false;
    for (var i = 0; i < g.length; i++) if (!/^[0-9]+$/.test(g[i])) return false;
    var last = g[g.length - 1], first = g[0];
    if (last.length !== 3) return false;           // both systems: rightmost group is 3 digits
    if (first.length < 1 || first.length > 3) return false;
    // international: every middle group is 3 digits
    var intl = true;
    for (var a = 1; a < g.length - 1; a++) if (g[a].length !== 3) intl = false;
    if (intl && first.length <= 3) {
      // but reject the ambiguous 2-group case where first > 3 handled above; ok
    }
    // indian: first group 1-2 digits, every middle group is 2 digits
    var indian = first.length <= 2;
    for (var b = 1; b < g.length - 1; b++) if (g[b].length !== 2) indian = false;
    return intl || indian;
  }

  function fromRupees(rupees) { return Math.round(rupees * 100); } // for rules stated in rupees/crore

  var inr = (typeof Intl !== "undefined") ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }) : null;
  function formatMoney(paise) {
    if (paise === null || paise === undefined) return "—";
    var rupees = paise / 100;
    if (inr) return inr.format(rupees);
    return "Rs " + rupees.toFixed(2);
  }
  // A parseable form to write back INTO an input (no symbol): round-trips through parseMoney.
  function formatForInput(paise) {
    if (paise === null || paise === undefined) return "";
    var whole = Math.floor(paise / 100), frac = paise % 100;
    var ws = String(whole);
    // Indian grouping of the whole part.
    var grouped;
    if (ws.length <= 3) grouped = ws;
    else {
      var head = ws.slice(0, ws.length - 3), tail = ws.slice(ws.length - 3);
      grouped = head.replace(/\B(?=(\d\d)+(?!\d))/g, ",") + "," + tail;
    }
    return frac ? grouped + "." + String(frac).padStart(2, "0") : grouped;
  }

  // ---- GST decision ------------------------------------------------------

  function gstDecision(turnoverPaise, state) {
    var g = RULES.gst;
    var isSpecial = g.specialStates.indexOf(state) >= 0;
    var lakh = isSpecial ? g.specialLakh : g.normalLakh;
    var thresholdPaise = fromRupees(lakh * 100000);
    if (!state) {
      return { status: "answer-needed", message: "Pick your state to apply the right GST threshold.", thresholdLakh: lakh, isSpecial: isSpecial };
    }
    if (turnoverPaise === null || turnoverPaise === undefined) {
      return { status: "answer-needed", message: "Enter your annual turnover to check the GST threshold.", thresholdLakh: lakh, isSpecial: isSpecial };
    }
    // s.22: liable when turnover EXCEEDS the threshold (strictly greater).
    var mandatory = turnoverPaise > thresholdPaise;
    return {
      status: mandatory ? "mandatory" : "below-threshold",
      thresholdLakh: lakh,
      thresholdPaise: thresholdPaise,
      isSpecial: isSpecial,
      turnoverPaise: turnoverPaise
    };
  }

  // ---- MSME (Udyam) classification --------------------------------------

  function msmeCategory(investmentPaise, turnoverPaise) {
    if ((investmentPaise === null || investmentPaise === undefined) &&
        (turnoverPaise === null || turnoverPaise === undefined)) {
      return { category: "unknown" };
    }
    var inv = investmentPaise || 0, to = turnoverPaise || 0;
    var m = RULES.msme;
    function within(tier) {
      return inv <= fromRupees(tier.invCr * 1e7) && to <= fromRupees(tier.toCr * 1e7);
    }
    var cat;
    if (within(m.micro)) cat = "micro";
    else if (within(m.small)) cat = "small";
    else if (within(m.medium)) cat = "medium";
    else cat = "above";
    return { category: cat, partial: (investmentPaise == null || turnoverPaise == null) };
  }

  // ---- checklist ---------------------------------------------------------
  // answers: {state, type, rooms, servesFood:bool, foreignGuests:bool,
  //           turnoverPaise:int|null, viaOTA:bool}
  // Each item: {id, title, status, authority, rule, sources:[{label,url,date}],
  //             unverified:bool, note, link:{id,slug,title}}
  function buildChecklist(answers) {
    answers = answers || {};
    var items = [];
    var S = function (src) { return src ? [src] : []; };

    // 1. Udyam (MSME) — voluntary, free, for everyone.
    items.push({
      id: "udyam",
      title: "Udyam (MSME) registration",
      status: "voluntary",
      authority: "Ministry of MSME — udyamregistration.gov.in",
      rule: "Free, online, self-declared. Classifies you as micro / small / medium by investment and turnover (limits revised 1 April 2025).",
      sources: S(RULES.msme.source),
      unverified: false,
      note: "No fee. Keeps you eligible for MSME schemes; not a tourism or tax registration."
    });

    // 2. GST registration.
    var gst = gstDecision(answers.turnoverPaise, answers.state);
    var gstItem = {
      id: "gst",
      title: "GST registration",
      authority: "GST Network — gst.gov.in",
      sources: S(RULES.gst.source),
      unverified: false,
      link: RULES.siblings.gstInvoice
    };
    if (gst.status === "answer-needed") {
      gstItem.status = "answer-needed";
      gstItem.rule = gst.message;
    } else if (gst.status === "mandatory") {
      gstItem.status = "required";
      gstItem.rule = "Mandatory: your turnover is above the Rs " + gst.thresholdLakh + " lakh threshold for a service supplier" +
        (gst.isSpecial ? " (special-category state)" : "") + " (CGST Act s.22).";
    } else {
      gstItem.status = "voluntary";
      gstItem.rule = "Below the Rs " + gst.thresholdLakh + " lakh threshold" + (gst.isSpecial ? " (special-category state)" : "") +
        ": registration is optional, not mandatory, on turnover alone (CGST Act s.22).";
    }
    gstItem.note = RULES.gst.caveats[0] + (answers.viaOTA ? " You said you list on an OTA — check this before deciding." : "") +
      " See the Hotel Room GST helper for rates and invoices.";
    items.push(gstItem);

    // 3. State homestay / B&B registration.
    var homestay = {
      id: "homestay",
      title: (answers.type === "bnb" ? "State bed-and-breakfast registration" : "State homestay registration"),
      authority: answers.state ? (answers.state + " tourism department") : "Your state tourism department",
      sources: S(RULES.nidhi.source),
      unverified: true, // fee and exact scheme vary by state — user enters, "check current rules"
      link: null
    };
    if (!answers.state) {
      homestay.status = "answer-needed";
      homestay.rule = "Pick your state — the homestay / B&B scheme and its fee are set by each state.";
    } else {
      homestay.status = "required";
      var withdrawnList = (answers.type === "bnb") ? RULES.nidhi.bnbWithdrawn : RULES.nidhi.homestayWithdrawn;
      var central = withdrawnList.indexOf(answers.state) < 0;
      homestay.rule = "Register under the " + answers.state + " tourism department's homestay / B&B scheme. The fee, room limits and norms are set by the state — confirm the current rules and enter the fee below.";
      homestay.note = central
        ? "You may also seek voluntary classification on the central NIDHI+ portal."
        : "The central NIDHI+ portal no longer takes " + (answers.type === "bnb" ? "B&B" : "homestay") + " classification for " + answers.state + " — use the state scheme.";
    }
    items.push(homestay);

    // 4. Trade / shop licence (local body).
    items.push({
      id: "trade",
      title: "Trade / shop-and-establishment licence",
      status: "likely",
      authority: "Your municipal corporation / panchayat",
      rule: "Most local bodies require a trade or shop-and-establishment licence to run a guest business. The fee is set locally — confirm and enter it below.",
      sources: [],
      unverified: true
    });

    // 5. Fire NOC.
    items.push({
      id: "fire",
      title: "Fire safety NOC",
      status: "conditional",
      authority: "State fire & emergency services",
      rule: "Often required above a room count or building height set by your state fire service. " +
        (answers.rooms ? "You entered " + answers.rooms + " room(s) — " : "") + "confirm the local threshold; it is not a fixed national number.",
      sources: [],
      unverified: true
    });

    // 6. FSSAI — only if food is served to guests.
    if (answers.servesFood === true) {
      items.push({
        id: "fssai",
        title: "FSSAI food registration / licence",
        status: "required",
        authority: "FSSAI — foscos.fssai.gov.in",
        rule: "You said you serve food to guests, so a food business registration or licence applies. The tier depends on turnover — use the FSSAI Licence Tier kit.",
        sources: [],
        unverified: false,
        link: RULES.siblings.fssai
      });
    } else if (answers.servesFood === false) {
      items.push({
        id: "fssai",
        title: "FSSAI food registration / licence",
        status: "not-required",
        authority: "FSSAI",
        rule: "Not triggered: you said you do not serve food. If you start serving food, a food registration becomes necessary.",
        sources: [],
        unverified: false
      });
    } else {
      items.push({
        id: "fssai",
        title: "FSSAI food registration / licence",
        status: "answer-needed",
        authority: "FSSAI",
        rule: "Do you serve food to guests? Answer above — a food business registration applies if you do.",
        sources: [],
        unverified: false,
        link: RULES.siblings.fssai
      });
    }

    // 7. Form III — foreigner stay reporting (obligation, not a one-time registration).
    var f = RULES.formIII;
    if (answers.foreignGuests === true) {
      items.push({
        id: "form3",
        title: "Form III — foreigner stay reporting",
        status: "required",
        authority: "Bureau of Immigration (online)",
        rule: "You host foreign nationals. File Form III online within " + f.arrivalHours + " hours of arrival and report departure within " +
          f.departureHours + " hours. OCI cardholders are included. Keep the signed guest record electronically for at least " + f.keepYears + " year.",
        sources: [f.source, f.penaltySource],
        unverified: false,
        note: f.penaltyNote + " Form III replaced the old Form C from 1 September 2025.",
        link: RULES.siblings.cForm
      });
    } else if (answers.foreignGuests === false) {
      items.push({
        id: "form3",
        title: "Form III — foreigner stay reporting",
        status: "watch",
        authority: "Bureau of Immigration (online)",
        rule: "You said you don't expect foreign guests. If you EVER host a foreign national or OCI cardholder, Form III applies: file within " +
          f.arrivalHours + " hours of arrival and " + f.departureHours + " hours of departure. This is not automatically clear.",
        sources: [f.source],
        unverified: false,
        link: RULES.siblings.cForm
      });
    } else {
      items.push({
        id: "form3",
        title: "Form III — foreigner stay reporting",
        status: "answer-needed",
        authority: "Bureau of Immigration (online)",
        rule: "Will you host any foreign national or OCI cardholder? Answer above. If yes, Form III must be filed within " +
          f.arrivalHours + " hours of arrival and " + f.departureHours + " hours of departure.",
        sources: [f.source],
        unverified: false,
        link: RULES.siblings.cForm
      });
    }

    return items;
  }

  // ---- fee total ---------------------------------------------------------
  // fees: array of {applies:bool, paise:int|null}. Sums entered fees for items
  // that apply; counts items that apply but have no fee entered (unverified).
  function feeTotal(fees) {
    var total = 0, unverified = 0, counted = 0;
    (fees || []).forEach(function (f) {
      if (!f || !f.applies) return;
      if (f.paise === null || f.paise === undefined) unverified++;
      else { total += f.paise; counted++; }
    });
    return { totalPaise: total, unverifiedCount: unverified, countedCount: counted };
  }

  // ---- declaration draft -------------------------------------------------
  // The tool's OWN working draft — NOT a prescribed statutory form.
  function buildDeclaration(answers) {
    answers = answers || {};
    var name = answers.ownerName || "[proprietor name]";
    var biz = answers.bizName || "[property name]";
    var addr = answers.address || "[property address]";
    var st = answers.state || "[state]";
    var today = answers.today || "[date]";
    var lines = [
      "SELF-DECLARATION (working draft — not a prescribed form)",
      "",
      "I, " + name + ", proprietor of " + biz + ", situated at " + addr + ", " + st + ",",
      "declare that:",
      "",
      "1. The property is operated as a " + (answers.type === "bnb" ? "bed-and-breakfast" : (answers.type === "hotel" ? "small hotel / guest house" : "homestay")) +
        " with " + (answers.rooms || "[number]") + " let-able room(s).",
      "2. I will apply for and maintain the registrations and licences that the attached checklist shows as applicable to this property.",
      "3. I will report every foreign national and OCI cardholder guest in Form III within the time the rules require, and keep the guest record for at least one year.",
      "4. The information I provide in each application is true to the best of my knowledge.",
      "",
      "Signature: ______________________      Date: " + today,
      "",
      "NOTE: This is this tool's own working draft to help you prepare. Check the wording",
      "against the current form prescribed by the relevant authority before you sign or file it."
    ];
    return lines.join("\n");
  }

  return {
    parseMoney: parseMoney,
    formatMoney: formatMoney,
    formatForInput: formatForInput,
    validGrouping: validGrouping,
    fromRupees: fromRupees,
    gstDecision: gstDecision,
    msmeCategory: msmeCategory,
    buildChecklist: buildChecklist,
    feeTotal: feeTotal,
    buildDeclaration: buildDeclaration,
    RULES: RULES
  };
});
