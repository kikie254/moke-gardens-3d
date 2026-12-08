export interface PaymentRequest {
  projectId: string
  unitId: string
  unitLabel: string
  currency: string
  phoneNumber: string
  customerName: string
  customerEmail: string
}
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'unavailable' | 'error'
export interface PaymentResult {
  ok: boolean
  status: PaymentStatus
  checkoutRequestId?: string
  customerMessage: string
}
export interface PaymentProvider {
  readonly id: string
  readonly label: string
  initiateDeposit(request: PaymentRequest, idempotencyKey: string): Promise<PaymentResult>
  checkStatus?(checkoutRequestId: string): Promise<PaymentResult>
}
export function normalizeKenyanPhoneNumber(value: string): string {
  const digits = value.replace(/\D/g, '')
  const normalized = digits.startsWith('0') ? '254' + digits.slice(1) : digits
  if (!/^254[17]\d{8}$/.test(normalized)) {
    throw new Error('Enter a valid Kenyan mobile number, for example 0712 345 678.')
  }
  return normalized
}
/**
 * Browser client for a trusted server endpoint. The server MUST resolve the
 * deposit amount from its own price table, verify unit availability, enforce
 * Idempotency-Key uniqueness, and never trust client-supplied pricing/status.
 */
export class MpesaStkProvider implements PaymentProvider {
  readonly id = 'mpesa-stk'
  readonly label = 'M-Pesa STK Push'
  private readonly endpoint: string | undefined
  private readonly statusEndpoint: string | undefined
  constructor(
    endpoint = import.meta.env.VITE_PAYMENTS_ENDPOINT?.trim(),
    statusEndpoint = import.meta.env.VITE_PAYMENTS_STATUS_ENDPOINT?.trim(),
  ) {
    this.endpoint = endpoint || undefined
    this.statusEndpoint = statusEndpoint || undefined
  }
  async initiateDeposit(request: PaymentRequest, idempotencyKey: string): Promise<PaymentResult> {
    if (!this.endpoint) {
      return {
        ok: false,
        status: 'unavailable',
        customerMessage: 'Online M-Pesa reservations are not configured. Please use the enquiry or WhatsApp option.',
      }
    }
    try {
      const phoneNumber = normalizeKenyanPhoneNumber(request.phoneNumber)
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ ...request, phoneNumber }),
        signal: AbortSignal.timeout(15000),
      })
      const data = (await response.json().catch(() => ({}))) as {
        checkoutRequestId?: string
        customerMessage?: string
        error?: string
      }
      if (!response.ok) {
        return {
          ok: false,
          status: 'error',
          customerMessage: data.error || data.customerMessage || 'Reservation request failed (' + response.status + ').',
        }
      }
      if (!data.checkoutRequestId) {
        return {
          ok: false,
          status: 'error',
          customerMessage: 'The payment service did not return a checkout reference. Please contact support before retrying.',
        }
      }
      return {
        ok: true,
        status: 'pending',
        checkoutRequestId: data.checkoutRequestId,
        customerMessage: data.customerMessage || 'M-Pesa prompt sent. Complete the prompt on your phone.',
      }
    } catch (err) {
      return {
        ok: false,
        status: 'error',
        customerMessage: err instanceof Error ? err.message : 'Network error contacting the payment service.',
      }
    }
  }
  async checkStatus(checkoutRequestId: string): Promise<PaymentResult> {
    if (!this.statusEndpoint) {
      return { ok: false, status: 'unavailable', checkoutRequestId, customerMessage: 'Payment status checking is not configured.' }
    }
    try {
      const url = new URL(this.statusEndpoint)
      url.searchParams.set('checkoutRequestId', checkoutRequestId)
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) })
      const data = (await response.json().catch(() => ({}))) as { status?: PaymentStatus; customerMessage?: string }
      if (!response.ok || !data.status || !['pending', 'paid', 'failed', 'cancelled'].includes(data.status)) {
        return { ok: false, status: 'error', checkoutRequestId, customerMessage: 'Unable to verify payment status. Please do not submit another payment request.' }
      }
      return {
        ok: data.status === 'paid',
        status: data.status,
        checkoutRequestId,
        customerMessage: data.customerMessage || 'Payment status: ' + data.status + '.',
      }
    } catch {
      return { ok: false, status: 'error', checkoutRequestId, customerMessage: 'Payment status could not be checked. Please do not submit another payment request.' }
    }
  }
}
export const defaultPaymentProvider: PaymentProvider = new MpesaStkProvider()
