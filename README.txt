BEEPURE V0.8.1 — Editable net weights
1. Back up your BEEPURE database. Run migration-v081.sql once in Supabase SQL Editor after V0.8.
2. Replace only admin.html, admin.js, connected.js in the GitHub repository. Do not overwrite config.js. Wait for automatic Vercel deployment.
3. Refresh admin.html, sign in, open Catalogue & inventory, change 1000 to 900 and click Save size. Verify storefront and custom builder after refresh.
4. Add arbitrary whole gram sizes (1–99999 g). 1000 g displays as 1 kg. Stock is number of units. Prices remain USD cents. Existing nut surcharges are preserved on rename; new variants use the prior default $3 (250 g $1.65, 1 kg $5.70).
5. Duplicate sizes are rejected; pending reserved test orders must be completed or cancelled before correcting their weight. Completed/cancelled order snapshots and stock history are preserved.
6. Existing browser baskets containing the old weight are filtered on refresh; add the corrected product again. No payment, QR or passport changes.
Checks: JavaScript syntax checked; live Supabase migration and browser testing required.
