import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

import {
  addDecimalStrings,
  normalizeDecimalString,
  parseDecimal,
} from '../lib/format.js'
import {
  clientInfoFromQuery,
  createBalanceHandler,
  projectAccountBalance,
  projectApiBalance,
  readBalance,
} from '../index.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

// Decimal validation, normalization, and exact addition.
assert.deepEqual(parseDecimal('0E-16'), { sign: 0, coeff: 0n, scale: 0 })
assert.equal(normalizeDecimalString('5.0000000000000000'), '5')
assert.equal(normalizeDecimalString('.5'), '0.5')
assert.equal(normalizeDecimalString('1e3'), '1000')
assert.equal(normalizeDecimalString('1e-3'), '0.001')
assert.equal(normalizeDecimalString('-0.00'), '0')
assert.equal(normalizeDecimalString('NaN'), null)
assert.equal(normalizeDecimalString('Infinity'), null)
assert.equal(normalizeDecimalString(''), null)
assert.equal(addDecimalStrings(['0.1', '0.2']), '0.3')
assert.equal(addDecimalStrings(['10.00', '2.5000']), '12.5')
assert.equal(addDecimalStrings(['0E-16', '0.00']), '0')
assert.equal(addDecimalStrings(['-0.1', '0.1']), '0')

const apiPayload = {
  is_available: true,
  balance_infos: [
    { currency: 'CNY', total_balance: '12.34', granted_balance: '2.00', topped_up_balance: '10.34' },
  ],
}
const apiSnapshot = projectApiBalance(apiPayload, 1700000000000)
assert.deepEqual(apiSnapshot, {
  ok: true,
  source: 'api-key',
  fetchedAt: 1700000000000,
  isAvailable: true,
  wallets: [{ currency: 'CNY', total: '12.34', granted: '2', toppedUp: '10.34' }],
})
assert.equal(projectApiBalance({ is_available: true, balance_infos: [] }).reason, 'empty')
assert.equal(projectApiBalance({ is_available: true, balance_infos: [{ currency: 'CNY' }] }).reason, 'invalid-response')
assert.equal(projectApiBalance(null).reason, 'invalid-response')
assert.equal(projectApiBalance({
  is_available: false,
  balance_infos: [{ currency: 'USD', total_balance: '0.001', granted_balance: '0E-16', topped_up_balance: '0.001' }],
}).isAvailable, false)

const accountDetail = {
  status: 'ready',
  value: [
    { currency: 'CNY', balance: '10.00' },
    { currency: 'USD', balance: '0.20' },
  ],
  bonusWallets: [{ currency: 'CNY', balance: '2.5' }],
}
assert.deepEqual(projectAccountBalance(accountDetail, 123), {
  ok: true,
  source: 'account',
  fetchedAt: 123,
  wallets: [
    { currency: 'CNY', total: '12.5', toppedUp: '10', granted: '2.5' },
    { currency: 'USD', total: '0.2', toppedUp: '0.2', granted: '0' },
  ],
})
assert.equal(projectAccountBalance({ status: 'failed' }).reason, 'account-unavailable')
assert.equal(projectAccountBalance({ status: 'ready', value: [], bonusWallets: [] }).reason, 'empty')

const queryUrl = new URL('http://127.0.0.1:2489/api/deepseek-balance?locale=zh&tz=-28800')
assert.deepEqual(clientInfoFromQuery(queryUrl), { locale: 'zh', timezoneOffsetSeconds: -28800 })
assert.deepEqual(clientInfoFromQuery(new URL('http://127.0.0.1:2489/api/deepseek-balance?locale=bad%20locale&tz=nope')), {
  locale: 'en', timezoneOffsetSeconds: 0,
})

function fakeFetchReturning(status, body, seen) {
  return async (endpoint, options) => {
    if (seen !== undefined) seen.push({ endpoint, options })
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    })
  }
}

async function withFetch(implementation, action) {
  const original = globalThis.fetch
  globalThis.fetch = implementation
  try {
    return await action()
  } finally {
    globalThis.fetch = original
  }
}

{
  const seen = []
  let authRequest
  const ctx = {
    get(name) {
      if (name === 'deepseekAuth') {
        return {
          async authorize(request, signal) {
            authRequest = request
            assert.equal(signal instanceof AbortSignal, true)
            return {
              kind: 'api-key', endpoint: 'https://api.deepseek.com/user/balance',
              headers: { Authorization: 'Bearer test-token' },
            }
          },
        }
      }
      return undefined
    },
  }
  const result = await withFetch(fakeFetchReturning(200, apiPayload, seen), () => readBalance(ctx, {
    locale: 'zh', timezoneOffsetSeconds: 28800,
  }))
  assert.equal(result.ok, true)
  assert.equal(result.source, 'api-key')
  assert.deepEqual(authRequest, {
    consumer: 'deepseek-balance', accepts: ['api-key'], billing: 'api-key', destination: { path: '/user/balance' },
  })
  assert.equal(seen[0].endpoint, 'https://api.deepseek.com/user/balance')
  assert.equal(seen[0].options.method, 'GET')
  assert.equal(seen[0].options.headers.Authorization, 'Bearer test-token')
  assert.equal(seen[0].options.headers.Accept, 'application/json')
  assert.equal(seen[0].options.redirect, 'error')
  assert.equal(seen[0].options.signal instanceof AbortSignal, true)
}

{
  const ctx = {
    get(name) {
      if (name === 'deepseekAuth') return { async authorize() { return undefined } }
      return undefined
    },
  }
  assert.equal((await readBalance(ctx, { locale: 'en', timezoneOffsetSeconds: 0 })).reason, 'missing-credential')
}

{
  const ctx = {
    get(name) {
      if (name === 'deepseekAccount') {
        return {
          async getState() { return { status: 'credential-stored' } },
          async getBalance(_meta) { return accountDetail },
        }
      }
      return undefined
    },
  }
  const result = await readBalance(ctx, { locale: 'zh', timezoneOffsetSeconds: 28800 })
  assert.equal(result.ok, true)
  assert.equal(result.source, 'account')
  assert.equal(result.wallets[0].total, '12.5')
}

{
  const ctx = {
    get(name) {
      if (name === 'deepseekAuth') {
        return {
          async authorize() {
            return { kind: 'api-key', endpoint: 'https://api.deepseek.com/user/balance', headers: { Authorization: 'Bearer bad' } }
          },
        }
      }
      if (name === 'deepseekAccount') {
        return {
          async getState() { return { status: 'credential-stored' } },
          async getBalance() { return accountDetail },
        }
      }
      return undefined
    },
  }
  const result = await withFetch(fakeFetchReturning(401, { error: 'bad key' }), () => readBalance(ctx, {
    locale: 'en', timezoneOffsetSeconds: 0,
  }))
  assert.equal(result.ok, true)
  assert.equal(result.source, 'account')
}

for (const [status, reason] of [[401, 'invalid-credential'], [429, 'rate-limited'], [500, 'server'], [404, 'invalid-response']]) {
  const ctx = {
    get(name) {
      return name === 'deepseekAuth' ? {
        async authorize() {
          return { kind: 'api-key', endpoint: 'https://api.deepseek.com/user/balance', headers: { Authorization: 'Bearer bad' } }
        },
      } : undefined
    },
  }
  const result = await withFetch(fakeFetchReturning(status, { error: 'x' }), () => readBalance(ctx, {
    locale: 'en', timezoneOffsetSeconds: 0,
  }))
  assert.equal(result.reason, reason, `HTTP ${status}`)
}

{
  const ctx = {
    get(name) {
      return name === 'deepseekAuth' ? {
        async authorize() { throw Object.assign(new Error('bad key'), { code: 'INVALID_CREDENTIAL' }) },
      } : undefined
    },
  }
  assert.equal((await readBalance(ctx, { locale: 'en', timezoneOffsetSeconds: 0 })).reason, 'invalid-credential')
}

{
  const ctx = {
    get(name) {
      if (name === 'deepseekAuth') return { async authorize() { return undefined } }
      if (name === 'deepseekAccount') {
        return {
          async getState() { return { status: 'credential-stored' } },
          async getBalance() { return { status: 'failed' } },
        }
      }
      return undefined
    },
  }
  assert.equal((await readBalance(ctx, { locale: 'en', timezoneOffsetSeconds: 0 })).reason, 'account-unavailable')
}

{
  const ctx = {
    get(name) {
      return name === 'deepseekAuth' ? {
        async authorize() {
          return { kind: 'api-key', endpoint: 'https://api.deepseek.com/user/balance', headers: { Authorization: 'Bearer x' } }
        },
      } : undefined
    },
  }
  const result = await withFetch(async () => { throw new TypeError('fetch failed') }, () => readBalance(ctx, {
    locale: 'en', timezoneOffsetSeconds: 0,
  }))
  assert.equal(result.reason, 'network')
  const invalid = await withFetch(fakeFetchReturning(200, 'not json'), () => readBalance(ctx, {
    locale: 'en', timezoneOffsetSeconds: 0,
  }))
  assert.equal(invalid.reason, 'invalid-response')
}

{
  const ctx = {
    get(name) {
      if (name === 'deepseekAuth') {
        return {
          async authorize() {
            return { kind: 'api-key', endpoint: 'https://api.deepseek.com/user/balance', headers: { Authorization: 'Bearer x' } }
          },
        }
      }
      return undefined
    },
  }
  const handler = createBalanceHandler(ctx)
  const response = await withFetch(fakeFetchReturning(200, apiPayload), () => handler(new Request(
    'http://127.0.0.1:2489/api/deepseek-balance?locale=zh&tz=28800', { method: 'GET' },
  )))
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  const body = await response.json()
  assert.equal(body.ok, true)
  assert.equal(body.wallets[0].currency, 'CNY')
  const wrongMethod = await handler(new Request('http://127.0.0.1:2489/api/deepseek-balance', { method: 'POST' }))
  assert.equal(wrongMethod.status, 405)
}

// Load the actual Client factory in a VM to verify its dictionaries and formatter.
let source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
source = source.replace('return {\n      inject:', 'globalThis.__dsbTest = { formatMoney, formatUpdatedAt, EN, ZH, ERROR_KEYS, normalizeReason };\n    return {\n      inject:')
assert.notEqual(source, fs.readFileSync(path.join(root, 'client.js'), 'utf8'))
let clientFactory
const vmContext = {
  window: { __ModuleLoader__: { load(definition) { clientFactory = definition.factory } } },
  document: {
    head: { appendChild() {} },
    createElement() { return { dataset: {}, textContent: '', remove() {} } },
  },
  URL,
  Intl,
  Date,
  AbortController,
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  Node: class Node {},
  console,
}
vmContext.globalThis = vmContext
vm.runInNewContext(source, vmContext, { filename: 'client.js' })
const reactStub = {
  createElement() { return null },
  useId() { return ':r1:' },
  useState() {}, useRef() {}, useCallback() {}, useEffect() {}, useLayoutEffect() {},
}
const plugin = clientFactory((name) => name === 'react' ? reactStub : { createPortal() { return null } })
assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale'])
const internals = vmContext.__dsbTest
assert.deepEqual(Object.keys(internals.EN).sort(), Object.keys(internals.ZH).sort())
assert.deepEqual(Object.keys(internals.EN).sort(), Object.keys(internals.ZH).sort())
for (const key of Object.keys(internals.ERROR_KEYS)) {
  assert.equal(typeof internals.ERROR_KEYS[key], 'string')
  assert.equal(typeof internals.EN[internals.ERROR_KEYS[key]], 'string', `EN ${key}`)
  assert.equal(typeof internals.ZH[internals.ERROR_KEYS[key]], 'string', `ZH ${key}`)
}
const usedKeys = [...source.matchAll(/\bt\('([^']+)'/g)].map((match) => match[1])
for (const key of usedKeys) {
  assert.equal(typeof internals.EN[key], 'string', `EN missing t key ${key}`)
  assert.equal(typeof internals.ZH[key], 'string', `ZH missing t key ${key}`)
}
for (const key of ['pillWithLowValue', 'staleSuffix', 'staleWarning', 'balanceRefreshedStatus', 'refreshFailedStatus']) {
  assert.equal(typeof internals.EN[key], 'string', `EN missing new key ${key}`)
  assert.equal(typeof internals.ZH[key], 'string', `ZH missing new key ${key}`)
}
assert.equal('staleError' in internals.EN, false)
assert.equal('refreshing' in internals.EN, false)
assert.equal(source.includes("'aria-disabled': state.refreshing ? true : undefined"), true)
assert.equal(source.includes('disabled: state.refreshing'), false)
assert.equal(source.includes("'aria-label': t('refresh')"), true)
const formatCases = [
  ['12.34', 'CNY', '¥12.34'],
  ['0', 'CNY', '¥0.00'],
  ['-0.00', 'USD', '$0.00'],
  ['0.009', 'CNY', '<¥0.01'],
  ['0.019', 'CNY', '¥0.01'],
  ['1234.5678', 'USD', '$1,234.56'],
  ['-0.014', 'CNY', '-¥0.01'],
  ['-0.015', 'CNY', '-¥0.02'],
  ['-1.005', 'USD', '-$1.01'],
  ['0E-16', 'CNY', '¥0.00'],
  ['5.0000000000000000', 'USD', '$5.00'],
  ['1e3', 'CNY', '¥1,000.00'],
  ['bogus', 'CNY', '—'],
]
for (const [amount, currency, expected] of formatCases) {
  assert.equal(internals.formatMoney(amount, currency), expected, `${amount} ${currency}`)
}
assert.equal(internals.formatUpdatedAt(0, 'en', (key, params) => `${key}:${params.time}`).startsWith('updatedAt:'), true)
assert.match(internals.formatUpdatedAt(0, 'en', (key, params) => params.time), /\d{2}:\d{2}:\d{2}/)
assert.equal(internals.normalizeReason('wat'), 'unexpected')
assert.equal(internals.normalizeReason('network'), 'network')

// Registration smoke check against a fake Client context.
const registrations = { locales: [], slots: [] }
const clientContext = {
  effect(callback) { const dispose = callback(); assert.equal(typeof dispose, 'function'); return dispose },
  locale: {
    register(ns, locale, dict) {
      registrations.locales.push({ ns, locale, dict })
      return () => {}
    },
  },
  slots: {
    inject(name, callback) {
      assert.equal(name, 'conversation.composer.dock')
      return callback()
    },
    register(options, component) {
      registrations.slots.push({ options, component })
      return () => {}
    },
  },
}
vmContext.document = {
  head: { appendChild(node) { assert.equal(node.dataset.dshPlugin, 'deepseek-balance'); assert.equal(typeof node.textContent, 'string') } },
  createElement() { return { dataset: {}, textContent: '', remove() {} } },
}
plugin.apply(clientContext, {})
assert.deepEqual(registrations.locales.map((entry) => entry.locale), ['en', 'zh'])
assert.equal(registrations.slots.length, 1)
assert.deepEqual(JSON.parse(JSON.stringify(registrations.slots[0].options)), {
  name: 'conversation.composer.dock', id: 'deepseek-balance', order: 2, locale: 'deepseekBalance',
})
assert.equal(typeof registrations.slots[0].component, 'function')

console.log('All DeepSeek balance checks passed.')
