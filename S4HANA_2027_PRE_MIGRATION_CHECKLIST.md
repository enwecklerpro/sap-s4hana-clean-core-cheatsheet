# SAP S/4HANA 2027 Pre-Migration & Cutover Verification Checklist

With SAP ECC 6.0 mainstream maintenance ending on **December 31, 2027**, most go-live disruptions in S/4HANA conversions and release upgrades do not come from syntax errors—they come from silent runtime failures in output dispatch, Adobe Forms bindings, dynamic ABAP calls, authorization layers, and transport ordering.

Use this deterministic checklist before releasing transports to QA or Production.

---

## 1. Clean Core Tier 1–3 & Dynamic ABAP Calls

- [ ] Replace direct legacy table reads/writes (`BKPF`, `BSEG`, `MARA`, `KNVV`, `VBAK`, `MSEG`) with released SAP Cloudification Repository CDS views (`I_JOURNALENTRY`, `I_PRODUCT`, `I_SALESORDER`, `I_MATERIALDOCUMENTITEM_2`).
- [ ] Audit every **unverifiable dynamic call** that static ATC object scans often miss:
  - `CALL FUNCTION lv_fm.`
  - `CALL METHOD (lv_class)=>(lv_method).`
  - `SELECT * FROM (lv_table) ...`
  - `SUBMIT (lv_prog).`
- [ ] Verify every custom `Z*` / `Y*` program and CDS view against the official SAP Cloudification Repository release contract for your target edition (S/4HANA Cloud Public vs Private / On-Premise).
- 👉 **Test raw ABAP snippets or up to 50 SAP objects in the browser (no RFC required):** [ERP Preflight Clean Core & ABAP Checker](https://erppreflight.com/en/tools/clean-core-lookup)

---

## 2. Output Parameter Determination (OPD / BRFplus) & Adobe Forms (`.xdp`)

- [ ] Inspect every `APOC` / BRFplus decision table (`Output Type`, `Channel`, `Receiver`, `Email Recipient`, `Email Template`, `Form Template`) for unmapped fall-through rows that drop invoice emails without producing an `ST22` dump.
- [ ] Verify specific country / sales-organization rules sit above catch-all wildcard rows.
- [ ] Diff every Adobe Forms `.xdp` `bind match="dataRef"` expression against a real anonymized QA XML payload (`FDP_*`) to catch silent blank VAT IDs, IBANs, or missing `YY1_*` key-user custom fields before Go-Live Monday.
- 👉 **Validate XML / XDP paths locally in the browser:** [ERP Preflight XML Field Checker](https://erppreflight.com/en/tools/xml-field-checker)

---

## 3. SAP Fiori HTTP 403 5-Layer Authorization Check

Before releasing `PFCG` role transports after an S/4HANA upgrade or OData V2 → V4 transition:
- [ ] **Layer 1 (Launchpad & ICF):** Verify `SAP Fiori Tile Catalog`, Space/Page assignment, and active `SICF` nodes (`/sap/bc/ui5_ui5/...` and `/sap/opu/odata...`).
- [ ] **Layer 2 (Frontend Gateway `IWSG`):** Confirm `S_SERVICE` carries the exact updated `IWSG` / `G4BA` hash (`SRV_TYPE = HT`).
- [ ] **Layer 3 (Backend `IWSV` & Trusted RFC):** Confirm backend `IWSV` authorization and `S_RFCACL` (in hub landscapes).
- [ ] **Layer 4 (CDS DCL `DEFINE ROLE`):** Trace with `STAUTHTRACE` (never rely solely on `SU53`, which shows only the last failed check).
- [ ] **Layer 5 (Web Dispatcher / BTP Cloud Connector):** Verify URL prefix mapping and CSRF token headers (`X-CSRF-Token`).
- 👉 **Interactive 5-Layer Diagnostic Tree:** [ERP Preflight Fiori 403 Decision Tree](https://erppreflight.com/en/tools/fiori-403)

---

## 4. OData Contract Changes, Custom Fields (`YY1_*`) & CTS Transports

- [ ] Compare OData `$metadata` (`EDMX`) between source and target releases for removed entity sets, renamed properties, or changed nullability/EDM types.
- [ ] Run a **What-If blast radius check** before modifying or deleting any `YY1_*` custom field to see every dependent CDS view, Adobe Form, OData service, and custom ABAP class.
- [ ] Verify CTS transport dependency chains (`T000` / cross-request object references) so dependent objects are never imported out of sequence.
- [ ] For SAP EWM automated warehouses, verify MFS PLC telegram sequences and confirmation mappings before switching live conveyor traffic.

---

## Live Interactive Sandbox & Deterministic Audit Options

- **Inspect 7 synthetic S/4HANA failure scenarios + What-If blast radius (zero login):** https://erppreflight.com/en/demo
- **S/4HANA 2027 Pre-Migration Audit & ROI Calculator (no live RFC required):** https://erppreflight.com/en/s4hana-2027-audit
- **Compare transparent deterministic verification vs legacy suites:** https://erppreflight.com/en/compare/panaya-livecompare-alternative

*Independent community resource by SkafTech — not affiliated with SAP SE.*
