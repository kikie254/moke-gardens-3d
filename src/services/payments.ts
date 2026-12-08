export interface PaymentRequest {
  projectId: string
  unitId: string
  unitLabel: string
  amount: number
  currency: string
  phoneNumber: string
  customerName: string
  customerEmail: string
}

export interface PaymentResult {
  ok: boolean
  status: 'pending' | 'unavailable' | 'error'
  checkoutRequestId?: string
  customerMessage: string
}

export interface PaymentProvider {
  readonly id: string
  readonly label: string
  initiateDeposit(request: PaymentRequest): Promise<PaymentResult>
}

/**
 * Client-side stub calling a developer-hosted backend endpoint (VITE_PAYMENTS_ENDPOINT)
 * that signs and relays Daraja M-Pesa STK Push requests server-side.
 * Never holds Daraja consumer secrets or passkeys in the browser.
 */
export class MpesaStkProvider implements PaymentProvider {
  readonly id = 'mpesa-stk'
  readonly label = 'M-Pesa STK Push'

  private readonly endpoint: string | undefined

  constructor(endpoint = import.meta.env.VITE_PAYMENTS_ENDPOINT?.trim()) {
    this.endpoint = endpoint || undefined
  }

  async initiateDeposit(request: PaymentRequest): Promise<PaymentResult> {
    if (!this.endpoint) {
      return {
        ok: false,
        status: 'unavailable',
        customerMessage:
          'Online M-Pesa STK Push is not enabled in this environment (VITE_PAYMENTS_ENDPOINT is unset). Please submit an enquiry or chat on WhatsApp to reserve this unit.',
      }
    }

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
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
          customerMessage:
            data.error ||
            data.customerMessage ||
            `Reservation request failed (${response.status}).`,
        }
      }

      return {
        ok: true,
        status: 'pending',
        checkoutRequestId: data.checkoutRequestId,
        customerMessage:
          data.customerMessage ||
          'M-Pesa prompt sent to your phone. Enter your PIN to complete the reservation deposit.',
      }
    } catch (err) {
      return {
        ok: false,
        status: 'error',
        customerMessage:
          err instanceof Error
            ? err.message
            : 'Network error contacting the reservation payment service.',
      }
    }
  }
}

export const defaultPaymentProvider: PaymentProvider = new MpesaStkProvider()
