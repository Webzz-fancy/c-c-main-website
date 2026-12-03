import { getCountries, getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min'

// Use the phone library's region metadata instead of guessing which countries
// keep or drop a leading zero. Country names fall back to region codes in older
// browsers without Intl.DisplayNames.
const regionNames = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null
export const strategyPhoneCountries = getCountries().map((code) => ({
  code,
  name: regionNames?.of(code) || code,
  callingCode: getCountryCallingCode(code),
})).sort((a, b) => a.name.localeCompare(b.name))

export function normalizeStrategyPhone(value: string, country: string): string | null {
  if (!isSupportedCountry(country) || !value.trim() || value.length > 64) return null
  try {
    const number = parsePhoneNumberFromString(value.trim(), { defaultCountry: country as CountryCode, extract: false })
    // Do not silently discard extensions or accept obviously incomplete
    // numbers. This cannot establish that the number has WhatsApp.
    if (!number || number.ext || !number.isPossible() || !/^\+[1-9]\d{6,14}$/.test(number.number)) return null
    return number.number
  } catch { return null }
}
