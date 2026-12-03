'use strict'

// Team-only, best-effort notification. Never send to a visitor or construct an
// address or subject from submitted content. SMTP errors can contain secrets.
const TEAM_INBOX = 'support@clauseandcode.com'
const TIMEOUT_MS = 8000

function createStrategyBriefNotifier(env, { makeClient, timeoutMs = TIMEOUT_MS } = {}) {
  return async (brief) => {
    let client, timer, finished = false
    try {
      const host = typeof env.MAIL_HOST === 'string' ? env.MAIL_HOST.trim() : ''
      const port = Number(env.MAIL_PORT || 465)
      if (env.MAIL_SECURE !== 'true' || !host || !Number.isInteger(port) || port < 1 || port > 65535 || !env.MAIL_USER || !env.MAIL_PASS || !env.MAIL_FROM) throw new Error('mail not configured')
      const message = {
        from: env.MAIL_FROM,
        to: TEAM_INBOX,
        subject: 'New strategy consultation brief — payment not confirmed',
        text: [
          'A visitor submitted a strategy consultation brief and is continuing to Ziina.',
          'Payment and appointment are NOT confirmed by this email. Check Supabase and Ziina before treating this as a paid booking.',
          '',
          `Booking reference: ${brief.booking_reference}`,
          `Name: ${brief.customer_name}`,
          `WhatsApp: ${brief.whatsapp_e164}`,
          `Business name: ${brief.business_name}`,
          '', 'What the business does:', brief.business_overview,
          '', 'What they would like to focus on:', brief.consultation_focus,
          '', 'This is an internal notification, not permission for unsolicited outreach.',
        ].join('\n'),
      }
      const operation = (async () => {
        const options = { host, port, ssl: { servername: host }, user: env.MAIL_USER, password: env.MAIL_PASS, timeout: timeoutMs }
        if (makeClient) client = await makeClient(options)
        else { const { SMTPClient } = await import('emailjs'); client = new SMTPClient(options) }
        if (finished) { try { client?.smtp?.close() } catch {} return }
        await client.sendAsync(message)
      })()
      await Promise.race([operation, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('mail timeout')), timeoutMs) })])
      return true // SMTP acceptance is not inbox delivery.
    } catch {
      console.error('[strategy] Team notification could not be sent; brief remains saved.')
      return false
    } finally {
      finished = true
      clearTimeout(timer)
      try { client?.smtp?.close() } catch { /* no secret-bearing errors in logs */ }
    }
  }
}

module.exports = { createStrategyBriefNotifier }
