'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createStrategyBriefNotifier } = require('../server/strategy-notification.cjs')
const env = { MAIL_HOST: 'smtp.example.test', MAIL_PORT: '465', MAIL_SECURE: 'true', MAIL_USER: 'sender', MAIL_PASS: 'secret', MAIL_FROM: 'sender@example.test' }
const brief = { booking_reference: '0123456789abcdef0123456789abcdef', customer_name: 'Sample', whatsapp_e164: '+971501234567', business_name: 'Example Co', business_overview: 'We help shops.', consultation_focus: 'Improve operations.' }

test('sends a team-only brief over implicit TLS and does not claim payment is confirmed', async () => {
  let sent, config, closed = false
  const notify = createStrategyBriefNotifier(env, { makeClient: async (options) => { config = options; return { sendAsync: async (message) => { sent = message }, smtp: { close: () => { closed = true } } } } })
  assert.equal(await notify(brief), true)
  assert.equal(config.ssl.servername, 'smtp.example.test'); assert.equal(config.port, 465)
  assert.equal(sent.to, 'support@clauseandcode.com'); assert.equal(sent.from, 'sender@example.test')
  assert.match(sent.subject, /payment not confirmed/i); assert.match(sent.text, /payment and appointment are NOT confirmed/i)
  for (const value of Object.values(brief)) assert.ok(sent.text.includes(value))
  assert.doesNotMatch(sent.text, /secret/); assert.equal(closed, true)
})
test('missing TLS or SMTP settings and send failures are safe and never include secrets in logs', async () => {
  const errors = [], oldError = console.error; console.error = (...args) => errors.push(args.join(' '))
  try {
    let created = false, closed = false
    const makeClient = async () => { created = true; return { sendAsync: async () => { throw Error('secret customer data') }, smtp: { close: () => { closed = true } } } }
    assert.equal(await createStrategyBriefNotifier({ ...env, MAIL_SECURE: 'false' }, { makeClient })(brief), false)
    assert.equal(created, false)
    assert.equal(await createStrategyBriefNotifier(env, { makeClient })(brief), false)
    assert.equal(closed, true); assert.equal(errors.length, 2)
    assert.doesNotMatch(errors.join(' '), /secret|Sample|Example Co|\+971/)
  } finally { console.error = oldError }
})

test('a stuck SMTP operation is bounded and closes its connection', async () => {
  let closed = false
  const oldError = console.error; console.error = () => {}
  try {
    const notify = createStrategyBriefNotifier(env, { timeoutMs: 15, makeClient: async () => ({ sendAsync: () => new Promise(() => {}), smtp: { close: () => { closed = true } } }) })
    assert.equal(await notify(brief), false); assert.equal(closed, true)
  } finally { console.error = oldError }
})
