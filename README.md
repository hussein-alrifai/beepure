# BEEPURE v0.2 — connected sandbox
All storefront features from v0.1, plus optional Supabase catalogue, inventory, sandbox orders and authenticated staff portal. No real payment or delivery. Use invented customer data only. Never expose a service-role key.

## Setup
1. Create a **new** dedicated Supabase project. Do not reuse Eatable.
2. In SQL Editor run `schema.sql` once, then `seed.sql` once. Sample products, prices and stock are fictional.
3. Authentication > Users: create two test users (staff and customer) with distinct emails/passwords. Copy the staff user's UUID. In SQL Editor run `insert into public.bp_admins(user_id) values ('PASTE-STAFF-UUID-HERE');` with the actual UUID.
4. In config.js enter the project's URL and public publishable (or legacy anon) key. Leave the service role private. Disable public signups in Authentication settings while testing.
5. Upload all files to the same Vercel project, root `./`, framework Other, no build step. SQL and README are setup files; do not include them in public deployment if not needed.
6. Open /admin.html, sign in as staff, change a price and stock, then open the shop in a separate browser/private window to confirm changes. Sign in through /admin.html as the test customer in that window; return to storefront, add an item and submit with invented customer details. Staff can view and update test order status.
7. Verify a non-admin cannot view or update orders and cannot change products; unauthenticated visitors cannot submit test orders.

## Limits
No production checkout, payment, shipping, stock reservations/decrements, rate limiting, customer registration, or verified live database testing. Stock is an availability hint per line, not a guarantee across multiple lines. Product images remain illustrations. Custom nuts and sizes are provisional. The storefront falls back to local preview when unconfigured. Supabase JS is loaded from a CDN; network access required for connected mode. Do not publish as a live commercial shop.

## V0.3 upgrade
Existing v0.2 database: run migration-v03.sql once; do not rerun schema.sql or seed.sql. Fresh project: run schema.sql, seed.sql, migration-v03.sql in that order. Preserve your existing config.js values. Upload HTML, JS, CSS and image files. Create a test customer in Authentication > Users; no public signup yet. Sign in at account.html, submit a fictional order with a region, check the history, then update status and delivery rates as staff. Verify a second test customer cannot see the first customer's orders. Legacy v0.2 orders remain staff-only because ownership cannot be inferred. Delivery rates and coverage are examples, not verified. No live payments, delivery, stock deduction or production readiness. JS syntax checked; live database/browser tests pending.

## V0.4 upgrade
Run migration-v04.sql once after migration-v03.sql. Fresh install: schema, seed, v03, v04 in order. Preserve config.js. Deploy HTML/JS/CSS/SVG/JPG files. Staff can upload catalogue images, add allowed sizes, view low-stock labels and stock change history, and create/publish harvest records. Copy the passport URL for external QR generation after the final domain is established. Passport pages show published records only. Old uploaded images remain in storage; manage unused assets in Supabase. Low-stock threshold is five units. No automatic reservation/deduction, batch-to-order allocation, QR generation, or real payments. Test using fictional information. SQL has not been executed against a live database.
