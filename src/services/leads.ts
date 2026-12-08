export interface LeadPayload {
  projectId: string
  projectName: string
  unitId?: string
  unitLabel?: string
  name: string
  phone: string
  email: string
  message: string
}

export interface LeadSubmissionResult {
  ok: boolean
  channel: 'endpoint' | 'mailto'
  message: string
}

export function buildWhatsAppUrl(
  whatsappNumber: string,
  projectName: string,
  unitLabel?: string,
): string {
  const digits = whatsappNumber.replace(/[^\d]/g, '')
  const subject = unitLabel
    ? `${unitLabel} at ${projectName}`
    : projectName
  const text = `Hello, I am interested in ${subject}. Please share availability, payment options, and viewing times.`
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

export async function submitLead(
  payload: LeadPayload,
  fallbackEmail: string,
): Promise<LeadSubmissionResult> {
  const endpoint = import.meta.env.VITE_LEADS_ENDPOINT?.trim()

  if (!endpoint) {
    console.warn(
      '[leads] VITE_LEADS_ENDPOINT is not configured; falling back to mailto: link.',
    )
    const subject = encodeURIComponent(
      `Enquiry: ${payload.unitLabel ? `${payload.unitLabel} — ` : ''}${payload.projectName}`,
    )
    const body = encodeURIComponent(
      [
        `Name: ${payload.name}`,
        `Phone: ${payload.phone}`,
        `Email: ${payload.email}`,
        payload.unitLabel ? `Unit: ${payload.unitLabel}` : null,
        '',
        payload.message,
      ]
        .filter(Boolean)
        .join('\n'),
    )
    if (typeof window !== 'undefined') {
      window.location.href = `mailto:${fallbackEmail}?subject=${subject}&body=${body}`
    }
    return {
      ok: true,
      channel: 'mailto',
      message: 'Opened your email client to send the enquiry.',
    }
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      submittedAt: new Date().toISOString(),
    }),
  })

  if (!response.ok) {
    throw new Error(`Enquiry submission failed (${response.status} ${response.statusText})`)
  }

  return {
    ok: true,
    channel: 'endpoint',
    message: 'Thank you — our sales advisor will contact you shortly.',
  }
}
