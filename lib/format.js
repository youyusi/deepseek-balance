// Exact decimal helpers for validating wallet strings and adding wallet entries.
// The API uses decimal strings; avoid converting money to binary floating point.

const DECIMAL = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/
const MAX_TEXT_LENGTH = 160
const MAX_SCALE = 120

/**
 * Parse one finite decimal string into an integer coefficient and scale.
 * @param {unknown} text - decimal text such as "12.30" or "0E-16".
 * @returns {{sign: -1 | 0 | 1, coeff: bigint, scale: number} | null}
 */
export function parseDecimal(text) {
  if (typeof text !== 'string' || text.length > MAX_TEXT_LENGTH) return null
  const match = DECIMAL.exec(text)
  if (match === null) return null
  const sign = match[1] === '-' ? -1 : 1
  const integer = match[2] ?? ''
  const fraction = match[3] ?? match[4] ?? ''
  const exponent = match[5] === undefined ? 0 : Number(match[5])
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > MAX_SCALE) return null
  let scale = fraction.length - exponent
  if (Math.abs(scale) > MAX_SCALE) return null
  let coeff = BigInt(`${integer}${fraction}`.replace(/^0+/, '') || '0')
  if (coeff === 0n) return { sign: 0, coeff: 0n, scale: 0 }
  if (scale < 0) {
    coeff *= 10n ** BigInt(-scale)
    scale = 0
  }
  return { sign, coeff, scale }
}

/**
 * Render a parsed decimal as ordinary non-exponent text without insignificant zeros.
 * @param {{sign: -1 | 0 | 1, coeff: bigint, scale: number}} value - parsed decimal.
 * @returns {string} plain decimal text.
 */
export function decimalToString(value) {
  if (value.sign === 0 || value.coeff === 0n) return '0'
  let digits = value.coeff.toString()
  let result
  if (value.scale === 0) {
    result = digits
  } else {
    if (digits.length <= value.scale) digits = `${'0'.repeat(value.scale - digits.length + 1)}${digits}`
    const integer = digits.slice(0, -value.scale)
    const fraction = digits.slice(-value.scale).replace(/0+$/, '')
    result = fraction.length === 0 ? integer : `${integer}.${fraction}`
  }
  return value.sign < 0 ? `-${result}` : result
}

/**
 * Validate and normalize a decimal string. Returns null for malformed input.
 * @param {unknown} text - decimal text.
 * @returns {string | null}
 */
export function normalizeDecimalString(text) {
  const value = parseDecimal(text)
  return value === null ? null : decimalToString(value)
}

/**
 * Add decimal strings exactly and return a plain normalized decimal string.
 * @param {readonly string[]} values - valid decimal strings.
 * @returns {string}
 */
export function addDecimalStrings(values) {
  if (values.length === 0) return '0'
  const parsed = values.map((value) => {
    const item = parseDecimal(value)
    if (item === null) throw new TypeError('Invalid decimal string')
    return item
  })
  const scale = Math.max(...parsed.map((item) => item.scale))
  let total = 0n
  for (const item of parsed) {
    const signed = item.sign < 0 ? -item.coeff : item.coeff
    total += signed * 10n ** BigInt(scale - item.scale)
  }
  if (total === 0n) return '0'
  const negative = total < 0n
  return decimalToString({ sign: negative ? -1 : 1, coeff: negative ? -total : total, scale })
}
