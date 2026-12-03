import { useEffect, useId, useRef, useState } from 'react'
import { strategyPhoneCountries } from '../lib/strategyPhone'

type Country = (typeof strategyPhoneCountries)[number]

export default function StrategyCountryPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const inputId = `${id}-country`
  const listId = `${id}-countries`
  const selected = strategyPhoneCountries.find((country) => country.code === value)
  const search = query.trim().toLowerCase()
  const digits = search.replace(/^\+/, '')
  const matches = strategyPhoneCountries.filter((country) => !search || country.name.toLowerCase().includes(search) || country.code.toLowerCase() === search || (/^\+?\d+$/.test(search) && country.callingCode.startsWith(digits)))
  const active = matches[activeIndex]

  useEffect(() => {
    if (!open || !active) return
    const list = listRef.current
    const option = list?.querySelector<HTMLElement>(`[data-country-code="${active.code}"]`)
    if (!list || !option) return
    // Scroll only the options, not the containing booking form or page.
    const top = option.offsetTop
    if (top < list.scrollTop) list.scrollTop = top
    else if (top + option.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + option.offsetHeight - list.clientHeight
  }, [open, active])

  const choose = (country: Country) => {
    onChange(country.code)
    setQuery('')
    setOpen(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      event.stopPropagation() // Escape closes this list before the booking popup.
      setOpen(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) { setQuery(''); setActiveIndex(0); setOpen(true); return }
      if (matches.length) setActiveIndex((index) => event.key === 'ArrowDown' ? Math.min(index + 1, matches.length - 1) : Math.max(index - 1, 0))
    } else if (event.key === 'Enter' && open) {
      event.preventDefault() // Never submit the payment form while choosing.
      if (active) choose(active)
    }
  }

  return <div className="grid gap-1 text-sm font-semibold">
    <label htmlFor={inputId}>WhatsApp country / region</label>
    <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false) }}>
      <div className="relative flex items-center rounded-xl border border-black/20 bg-white transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
        <input
          ref={inputRef}
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && active ? `${listId}-${active.code}` : undefined}
          aria-required="true"
          autoComplete="off"
          maxLength={80}
          placeholder="Search country or code"
          value={open ? query : selected ? `${selected.name} (+${selected.callingCode})` : ''}
          onFocus={() => { setQuery(''); setActiveIndex(0); setOpen(true) }}
          onClick={() => { if (!open) { setQuery(''); setActiveIndex(0); setOpen(true) } }}
          onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); if (value) onChange(''); setOpen(true) }}
          onKeyDown={handleKeyDown}
          className="min-w-0 flex-1 rounded-xl bg-transparent py-2 pl-3 pr-9 font-normal text-ink outline-none placeholder:text-ink-muted"
        />
        <button type="button" tabIndex={-1} aria-label={open ? 'Close country list' : 'Open country list'} onMouseDown={(event) => event.preventDefault()} onClick={() => { if (open) setOpen(false); else { setQuery(''); setActiveIndex(0); setOpen(true); inputRef.current?.focus() } }} className="absolute right-1 grid h-9 w-9 place-items-center rounded-lg text-ink-muted hover:bg-brand-50 hover:text-ink">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`}><path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {open && <div className="absolute left-0 right-0 z-30 mt-2 overflow-hidden rounded-xl border border-black/10 bg-white shadow-capsule">
        <div ref={listRef} id={listId} role="listbox" aria-label="WhatsApp countries and calling codes" className="relative max-h-56 overflow-y-auto overscroll-contain p-1">
          {matches.map((country, index) => <div
            key={country.code}
            id={`${listId}-${country.code}`}
            data-country-code={country.code}
            role="option"
            aria-selected={value === country.code}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActiveIndex(index)}
            onClick={() => choose(country)}
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 font-normal ${index === activeIndex ? 'bg-brand-50 text-ink' : 'text-ink-soft hover:bg-brand-50'}`}
          ><span>{country.name}</span><span className="shrink-0 text-xs font-medium text-ink-muted">+{country.callingCode}</span></div>)}
        </div>
        {!matches.length && <p role="status" className="px-4 pb-4 pt-3 font-normal text-ink-muted">No countries found. Try a name or calling code.</p>}
      </div>}
    </div>
  </div>
}
