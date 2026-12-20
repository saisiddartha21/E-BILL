# E-BILL — Client Submission Notes

## Fixed in this update
- New Invoice opens blank (no previous/pre-filled item or total), validates item/customer details, shows amount in words correctly, and uses a clean light professional layout.
- Invoice numbers are generated on the server and the counter advances in the same transaction, preventing duplicate/stale numbers.
- Manual (non-catalog) invoice items no longer attach to the first product. Apply the included Prisma migration before deployment.
- Sales, Purchase, Customer, Supplier, GST, Stock and Profit reports are implemented with date filters (default: current financial year), tables/charts, empty/loading states and CSV export.
- Dashboard recent invoices show cash/customer names; Payments show the invoice customer name for cash payments.
- Stock low-stock definition is consistent (active products at or below minimum level) across Dashboard, Stock and reports; raw movement labels are human-readable.
- Login trims the username, shows errors clearly, and does a full redirect after success to avoid silent return to the login form.
- E-Invoice/E-Way Bill pages no longer expose internal configuration names; they clearly state provider setup is pending.
- Company name is consistently “SRI VAISHNAVI TRADERS”. Printed invoice/PDF no longer invent another business’s GSTIN, bank account, phone or email.
- Invoice print/PDF typos fixed (IFSC, spacing, address fallback, quantity unit, GST rate labels).
- Added a proper 404 page, dashboard loading skeleton, accessibility labels, single active sidebar item, rupee icons, and consistent date format (dd MMM yyyy).

## Before client handover (needs client/admin input)
1. In Settings, enter the client’s real GSTIN, address, city/pincode, mobile, email, bank name, account holder/number, branch and IFSC. Blank fields print as “—”.
2. E-Invoice and E-Way Bill submission still needs an authorized GSP/provider account and credentials configured by the administrator. Until then, use the JSON/manual GST portal flow where available.
3. Clean test/junk production data (test customers, duplicate-looking invoices, placeholder phone numbers) after taking a backup. This update does not delete client data.
4. Change default/demo passwords before handover and do not share passwords in chat.
5. Apply database migration `prisma/migrations/20261220_manual_invoice_items` (or run the project’s normal Prisma migrate/deploy step) before deploying this code.
6. Verify one printed invoice and one PDF with the client’s real Settings details before final submission.

## Deployment note
Do not deploy until the database migration and Settings details above are confirmed.
