// Host half of the DeepSeek balance bundle.
// Keeps credentials on the Host and exposes one read-only, owner-authenticated
// balance route to the matching Client module.

import { addDecimalStrings, normalizeDecimalString } from './lib/format.js'

/** Owner-only exact Fetch route consumed by the matching Client module. */
export const ROUTE_PATH = '/api/deepseek-balance'

const REQUEST_TIMEOUT_MS = 15_000
const CLIENT_VERSION = '1.0.0'
const CURRENCY = /^[A-Z]{3}$/
const LOCALE = /^[A-Za-z0-9_-]{1,35}$/
const MAX_QUERY_NUMBER = 86_400

/** The Host only needs Connection to register its own browser route. */
export const inject = ['connection']

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function failure(reason) {
  return { ok: false, reason }
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    },
  })
}

function optionalDecimal(value) {
  if (value === undefined || value === null) return null
  return normalizeDecimalString(value)
}

function normalizeApiWallet(raw) {
  if (!isRecord(raw)) return null
  if (typeof raw.currency !== 'string' || !CURRENCY.test(raw.currency)) return null
  const total = normalizeDecimalString(raw.total_balance)
  if (total === null) return null
  const granted = optionalDecimal(raw.granted_balance)
  if (raw.granted_balance !== undefined && raw.granted_balance !== null && granted === null) return null
  const toppedUp = optionalDecimal(raw.topped_up_balance)
  if (raw.topped_up_balance !== undefined && raw.topped_up_balance !== null && toppedUp === null) return null
  return { currency: raw.currency, total, granted, toppedUp }
}

/**
 * Validate and project the official DeepSeek API /user/balance response.
 * The projection keeps only displayable wallet strings and availability.
 * @param {unknown} payload - decoded HTTP response body.
 * @param {number} [fetchedAt] - epoch milliseconds for this reading.
 * @returns {object} a successful snapshot or a failure reason.
 */
export function projectApiBalance(payload, fetchedAt = Date.now()) {
  if (!isRecord(payload) || typeof payload.is_available !== 'boolean' || !Array.isArray(payload.balance_infos)) {
    return failure('invalid-response')
  }
  const wallets = []
  for (const raw of payload.balance_infos) {
    const wallet = normalizeApiWallet(raw)
    if (wallet === null) return failure('invalid-response')
    wallets.push(wallet)
  }
  if (wallets.length === 0) return failure('empty')
  return {
    ok: true,
    source: 'api-key',
    fetchedAt,
    isAvailable: payload.is_available,
    wallets,
  }
}

/**
 * Validate and project the sanitized result returned by the DeepSeek account
 * service. Recharge wallets become top-up credit and bonus wallets become
 * granted credit; totals are added exactly per currency.
 * @param {unknown} detail - AccountDetails['balance'] returned by getBalance.
 * @param {number} [fetchedAt] - epoch milliseconds for this reading.
 * @returns {object} a successful snapshot or a failure reason.
 */
export function projectAccountBalance(detail, fetchedAt = Date.now()) {
  if (!isRecord(detail) || detail.status !== 'ready') return failure('account-unavailable')
  if (!Array.isArray(detail.value) || !Array.isArray(detail.bonusWallets)) return failure('invalid-response')
  const groups = new Map()
  const addWallet = (raw, key) => {
    if (!isRecord(raw) || typeof raw.currency !== 'string' || !CURRENCY.test(raw.currency)) return false
    const amount = normalizeDecimalString(raw.balance)
    if (amount === null) return false
    let group = groups.get(raw.currency)
    if (group === undefined) {
      group = { toppedUp: [], granted: [] }
      groups.set(raw.currency, group)
    }
    group[key].push(amount)
    return true
  }
  for (const wallet of detail.value) if (!addWallet(wallet, 'toppedUp')) return failure('invalid-response')
  for (const wallet of detail.bonusWallets) if (!addWallet(wallet, 'granted')) return failure('invalid-response')
  if (groups.size === 0) return failure('empty')
  const wallets = []
  for (const [currency, group] of groups) {
    const toppedUp = addDecimalStrings(group.toppedUp.length === 0 ? ['0'] : group.toppedUp)
    const granted = addDecimalStrings(group.granted.length === 0 ? ['0'] : group.granted)
    wallets.push({
      currency,
      total: addDecimalStrings([toppedUp, granted]),
      toppedUp,
      granted,
    })
  }
  return { ok: true, source: 'account', fetchedAt, wallets }
}

/**
 * Read the two client metadata fields that affect an account balance request.
 * @param {URL} url - incoming route URL.
 * @returns {{locale: string, timezoneOffsetSeconds: number}}
 */
export function clientInfoFromQuery(url) {
  const rawLocale = url.searchParams.get('locale')
  const locale = rawLocale !== null && LOCALE.test(rawLocale) ? rawLocale : 'en'
  const rawOffset = Number(url.searchParams.get('tz'))
  const timezoneOffsetSeconds = Number.isInteger(rawOffset) && Math.abs(rawOffset) <= MAX_QUERY_NUMBER ? rawOffset : 0
  return { locale, timezoneOffsetSeconds }
}

function authFailureReason(error) {
  const code = isRecord(error) && typeof error.code === 'string' ? error.code : ''
  if (code === 'INVALID_CREDENTIAL' || code === 'UNRESOLVED_CONNECTION') return 'invalid-credential'
  return 'unexpected'
}

function createDeadline(parent, milliseconds) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, milliseconds)
  const forwardAbort = () => controller.abort()
  if (parent.aborted) forwardAbort()
  else parent.addEventListener('abort', forwardAbort, { once: true })
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    dispose() {
      clearTimeout(timer)
      parent.removeEventListener('abort', forwardAbort)
    },
  }
}

async function fetchApiBalance(authorization, deadline, callerSignal) {
  if (!isRecord(authorization) || typeof authorization.endpoint !== 'string' || !isRecord(authorization.headers)) {
    return failure('unexpected')
  }
  let response
  try {
    response = await fetch(authorization.endpoint, {
      method: 'GET',
      headers: { ...authorization.headers, Accept: 'application/json' },
      redirect: 'error',
      signal: deadline.signal,
    })
  } catch (_error) {
    if (deadline.timedOut() || callerSignal.aborted) return failure('timeout')
    return failure('network')
  }
  if (response.status === 401 || response.status === 403) return failure('invalid-credential')
  if (response.status === 429) return failure('rate-limited')
  if (response.status === 408) return failure('timeout')
  if (!response.ok) return failure(response.status >= 500 ? 'server' : 'invalid-response')
  let payload
  try {
    payload = await response.json()
  } catch (_error) {
    if (deadline.timedOut() || callerSignal.aborted) return failure('timeout')
    return failure('invalid-response')
  }
  return projectApiBalance(payload)
}

/**
 * Query one balance snapshot. Prefer the configured DeepSeek API key and fall
 * back to the signed-in account when the API-key path is unavailable.
 * @param {object} ctx - Host Cordis context with optional auth and account services.
 * @param {{locale: string, timezoneOffsetSeconds: number}} info - client metadata.
 * @param {AbortSignal} [callerSignal] - route/client cancellation.
 * @returns {Promise<object>} snapshot or classified failure reason.
 */
export async function readBalance(ctx, info, callerSignal = new AbortController().signal) {
  let apiReason = 'missing-credential'
  const auth = ctx.get('deepseekAuth')
  if (auth !== undefined && typeof auth.authorize === 'function') {
    const deadline = createDeadline(callerSignal, REQUEST_TIMEOUT_MS)
    try {
      let authorization
      try {
        authorization = await auth.authorize({
          consumer: 'deepseek-balance',
          accepts: ['api-key'],
          billing: 'api-key',
          destination: { path: '/user/balance' },
        }, deadline.signal)
      } catch (error) {
        if (deadline.timedOut() || callerSignal.aborted) return failure('timeout')
        apiReason = authFailureReason(error)
      }
      if (authorization !== undefined && authorization !== null) {
        const result = await fetchApiBalance(authorization, deadline, callerSignal)
        if (result.ok) return result
        apiReason = result.reason
      }
    } finally {
      deadline.dispose()
    }
  }
  if (callerSignal.aborted) return failure('timeout')

  const account = ctx.get('deepseekAccount')
  if (account !== undefined && typeof account.getState === 'function' && typeof account.getBalance === 'function') {
    let state
    try {
      state = await account.getState()
    } catch (_error) {
      return failure(apiReason === 'missing-credential' ? 'account-unavailable' : apiReason)
    }
    if (state?.status === 'credential-stored') {
      try {
        const detail = await account.getBalance({
          version: CLIENT_VERSION,
          locale: info.locale,
          timezoneOffsetSeconds: info.timezoneOffsetSeconds,
        })
        if (detail !== null && detail !== undefined) {
          const result = projectAccountBalance(detail)
          if (result.ok) return result
          if (apiReason === 'missing-credential') {
            return failure(result.reason === 'empty' ? 'empty' : 'account-unavailable')
          }
        }
      } catch (_error) {
        if (apiReason === 'missing-credential') return failure('account-unavailable')
      }
    }
  }
  return failure(apiReason)
}

/**
 * Create the authenticated HTTP route handler for this plugin instance.
 * @param {object} ctx - Host Cordis context.
 * @returns {(request: Request) => Promise<Response>}
 */
export function createBalanceHandler(ctx) {
  return async function handleBalanceRequest(request) {
    if (request.method !== 'GET') {
      return jsonResponse(failure('unexpected'), 405, { allow: 'GET' })
    }
    try {
      const info = clientInfoFromQuery(new URL(request.url))
      const result = await readBalance(ctx, info, request.signal)
      return jsonResponse(result)
    } catch (_error) {
      return jsonResponse(failure('unexpected'))
    }
  }
}

/**
 * Register the owner-authenticated balance route with the Connection service.
 * @param {object} ctx - Host Cordis context.
 */
export function apply(ctx) {
  const handler = createBalanceHandler(ctx)
  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: handler,
  }), 'deepseek-balance: balance route')
}
