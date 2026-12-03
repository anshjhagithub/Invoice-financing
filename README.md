# Zaggle · Invoice Financing prototype

Open `invoice-financing.html` in a browser. No build, no backend; data lives in `localStorage` (use **Reset demo data** in the top bar).
Two portals, switched from the top bar: **Corporate admin** (Zaggle red, DICE-style sidebar) and **Vendor portal** (Zaggle green).

**Demo story:** Avail Financing → Enable financing (4-step wizard) → internal approval → a lender completes and goes **Live** →
suppliers (200 onboarded, 20 active) → vendor requests financing on invoices → corporate approves → In progress → Funded → Settled.

* **Avail Financing** — Overview (Supply Chain Finance status, limit allocation, Active lenders / Lenders in progress, Top 10 suppliers, SCF details, timeline) and Suppliers.
* **Supplier onboarding** — admin fills details, sends an onboarding link, or the vendor self-onboards (same 3-step form in both portals).
* **Invoice Financing** — Invoices, Finance requests, Admin, Financiers.

Tests (need `jsdom`): `node tests/fin-flow.js` (click-through) and `node tests/demo-flow.js` (end-to-end demo flow).
