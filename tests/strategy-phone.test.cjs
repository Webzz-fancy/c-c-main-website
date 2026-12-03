'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const Module = require('node:module')
const esbuild = require('esbuild')
const built = esbuild.buildSync({ entryPoints: [path.join(__dirname, '../src/lib/strategyPhone.ts')], bundle: true, platform: 'node', format: 'cjs', write: false })
const loaded = new Module(path.join(__dirname, 'strategy-phone-bundle.cjs'), module)
loaded.filename = path.join(__dirname, 'strategy-phone-bundle.cjs'); loaded.paths = module.paths
loaded._compile(built.outputFiles[0].text, loaded.filename)
const { normalizeStrategyPhone, strategyPhoneCountries } = loaded.exports

test('national, international and shared-code numbers become E.164 without losing significant zeros', () => {
  for (const [input, country, expected] of [
    ['050 123 4567', 'AE', '+971501234567'],
    ['0333 1234567', 'PK', '+923331234567'],
    ['020 7946 0000', 'GB', '+442079460000'],
    ['+44 20 7946 0000', 'GB', '+442079460000'],
    ['(202) 555-0123', 'US', '+12025550123'],
    ['06 6982', 'IT', '+39066982'],
  ]) assert.equal(normalizeStrategyPhone(input, country), expected, `${input} ${country}`)
})
test('incomplete, invalid, unselected, excessively long and extended numbers fail without a request', () => {
  for (const [input, country] of [['123', 'AE'], ['0501234567', ''], ['0501234567', 'ZZ'], ['abc +971501234567', 'AE'], ['+971501234567 ext 5', 'AE'], ['1'.repeat(65), 'AE']]) assert.equal(normalizeStrategyPhone(input, country), null)
  assert.ok(strategyPhoneCountries.length > 200)
  assert.ok(strategyPhoneCountries.some((c) => c.code === 'AE' && c.callingCode === '971'))
  assert.ok(strategyPhoneCountries.some((c) => c.code === 'PK' && c.callingCode === '92'))
})
