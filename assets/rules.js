/* Open MSME — Homestay Registration Compliance Wizard
 * rules.js — THE single source of every statutory figure, threshold and list this
 * tool prints. Each item carries its source and the date it was checked, so the UI
 * can show sourced figures as sourced and unsourced ones as "check current rules".
 * Nothing here is a verdict; the engine turns these into a to-do list, never a
 * claim that anyone is compliant, registered or certified.
 *
 * Works in Node (module.exports) and the browser (window.HRCW_RULES). No network.
 */
(function (root, factory) {
  "use strict";
  var RULES = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = RULES;
  if (root) root.HRCW_RULES = RULES;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  // Checked on 22 December 2026 against the sources named. Re-verify before relying on these.
  return {
    checkedOn: "2026-12-22",

    // GST registration threshold for a SERVICE supplier (a homestay supplies
    // accommodation, a service). Liability arises when aggregate turnover EXCEEDS
    // the limit (CGST Act s.22(1): "liable ... if his aggregate turnover ... exceeds").
    gst: {
      normalLakh: 20,
      specialLakh: 10,
      // Only these four states keep the Rs 10 lakh limit for registration under
      // s.22 (the 2018 amendment removed Arunachal, Assam, HP, Meghalaya, Sikkim,
      // Uttarakhand from the special-category list for this purpose).
      specialStates: ["Manipur", "Mizoram", "Nagaland", "Tripura"],
      source: {
        label: "CGST Act 2017, s.22 (persons liable to register)",
        url: "https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter6/section22_v1.00.html",
        date: "2026-12-22"
      },
      // Flagged, never turned into a verdict here — these cases need their own check.
      caveats: [
        "A supply through an online travel aggregator (OTA) or across state lines can change your GST position regardless of turnover."
      ]
    },

    // Udyam (MSME) registration — free, online, voluntary but widely useful.
    // Revised classification effective 1 April 2025. An enterprise is classified by
    // whichever of investment / turnover puts it in the higher category.
    msme: {
      micro: { invCr: 2.5, toCr: 10 },
      small: { invCr: 25, toCr: 100 },
      medium: { invCr: 125, toCr: 500 },
      // The revised MEDIUM investment ceiling (Rs 125 cr) is from secondary reports,
      // not confirmed against the gazette notification here; the UI marks it unverified.
      mediumInvUnverified: true,
      portal: "https://udyamregistration.gov.in/",
      source: {
        label: "Revised MSME classification, effective 1 April 2025 (Ministry of MSME notification)",
        url: "https://udyamregistration.gov.in/",
        date: "2026-12-22"
      }
    },

    // Foreigner stay reporting — Form III (replaced Form C / the Registration of
    // Foreigners Act from 1 September 2025). Figures from law_check, confirmed by a
    // second agent against the Immigration and Foreigners Rules 2025 (rules 17, 18).
    formIII: {
      arrivalHours: 24,
      departureHours: 24,
      keepYears: 1,
      ociIncluded: true,
      effectiveFrom: "2025-09-01",
      source: {
        label: "Immigration and Foreigners Rules 2025, rr.17-18 (Form III)",
        url: "https://www.thc.nic.in/Central%20Governmental%20Rules/Immigration%20and%20Foreigners%20Rules,%202025..pdf",
        date: "2026-12-22"
      },
      penaltyNote: "A law-firm note describes a maximum penalty of up to Rs 3 lakh, or up to 3 years imprisonment, or both — confirm the current provision.",
      penaltySource: {
        label: "LKS, India's Immigration Act one year on",
        url: "https://www.lkslaw.com/insights/articles/india-s-immigration-act-one-year-on-what-employers-need-to-know",
        date: "2026-12-22"
      }
    },

    // Ministry of Tourism NIDHI+ homestay / B&B classification.
    nidhi: {
      // States where the CENTRAL NIDHI+ portal has stopped taking homestay
      // classification applications — owners there use their own state scheme.
      homestayWithdrawn: ["Andhra Pradesh", "Karnataka", "Puducherry", "Tamil Nadu", "Kerala", "Telangana"],
      // B&B classification withdrawn in the first four of those.
      bnbWithdrawn: ["Andhra Pradesh", "Karnataka", "Puducherry", "Tamil Nadu"],
      projectApprovalEnded: "2026-03-16",
      portal: "https://nidhi.tourism.gov.in/",
      source: {
        label: "Ministry of Tourism NIDHI+ portal",
        url: "https://nidhi.tourism.gov.in/",
        date: "2026-12-22"
      }
    },

    // India's states and union territories (for the state picker).
    states: [
      "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa",
      "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
      "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland",
      "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
      "Uttar Pradesh", "Uttarakhand", "West Bengal",
      "Andaman & Nicobar Islands", "Chandigarh", "Dadra & Nagar Haveli and Daman & Diu",
      "Delhi", "Jammu & Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
    ],

    // Siblings in the TOUR sector to link to rather than rebuild.
    siblings: {
      gstInvoice: { id: "MSME-735", slug: "hotel-room-gst-rate-tax-invoice", title: "Hotel Room GST Rate & Tax-Invoice Helper" },
      cForm: { id: "MSME-059", slug: "c-form-auto-filer-foreign-guests", title: "C-Form Auto-Filer for Foreign Guests" },
      fssai: { id: "MSME-315", slug: "fssai-licence-tier-display-kit", title: "FSSAI Licence Tier & Display Kit" },
      otaNet: { id: "MSME-049", slug: "ota-true-net-direct-price-calculator", title: "OTA True-Net & Direct-Price Calculator" }
    }
  };
});
