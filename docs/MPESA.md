# M-Pesa Reservation Deposit Backend Contract

The showroom client uses a backend proxy (`VITE_PAYMENTS_ENDPOINT`) to initiate Safaricom Daraja **Lipa Na M-Pesa Online (STK Push)** reservation deposits. **No Daraja consumer key, consumer secret, shortcode, or passkey is ever stored in or sent from the client.**

## Client Request

`MpesaStkProvider` (`src/services/payments.ts`) sends a `POST` request with `Content-Type: application/json`:

```json
{
  "projectId": "moke-gardens",
  "unitId": "unit-a2-101",
  "unitLabel": "Jacaranda 101 (Show Unit)",
  "amount": 50000,
  "currency": "KES",
  "phoneNumber": "254712345678",
  "customerName": "Jane Doe",
  "customerEmail": "jane@example.com"
}
```

## Expected Server Behaviour

1. Validate the payload (`unitId`, `phoneNumber` normalized to `2547XXXXXXXX` or `2541XXXXXXXX`, and verify `amount` server-side against your project reservation fee schedule).
2. Obtain an OAuth token from Safaricom Daraja (`GET /oauth/v1/generate?grant_type=client_credentials`) using server-side `DARAJA_CONSUMER_KEY` and `DARAJA_CONSUMER_SECRET`.
3. Call Daraja STK Push (`POST /mpesa/stkpush/v1/processrequest`) with your server-side `DARAJA_SHORTCODE`, `DARAJA_PASSKEY`, timestamp, and `CallBackURL`.
4. Persist a pending reservation record keyed by `CheckoutRequestID` and `unitId`.

## Expected JSON Response

### `200 OK` / `202 Accepted`

```json
{
  "status": "pending",
  "checkoutRequestId": "ws_CO_081220261554490001",
  "customerMessage": "Success. Request accepted for processing. Check your phone for the M-Pesa PIN prompt."
}
```

### `4xx / 5xx` Error

```json
{
  "error": "Invalid Safaricom phone number format. Use 2547XXXXXXXX."
}
```

## Daraja Callback Handling

Safaricom will POST the final transaction result to your server's `CallBackURL` (`Body.stkCallback.ResultCode === 0` indicates payment succeeded). Mark the unit as `reserved` in your backend/CMS and optionally regenerate or serve the project JSON dynamically.
