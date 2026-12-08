export interface LeadPayload {
  projectId: string
  projectName: string
  unitId?: string
  unitLabel?: string
  name: string
  phone: string
  email: string
  message: string
  website?: string
}
export interface LeadSubmissionResult {
  ok: boolean
  channel: 'endpoint' | 'manual'
  message: string
}
export function buildWhatsAppUrl(whatsappNumber: string, projectName: string, unitLabel?: string): string {
  const digits = whatsappNumber.replace(/[^\d]/g, '')
  const subject = unitLabel ? unitLabel + ' at ' + projectName : projectName
  const text = 'Hello, I am interested in ' + subject + '. Please share availability, payment options, and viewing times.'
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text)
}
export async function submitLead(payload: LeadPayload): Promise<LeadSubmissionResult> {
  const endpoint = import.meta.env.VITE_LEADS_ENDPOINT?.trim()
  if (!endpoint) {
    return {
      ok: false,
      channel: 'manual',
      message: 'Your enquiry was not sent because the enquiry service is not configured. Please use WhatsApp or email us directly.',
    }
  }
  const { website, ...lead } = payload
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...lead, website, submittedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) throw new Error('Enquiry submission failed (' + response.status + ').')
    return { ok: true, channel: 'endpoint', message: 'Thank you — our sales advisor will contact you shortly.' }
  } catch (error) {
    return {
      ok: false,
      channel: 'endpoint',
      message: error instanceof Error ? error.message : 'Your enquiry could not be sent. Please try WhatsApp instead.',
    }
  }
}
