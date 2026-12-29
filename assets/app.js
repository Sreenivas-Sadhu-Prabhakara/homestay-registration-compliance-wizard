/* Open MSME — Homestay Registration Compliance Wizard
 * app.js — DOM wiring only. All logic is in engine.js (HRCW). No network.
 * Styling is done with CSS classes, never injected inline styles (a strict CSP
 * blocks inline style attributes built through innerHTML).
 */
(function () {
  "use strict";
  var E = window.HRCW, R = window.HRCW_RULES;
  if (!E) return;

  var $ = function (id) { return document.getElementById(id); };
  var FEE_IDS = ["homestay", "trade", "fire"]; // the fee-bearing checklist items
  var fees = { homestay: "", trade: "", fire: "" };

  // Persistence: keep the operator's answers across a reload (they tab away to
  // official fee pages and come back). Local to this browser only — the UI and
  // README say so; nothing is sent anywhere. Typed strings are stored verbatim
  // and read back through the same parser, so no figure is reshaped on restore.
  var SAVE_KEY = "hrcw-v1";
  var SAVE_IDS = ["bizName", "ownerName", "address", "state", "type", "rooms", "turnover", "investment", "food", "foreign", "ota"];
  function save() {
    try {
      var data = { fees: fees };
      SAVE_IDS.forEach(function (id) { data[id] = $(id).value; });
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) { /* storage unavailable / full: keep working without it */ }
  }
  function restore() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch (e) { data = null; }
    if (!data || typeof data !== "object") return; // missing or damaged -> start clean, never crash
    SAVE_IDS.forEach(function (id) { if (typeof data[id] === "string") $(id).value = data[id]; });
    if (data.fees && typeof data.fees === "object") {
      FEE_IDS.forEach(function (k) { if (typeof data.fees[k] === "string") fees[k] = data.fees[k]; });
    }
  }

  // Populate the state picker (explicit value on every option).
  var stateSel = $("state");
  R.states.forEach(function (name) {
    var o = document.createElement("option");
    o.value = name; o.textContent = name;
    stateSel.appendChild(o);
  });

  function triState(v) { return v === "yes" ? true : (v === "no" ? false : null); }

  // Read a money input; show/clear its error; return paise or null.
  function readMoney(inputId, errId) {
    var r = E.parseMoney($(inputId).value);
    var err = $(errId);
    if (!r.ok) { err.textContent = r.error; err.hidden = false; return null; }
    err.hidden = true; err.textContent = "";
    return r.paise;
  }

  function gather() {
    return {
      bizName: $("bizName").value.trim(),
      ownerName: $("ownerName").value.trim(),
      address: $("address").value.trim(),
      state: $("state").value,
      type: $("type").value,
      rooms: $("rooms").value ? parseInt($("rooms").value, 10) : null,
      turnoverPaise: readMoney("turnover", "turnover-err"),
      investmentPaise: readMoney("investment", "investment-err"),
      servesFood: triState($("food").value),
      foreignGuests: triState($("foreign").value),
      viaOTA: triState($("ota").value),
      today: new Date().toISOString().slice(0, 10) // taken at the moment of render
    };
  }

  var STATUS_TEXT = {
    required: "Required", voluntary: "Optional", likely: "Likely required",
    conditional: "May apply", "answer-needed": "Answer needed",
    "not-required": "Not needed now", watch: "Watch for this"
  };

  function chip(cls, text) {
    var s = document.createElement("span");
    s.className = "chip " + cls;
    s.textContent = text;
    return s;
  }

  function renderChecklist(answers, items) {
    var box = $("checklist");
    box.textContent = "";

    // MSME size note folded into the Udyam card.
    var cat = E.msmeCategory(answers.investmentPaise, answers.turnoverPaise);

    items.forEach(function (it) {
      var card = document.createElement("div");
      card.className = "ck-item status-" + it.status;

      var head = document.createElement("div");
      head.className = "ck-head";
      var h = document.createElement("h3");
      h.textContent = it.title;
      head.appendChild(h);
      head.appendChild(chip("c-" + it.status, STATUS_TEXT[it.status] || it.status));
      if (it.unverified) head.appendChild(chip("c-unverified", "check current rules"));
      card.appendChild(head);

      var auth = document.createElement("p");
      auth.className = "ck-auth";
      auth.textContent = it.authority;
      card.appendChild(auth);

      var rule = document.createElement("p");
      rule.className = "ck-rule";
      rule.textContent = it.rule;
      card.appendChild(rule);

      if (it.id === "udyam" && cat.category !== "unknown") {
        var c = document.createElement("p");
        c.className = "ck-note";
        c.textContent = cat.category === "above"
          ? "On the figures you entered you are above the medium-enterprise limits (not an MSME)."
          : "On the figures you entered your size is: " + cat.category + " enterprise" +
            (cat.partial ? " (based on the one figure given — enter both for a firm answer)." : ".");
        card.appendChild(c);
      }

      if (it.note) {
        var n = document.createElement("p");
        n.className = "ck-note";
        n.textContent = it.note;
        card.appendChild(n);
      }

      var foot = document.createElement("div");
      foot.className = "ck-foot";
      (it.sources || []).forEach(function (src) {
        var a = document.createElement("a");
        a.href = src.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        a.textContent = src.label + " (checked " + src.date + ")";
        foot.appendChild(a);
      });
      if (it.link) {
        var sib = document.createElement("a");
        sib.href = "https://sreenivas-sadhu-prabhakara.github.io/" + it.link.slug + "/";
        sib.target = "_blank"; sib.rel = "noopener noreferrer";
        sib.className = "sibling";
        sib.textContent = "Open MSME tool: " + it.link.title;
        foot.appendChild(sib);
      }
      if (foot.childNodes.length) card.appendChild(foot);

      box.appendChild(card);
    });
  }

  var feeApplies = {}, feeErrEls = {};

  // Build the fee inputs once per checklist change (not on every keystroke,
  // which would steal focus from the box being typed into).
  function buildFeeRows(items) {
    var box = $("fees");
    box.textContent = "";
    feeApplies = {}; feeErrEls = {};

    FEE_IDS.forEach(function (id) {
      var it = items.filter(function (x) { return x.id === id; })[0];
      var applies = !!it && it.status !== "answer-needed" && it.status !== "not-required";
      feeApplies[id] = applies;

      var row = document.createElement("div");
      row.className = "fee-row";

      var top = document.createElement("div");
      top.className = "fee-top";
      var lab = document.createElement("label");
      lab.setAttribute("for", "fee-" + id);
      lab.textContent = it ? it.title : id;
      top.appendChild(lab);
      top.appendChild(chip(applies ? "c-likely" : "c-not-required", applies ? "applies" : "select your state"));
      row.appendChild(top);

      var wrap = document.createElement("div");
      wrap.className = "inp has-pre";
      var pre = document.createElement("span"); pre.className = "pre"; pre.textContent = "₹";
      var input = document.createElement("input");
      input.type = "text"; input.id = "fee-" + id; input.inputMode = "numeric";
      input.autocomplete = "off"; input.placeholder = "enter your area's fee";
      input.value = fees[id];
      input.disabled = !applies;
      wrap.appendChild(pre); wrap.appendChild(input);
      row.appendChild(wrap);

      var err = document.createElement("p"); err.className = "err"; err.hidden = true;
      err.setAttribute("role", "alert");
      feeErrEls[id] = err;
      row.appendChild(err);

      input.addEventListener("input", function () { fees[id] = input.value; recomputeFeeTotal(); save(); });
      box.appendChild(row);
    });
    recomputeFeeTotal();
  }

  function recomputeFeeTotal() {
    var feeList = [], anyBad = false;
    FEE_IDS.forEach(function (id) {
      var applies = feeApplies[id], paise = null, err = feeErrEls[id];
      if (applies && fees[id] !== "" && fees[id] != null) {
        var r = E.parseMoney(fees[id]);
        if (!r.ok) { err.textContent = r.error; err.hidden = false; anyBad = true; }
        else { err.hidden = true; paise = r.paise; }
      } else if (err) { err.hidden = true; }
      feeList.push({ applies: applies, paise: paise });
    });
    var t = E.feeTotal(feeList);
    $("fee-total").textContent = anyBad ? "— (fix the amount above)" : E.formatMoney(t.totalPaise);
    $("fee-unver").textContent = t.unverifiedCount + (t.unverifiedCount === 1 ? " item" : " items");
  }

  function render() {
    var answers = gather();
    var items = E.buildChecklist(answers);
    renderChecklist(answers, items);
    buildFeeRows(items);
    $("declaration").value = E.buildDeclaration(answers);
    save();
  }

  // Wire every control to re-render.
  ["bizName", "ownerName", "address", "rooms", "turnover", "investment"].forEach(function (id) {
    $(id).addEventListener("input", render);
  });
  ["state", "type", "food", "foreign", "ota"].forEach(function (id) {
    $(id).addEventListener("change", render);
  });

  $("print").addEventListener("click", function () { window.print(); });

  $("copy").addEventListener("click", function () {
    var ta = $("declaration");
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    if (!ok && navigator.clipboard) navigator.clipboard.writeText(ta.value).catch(function () {});
    var tag = $("copied"); tag.hidden = false;
    setTimeout(function () { tag.hidden = true; }, 1500);
    window.getSelection().removeAllRanges();
  });

  // "Clear all" also clears the saved copy: reset the fields, then render() saves
  // the now-empty state over the old one.
  $("reset").addEventListener("click", function () {
    ["bizName", "ownerName", "address", "rooms", "turnover", "investment"].forEach(function (id) { $(id).value = ""; });
    ["state", "food", "foreign", "ota"].forEach(function (id) { $(id).value = ""; });
    $("type").value = "homestay";
    fees = { homestay: "", trade: "", fire: "" };
    $("turnover-err").hidden = true; $("investment-err").hidden = true;
    render();
  });

  restore();
  render();
})();
