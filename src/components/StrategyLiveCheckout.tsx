import { useEffect, useRef, useState } from 'react'
import { site } from '../config/site'
import { loadStrategyLiveSession, type StrategyLiveSession } from '../lib/strategyLiveSession'
import { normalizeStrategyPhone, strategyPhoneCountries } from '../lib/strategyPhone'

function ziinaUrl(value: unknown): URL {
  if (typeof value !== 'string') throw new Error('invalid redirect')
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !(url.hostname === 'ziina.com' || url.hostname.endsWith('.ziina.com'))) throw new Error('invalid redirect')
  return url
}

export default function StrategyLiveCheckout({ returned }: { returned: boolean }) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [phoneCountry, setPhoneCountry] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [businessOverview, setBusinessOverview] = useState('')
  const [consultationFocus, setConsultationFocus] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [session, setSession] = useState<StrategyLiveSession | null>(null)
  const [showCalendar, setShowCalendar] = useState(false)
  const [copied, setCopied] = useState(false)
  const checkoutInFlight = useRef(false)
  const statusRequest = useRef<Promise<StrategyLiveSession> | null>(null)

  useEffect(() => {
    let active = true
    // Reuse the request on React's development strict-mode remount as well.
    statusRequest.current ||= loadStrategyLiveSession()
    void statusRequest.current.then((result) => {
      if (!active) return
      setSession(result)
      if (result.kind === 'error') setMessage('We couldn’t check your payment. Please contact us before trying to pay again.')
      else if (returned && result.kind === 'new') setMessage('We couldn’t find your booking session. Please contact us before trying to pay again.')
    })
    return () => { active = false }
  }, [returned])

  const checkout = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (checkoutInFlight.current || session?.kind !== 'new') return
    const normalizedPhone = normalizeStrategyPhone(phone, phoneCountry)
    if (!normalizedPhone) { setMessage('Please check your country and WhatsApp number.'); return }
    checkoutInFlight.current = true; setBusy(true); setMessage('')
    let handedOff = false
    try {
      const response = await fetch('/api/strategy-live/checkout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.trim(), phone: normalizedPhone, businessName: businessName.trim(), businessOverview: businessOverview.trim(), consultationFocus: consultationFocus.trim() }) })
      const data = await response.json()
      if (!response.ok || !data.ok || typeof data.redirectUrl !== 'string') {
        if (response.status !== 400) setSession({ kind: 'error' })
        setMessage(response.status === 400 && typeof data.error === 'string' ? data.error : 'Could not start checkout. Please contact us before trying again.')
        return
      }
      window.location.assign(ziinaUrl(data.redirectUrl).href)
      handedOff = true
    } catch { setSession({ kind: 'error' }); setMessage('Could not start checkout. Please contact us before trying again.') }
    finally { if (!handedOff) { checkoutInFlight.current = false; setBusy(false) } }
  }

  const resume = async () => {
    if (checkoutInFlight.current || session?.kind !== 'resumable') return
    checkoutInFlight.current = true; setBusy(true); setMessage('')
    let handedOff = false
    try {
      const response = await fetch('/api/strategy-live/resume', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      if (response.status === 409) {
        const updated = await loadStrategyLiveSession()
        if (updated.kind === 'error' || updated.kind === 'new') {
          setSession({ kind: 'error' })
          setMessage('We couldn’t verify your payment. Please contact us before trying to pay again.')
        } else setSession(updated)
        return
      }
      const data = await response.json()
      if (!response.ok || !data.ok) throw new Error('resume unavailable')
      window.location.assign(ziinaUrl(data.redirectUrl).href)
      handedOff = true
    } catch { setSession({ kind: 'error' }); setMessage('Could not reopen your payment. Please contact us before trying again.') }
    finally { if (!handedOff) { checkoutInFlight.current = false; setBusy(false) } }
  }

  return <div className="mx-2 flex-1 overflow-y-auto rounded-[20px] border border-black/[0.06] bg-white p-6 sm:mx-5 sm:p-10">
    {session?.kind === 'paid' ? <div>
      <h3 className="font-display text-2xl text-ink">Your payment is confirmed</h3>
      <p className="mt-3 text-sm text-ink-soft">Copy your booking reference and enter it in the Google booking form. Keep it in case you need help.</p>
      <p className="mt-2 break-all font-mono text-sm text-ink">{session.reference}</p>
      <button type="button" className="mt-3 rounded-full bg-brand px-5 py-2 text-sm font-semibold" onClick={() => { void navigator.clipboard?.writeText(session.reference).then(() => setCopied(true)).catch(() => setCopied(false)) }}>{copied ? 'Copied' : 'Copy reference'}</button>
      <p className="mt-4 text-sm text-ink-soft">Please choose a time at least 48 hours from now. In the meantime, we’ll review what you’ve shared about your business so we can make our time together as focused and valuable as possible. Complete the Google form to confirm your appointment.</p>
      {!showCalendar ? <button type="button" onClick={() => setShowCalendar(true)} className="mt-4 rounded-full bg-brand px-5 py-2 text-sm font-semibold">Choose a time</button> : <iframe src={session.calendar} title="Book your strategic consultation" className="mt-4 h-[500px] w-full rounded-xl border border-black/10" />}
    </div> : <div>
      {session?.kind === 'resumable' && <div className="grid max-w-lg gap-4">
        <p className="text-sm text-ink-soft">Your details are saved. Continue to Ziina to finish this payment.</p>
        <label className="grid gap-1 text-sm font-semibold">Name<input readOnly value={session.name} className="rounded-xl border border-black/20 bg-brand-50 px-3 py-2 font-normal" /></label>
        <label className="grid gap-1 text-sm font-semibold">WhatsApp number<input readOnly value={session.phone} className="rounded-xl border border-black/20 bg-brand-50 px-3 py-2 font-normal" /></label>
        <button type="button" onClick={() => void resume()} disabled={busy} className="w-fit rounded-full bg-brand px-5 py-3 text-sm font-semibold disabled:opacity-50">Continue</button>
        <p className="text-sm text-ink-soft">Need to change your details? Contact us on WhatsApp.</p>
      </div>}
      {session?.kind === 'pending' && <p className="text-sm text-ink-soft">Your payment hasn’t been confirmed yet. You can reopen this page in the same browser to check again, or contact us before paying again.</p>}
      {session?.kind === 'needs_review' && <p className="text-sm text-ink-soft">This payment needs a review. Please contact us before paying again.</p>}
      {!returned && session?.kind === 'new' && <form onSubmit={checkout} className="grid max-w-lg gap-4">
        <div>
          <h3 className="font-display text-2xl text-ink">Let’s get to know your business</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">A little context helps us prepare for a conversation that’s focused on what matters to you. A few sentences are plenty.</p>
        </div>
        <label className="grid gap-1 text-sm font-semibold">Your name<input required maxLength={120} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl border border-black/20 px-3 py-2 font-normal" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">WhatsApp country / region<select required value={phoneCountry} onChange={(e) => setPhoneCountry(e.target.value)} className="w-full rounded-xl border border-black/20 bg-white px-3 py-2 font-normal"><option value="">Select a country</option>{strategyPhoneCountries.map((country) => <option key={country.code} value={country.code}>{country.name} (+{country.callingCode})</option>)}</select></label>
          <label className="grid gap-1 text-sm font-semibold">WhatsApp number<input required type="tel" inputMode="tel" autoComplete="tel" maxLength={64} placeholder="Enter your number" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-black/20 px-3 py-2 font-normal" /></label>
        </div>
        <label className="grid gap-1 text-sm font-semibold">Business or project name<input required maxLength={120} autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="rounded-xl border border-black/20 px-3 py-2 font-normal" /></label>
        <label className="grid gap-1 text-sm font-semibold">What does your business do?<textarea required maxLength={600} rows={3} value={businessOverview} onChange={(e) => setBusinessOverview(e.target.value)} placeholder="Tell us briefly about your business and who you serve." className="rounded-xl border border-black/20 px-3 py-2 font-normal" /></label>
        <label className="grid gap-1 text-sm font-semibold">What would you like to focus on together?<textarea required maxLength={1000} rows={3} value={consultationFocus} onChange={(e) => setConsultationFocus(e.target.value)} placeholder="Share a challenge, opportunity or goal you’d like to explore." className="rounded-xl border border-black/20 px-3 py-2 font-normal" /></label>
        <p className="text-sm text-ink-soft">Your details will be shared with our team to prepare for your consultation. Please don’t include passwords, card details or sensitive personal information.</p>
        <button type="submit" disabled={busy} className="w-fit rounded-full bg-brand px-5 py-3 text-sm font-semibold disabled:opacity-50">Continue</button>
        <p className="text-sm text-ink-soft">Next, you’ll be taken to Ziina for secure payment before choosing a time.</p>
      </form>}
    </div>}
    {message && <p role="alert" className="mt-4 text-sm text-red-700">{message}</p>}
    <div className="mt-5 text-sm text-ink-soft">
      <a href={site.contact.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-black/20 px-4 py-2 font-semibold text-glass">Having trouble? Contact us on WhatsApp</a>
      <p className="mt-2">Please don’t send card details. If you have a booking reference, you can share it privately with the team.</p>
    </div>
    {(busy || !session) && <p aria-live="polite" className="mt-4 text-sm text-ink-soft">Checking…</p>}
  </div>
}
