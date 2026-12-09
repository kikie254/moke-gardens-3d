# Production integration contracts

The browser application does not contain payment credentials or a lead database.
These contracts must be implemented by trusted server endpoints before enabling
the corresponding Vercel environment variables.

## M-Pesa STK Push

Set VITE_PAYMENTS_ENDPOINT to a server endpoint that:

- accepts projectId, unitId, phoneNumber, customerName, and customerEmail;
- validates the unit is still available against authoritative server data;
- resolves the deposit amount and currency from a server-owned price table (never
  accepts a client-supplied amount);
- validates and stores the normalized Kenyan MSISDN;
- requires and persists the Idempotency-Key header, returning the original
  checkout result for repeated keys;
- signs and sends Daraja requests server-side and validates callback authenticity;
- returns JSON containing a checkoutRequestId after a successful STK initiation.

Set VITE_PAYMENTS_STATUS_ENDPOINT to a GET endpoint accepting
checkoutRequestId as a query parameter. It must return a JSON status of
pending, paid, failed, or cancelled, derived from verified Daraja callback
records. A browser response must never be treated as proof of payment.

The reservation UI intentionally does not display a refundable promise. Refund
terms must be published and enforced by the business before such a claim is made.

## Enquiries

Set VITE_LEADS_ENDPOINT to a server endpoint that validates and persists the
lead before returning 2xx. It must reject or discard submissions where the
website honeypot field is non-empty, apply server-side rate limiting, validate
fields, and use an abuse-prevention control appropriate to deployment traffic.
The browser uses a 12-second timeout and does not report success when the
endpoint is missing or fails.

## Analytics

Plausible is not loaded until a visitor explicitly opts in through the privacy
preferences prompt. The choice is stored locally. No analytics events are sent
before consent.

## Public unit listings

The current 16 × 10 m concept floor plate is 160 m². Three-bedroom and
penthouse concepts whose saleable areas need architectural confirmation are
listed in src/config/publicListingExclusions.ts. The client filters these units
from public counts, maps, availability and prices until approved floor plans
confirm the areas and layouts. Their source records remain in the project data
for internal design review.
