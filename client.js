window.__ModuleLoader__.load({
  id: '@local/deepseek-balance',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement

    const NS = 'deepseekBalance'
    const ENDPOINT = 'api/deepseek-balance'
    const AUTO_REFRESH_MS = 60_000
    const FOCUS_REFRESH_MS = 15_000
    const REQUEST_TIMEOUT_MS = 20_000

    const ERROR_KEYS = {
      'missing-credential': 'errorMissing',
      'invalid-credential': 'errorInvalid',
      'rate-limited': 'errorRateLimit',
      'network': 'errorNetwork',
      'timeout': 'errorTimeout',
      'server': 'errorServer',
      'invalid-response': 'errorInvalidResponse',
      'empty': 'errorEmpty',
      'account-unavailable': 'errorAccountUnavailable',
      'unexpected': 'errorUnexpected',
    }

    const EN = {
      pillLoading: 'Balance loading…',
      pillWithValue: 'Balance {value}',
      pillWithLowValue: 'Low balance {value}',
      pillUnavailable: 'Balance unavailable',
      pillNotConfigured: 'Balance not configured',
      staleSuffix: ' · stale',
      pillAria: '{reading} — show balance details',
      title: 'DeepSeek balance',
      close: 'Close',
      source: 'Source',
      sourceApiKey: 'DeepSeek API key',
      sourceAccount: 'DeepSeek account',
      total: 'Total balance',
      toppedUp: 'Top-up balance',
      granted: 'Granted credit',
      loadingTitle: 'Loading balance…',
      insufficient: 'Balance is insufficient. DeepSeek API calls may fail.',
      refresh: 'Refresh balance',
      updatedAt: 'Updated {time}',
      retry: 'Try again',
      staleWarning: '{message} Showing the last known balance.',
      balanceRefreshedStatus: 'Balance refreshed: {value}',
      refreshFailedStatus: 'Refresh failed: {message}',
      hintMissing: 'Add a DeepSeek API key in settings or sign in to your DeepSeek account, then try again.',
      problemTitle: 'Balance unavailable',
      errorMissing: 'No DeepSeek API key or signed-in account is available.',
      errorInvalid: 'The DeepSeek API key is invalid or cannot query balance. Check the key in settings.',
      errorAccountUnavailable: 'Could not load the signed-in account balance. Try again later.',
      errorRateLimit: 'Too many requests. Try again shortly.',
      errorNetwork: 'Could not reach the balance service. Check your network connection.',
      errorTimeout: 'The balance request timed out. Try again.',
      errorServer: 'The balance service is temporarily unavailable. Try again later.',
      errorInvalidResponse: 'DeepSeek returned balance data that could not be read.',
      errorEmpty: 'No balance information was returned.',
      errorUnexpected: 'Could not load the balance. Try again later.',
    }

    const ZH = {
      pillLoading: '余额查询中…',
      pillWithValue: '余额 {value}',
      pillWithLowValue: '余额不足 · {value}',
      pillUnavailable: '余额不可用',
      pillNotConfigured: '余额未配置',
      staleSuffix: ' · 未更新',
      pillAria: '{reading}，点击查看余额详情',
      title: 'DeepSeek 余额',
      close: '关闭',
      source: '数据来源',
      sourceApiKey: 'DeepSeek API 密钥',
      sourceAccount: 'DeepSeek 账户',
      total: '总余额',
      toppedUp: '充值余额',
      granted: '赠金余额',
      loadingTitle: '正在查询余额…',
      insufficient: '余额不足，DeepSeek API 调用可能失败。',
      refresh: '刷新余额',
      updatedAt: '更新于 {time}',
      retry: '重试',
      staleWarning: '{message} 当前显示的是上次查询的余额。',
      balanceRefreshedStatus: '余额已刷新：{value}',
      refreshFailedStatus: '刷新失败：{message}',
      hintMissing: '请在设置中配置 DeepSeek API 密钥，或登录 DeepSeek 账户后重试。',
      problemTitle: '无法显示余额',
      errorMissing: '未找到可用的 DeepSeek API 密钥，也没有已登录的 DeepSeek 账户。',
      errorInvalid: 'DeepSeek API 密钥无效或无权查询余额，请检查设置中的密钥。',
      errorAccountUnavailable: '已登录账户的余额查询失败，请稍后重试。',
      errorRateLimit: '请求过于频繁，请稍后重试。',
      errorNetwork: '无法连接余额服务，请检查网络连接。',
      errorTimeout: '余额查询超时，请重试。',
      errorServer: '余额服务暂时不可用，请稍后重试。',
      errorInvalidResponse: 'DeepSeek 返回了无法读取的余额数据。',
      errorEmpty: '未查询到可显示的余额信息。',
      errorUnexpected: '余额查询失败，请稍后重试。',
    }

    const STYLE = [
      ".dsh-balance-anchor{display:inline-flex;min-width:0;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));}",
      ".dsh-balance-button{display:inline-flex;align-items:center;gap:6px;box-sizing:border-box;max-width:100%;padding:1px 8px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;white-space:nowrap;cursor:pointer;}",
      ".dsh-balance-button svg{width:14px;height:14px;flex:none;}",
      ".dsh-balance-button:hover,.dsh-balance-button[aria-expanded='true']{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}",
      ".dsh-balance-button[data-tone='warn']{color:var(--dsw-alias-state-warn-primary);}",
      ".dsh-balance-button[data-tone='warn']:hover,.dsh-balance-button[data-tone='warn'][aria-expanded='true']{color:var(--dsw-alias-state-warn-primary);}",
      ".dsh-balance-button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}",
      ".dsh-balance-label{min-width:0;overflow:hidden;text-overflow:ellipsis;}",
      ".dsh-balance-live{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}",
      ".dsh-balance-panel{position:fixed;z-index:1100;box-sizing:border-box;padding:16px;border:0;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);cursor:default;overflow-x:hidden;overflow-y:auto;--dsh-scrollbar-thumb:var(--dsw-alias-scrollbar-bg-l2);--dsh-scrollbar-thumb-hover:var(--dsw-alias-scrollbar-hover-l2);}",
      ".dsh-balance-panel:focus{outline:none;}",
      ".dsh-balance-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;color:var(--dsw-alias-label-primary);font-weight:500;font-size:13px;line-height:20px;}",
      ".dsh-balance-title{display:inline-flex;align-items:center;gap:6px;min-width:0;}",
      ".dsh-balance-title svg{width:15px;height:15px;flex:none;}",
      ".dsh-balance-close{display:grid;place-items:center;width:24px;height:24px;margin:-2px -4px -2px 0;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;}",
      ".dsh-balance-close:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}",
      ".dsh-balance-close:focus-visible,.dsh-balance-refresh:focus-visible,.dsh-balance-retry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;}",
      ".dsh-balance-source{display:flex;align-items:center;justify-content:space-between;gap:12px;}",
      ".dsh-balance-sourceLabel{color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-sourceValue{color:var(--dsw-alias-label-primary);}",
      ".dsh-balance-wallet{margin-top:12px;}",
      ".dsh-balance-amount{display:flex;align-items:baseline;flex-wrap:wrap;gap:5px;color:var(--dsw-alias-label-primary);font-size:24px;line-height:30px;font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-0.01em;overflow-wrap:anywhere;}",
      ".dsh-balance-currency{font-size:11px;line-height:16px;font-weight:500;letter-spacing:0;color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-breakdown{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;margin:10px 0 0;color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-breakdown dt,.dsh-balance-breakdown dd{margin:0;min-width:0;}",
      ".dsh-balance-breakdown dd{color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;text-align:right;}",
      ".dsh-balance-rule{margin:14px 0 0;border-top:0.5px solid var(--dsw-alias-border-l2);}",
      ".dsh-balance-warningList{display:flex;flex-direction:column;gap:6px;margin-top:12px;color:var(--dsw-alias-label-primary);}",
      ".dsh-balance-warning{display:flex;align-items:flex-start;gap:6px;}",
      ".dsh-balance-warning svg{width:13px;height:13px;flex:none;margin-top:2px;color:var(--dsw-alias-state-warn-primary);}",
      ".dsh-balance-problem{margin-top:2px;}",
      ".dsh-balance-problemTitle{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-primary);font-weight:500;}",
      ".dsh-balance-problemTitle svg{width:14px;height:14px;flex:none;color:var(--dsw-alias-state-warn-primary);}",
      ".dsh-balance-problemText{margin-top:4px;color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-hint{margin-top:4px;color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;padding-top:10px;border-top:0.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-footer[data-align='end']{justify-content:flex-end;}",
      ".dsh-balance-updated{min-width:0;}",
      ".dsh-balance-refresh,.dsh-balance-retry{display:inline-flex;align-items:center;gap:5px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;line-height:20px;padding:3px 7px;cursor:pointer;white-space:nowrap;}",
      ".dsh-balance-refresh:hover:not([aria-disabled='true']),.dsh-balance-retry:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}",
      ".dsh-balance-refresh[aria-disabled='true']{opacity:0.65;cursor:default;}",
      ".dsh-balance-refresh svg,.dsh-balance-retry svg{width:13px;height:13px;flex:none;}",
      ".dsh-balance-retry{border:1px solid var(--dsw-alias-border-l2);padding:4px 10px;background:var(--dsw-alias-bg-layer-1);}",
      ".dsh-balance-waiting{padding:10px 0 2px;color:var(--dsw-alias-label-secondary);}",
      ".dsh-balance-spin{animation:dsh-balance-spin 900ms linear infinite;}",
      ".dsh-balance-pulse{animation:dsh-balance-pulse 1.2s ease-in-out infinite;}",
      "@keyframes dsh-balance-spin{to{transform:rotate(360deg);}}",
      "@keyframes dsh-balance-pulse{0%,100%{opacity:.55;}50%{opacity:1;}}",
      "@media (prefers-reduced-motion:reduce){.dsh-balance-spin,.dsh-balance-pulse{animation:none;}}",
    ].join('\n')

    function normalizeReason(reason) {
      return typeof reason === 'string' && Object.prototype.hasOwnProperty.call(ERROR_KEYS, reason) ? reason : 'unexpected'
    }

    function IconWallet({ size = 14, className }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, className, fill: 'none', 'aria-hidden': true,
      },
      h('rect', { x: 1.75, y: 3.25, width: 12.5, height: 10, rx: 2.25, stroke: 'currentColor', strokeWidth: 1.25 }),
      h('path', {
        d: 'M2.5 6.25h9.25A2.25 2.25 0 0 1 14 8.5a2.25 2.25 0 0 1-2.25 2.25H2.5',
        stroke: 'currentColor', strokeWidth: 1.25, strokeLinejoin: 'round',
      }),
      h('circle', { cx: 11.1, cy: 8.5, r: 0.9, fill: 'currentColor' }))
    }

    function IconWarning({ size = 14 }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', 'aria-hidden': true,
      },
      h('path', { d: 'M8 2.25 14 13H2L8 2.25Z', stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round' }),
      h('path', { d: 'M8 6.1v3.05', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
      h('circle', { cx: 8, cy: 11.1, r: 0.75, fill: 'currentColor' }))
    }

    function IconRefresh({ size = 13, className }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, className, fill: 'none', 'aria-hidden': true,
      },
      h('path', { d: 'M13.1 6.4A5.4 5.4 0 1 0 13.3 9.1', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }),
      h('path', { d: 'M13.25 2.8v3.7H9.55', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function IconClose({ size = 14 }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', 'aria-hidden': true,
      },
      h('path', { d: 'm4 4 8 8M12 4l-8 8', stroke: 'currentColor', strokeWidth: 1.35, strokeLinecap: 'round' }))
    }

    function parseDisplayDecimal(text) {
      if (typeof text !== 'string' || text.length > 160) return null
      const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(text)
      if (match === null) return null
      const sign = match[1] === '-' ? -1 : 1
      const integer = match[2] ?? ''
      const fraction = match[3] ?? match[4] ?? ''
      const exponent = match[5] === undefined ? 0 : Number(match[5])
      if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 120) return null
      let scale = fraction.length - exponent
      if (Math.abs(scale) > 120) return null
      let coeff = BigInt(`${integer}${fraction}`.replace(/^0+/, '') || '0')
      if (coeff === 0n) return { sign: 0, coeff: 0n, scale: 0 }
      if (scale < 0) {
        coeff *= 10n ** BigInt(-scale)
        scale = 0
      }
      return { sign, coeff, scale }
    }

    function groupedCents(cents) {
      const text = cents.toString().padStart(3, '0')
      const integer = text.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return `${integer}.${text.slice(-2)}`
    }

    function formatMoney(amount, currency) {
      const symbol = currency === 'CNY' ? '¥' : currency === 'USD' ? '$' : `${currency} `
      const value = parseDisplayDecimal(amount)
      if (value === null) return '—'
      if (value.sign === 0) return `${symbol}0.00`
      const denominator = 10n ** BigInt(value.scale)
      const numerator = value.coeff * 100n
      if (value.sign > 0) {
        const cents = numerator / denominator
        return cents === 0n ? `<${symbol}0.01` : `${symbol}${groupedCents(cents)}`
      }
      const remainder = numerator % denominator
      let cents = numerator / denominator + (remainder * 2n >= denominator ? 1n : 0n)
      if (cents < 1n) cents = 1n
      return `-${symbol}${groupedCents(cents)}`
    }

    function walletSummary(wallets) {
      return wallets.map((wallet) => formatMoney(wallet.total, wallet.currency)).join(' · ')
    }

    function formatUpdatedAt(timestamp, locale, t) {
      if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return ''
      let time
      try {
        time = new Intl.DateTimeFormat(locale || undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
        }).format(new Date(timestamp))
      } catch (_error) {
        time = new Date(timestamp).toLocaleString()
      }
      return t('updatedAt', { time })
    }

    async function requestBalance(locale, signal) {
      const url = new URL(ENDPOINT, document.baseURI)
      url.searchParams.set('locale', locale)
      url.searchParams.set('tz', String(-new Date().getTimezoneOffset() * 60))
      let response
      try {
        response = await fetch(url, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          credentials: 'same-origin',
          signal,
        })
      } catch (_error) {
        throw { reason: signal.aborted ? 'timeout' : 'network' }
      }
      if (!response.ok) throw { reason: 'server' }
      let body
      try {
        body = await response.json()
      } catch (_error) {
        throw { reason: 'invalid-response' }
      }
      if (body && body.ok === true && Array.isArray(body.wallets) && typeof body.source === 'string') {
        return body
      }
      throw { reason: normalizeReason(body && body.reason) }
    }

    function createBalancePill(ctx) {
      return function BalancePill({ t }) {
        const [state, setState] = React.useState({ phase: 'loading', refreshing: false })
        const [announcement, setAnnouncement] = React.useState(null)
        const [open, setOpen] = React.useState(false)
        const [panelStyle, setPanelStyle] = React.useState({ visibility: 'hidden' })
        const mountedRef = React.useRef(true)
        const requestRef = React.useRef(0)
        const abortRef = React.useRef(null)
        const hasSnapshotRef = React.useRef(false)
        const lastFetchRef = React.useRef(0)
        const rootRef = React.useRef(null)
        const buttonRef = React.useRef(null)
        const panelRef = React.useRef(null)
        const panelId = `dsh-balance-panel-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

        const load = React.useCallback(async (force, announce = false) => {
          const now = Date.now()
          if (force !== true && now - lastFetchRef.current < FOCUS_REFRESH_MS) return
          lastFetchRef.current = now
          if (announce) setAnnouncement(null)
          if (abortRef.current !== null) abortRef.current.abort()
          const controller = new AbortController()
          abortRef.current = controller
          const requestId = ++requestRef.current
          setState((previous) => {
            if (previous.phase === 'loading') return previous
            if (previous.phase === 'error') return { phase: 'loading', refreshing: false }
            return { ...previous, refreshing: true }
          })
          const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
          try {
            const snapshot = await requestBalance(ctx.locale.getLocale().active, controller.signal)
            if (!mountedRef.current || requestId !== requestRef.current) return
            hasSnapshotRef.current = true
            setState({ phase: 'ready', refreshing: false, snapshot, refreshError: null })
            setAnnouncement(announce
              ? { kind: 'refreshed', value: walletSummary(snapshot.wallets) }
              : null)
          } catch (error) {
            if (!mountedRef.current || requestId !== requestRef.current) return
            const reason = normalizeReason(error && error.reason)
            setState((previous) => previous.phase === 'ready'
              ? { ...previous, refreshing: false, refreshError: reason }
              : { phase: 'error', refreshing: false, reason })
            setAnnouncement({ kind: hasSnapshotRef.current ? 'refreshFailed' : 'error', reason })
          } finally {
            window.clearTimeout(timeout)
            if (requestId === requestRef.current && abortRef.current === controller) abortRef.current = null
          }
        }, [])

        React.useEffect(() => {
          mountedRef.current = true
          void load(true)
          const poll = window.setInterval(() => {
            if (document.visibilityState === 'visible') void load(false)
          }, AUTO_REFRESH_MS)
          const refreshOnReturn = () => {
            if (document.visibilityState === 'visible') void load(false)
          }
          window.addEventListener('focus', refreshOnReturn)
          document.addEventListener('visibilitychange', refreshOnReturn)
          return () => {
            mountedRef.current = false
            requestRef.current += 1
            if (abortRef.current !== null) {
              abortRef.current.abort()
              abortRef.current = null
            }
            window.clearInterval(poll)
            window.removeEventListener('focus', refreshOnReturn)
            document.removeEventListener('visibilitychange', refreshOnReturn)
          }
        }, [load])

        const updatePanelPosition = React.useCallback(() => {
          const anchor = buttonRef.current
          if (anchor === null) return
          const rect = anchor.getBoundingClientRect()
          const viewportWidth = window.innerWidth
          const viewportHeight = window.innerHeight
          const width = Math.min(320, Math.max(0, viewportWidth - 24))
          const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), Math.max(12, viewportWidth - width - 12))
          const bottom = Math.max(12, viewportHeight - rect.top + 8)
          const maxHeight = Math.max(80, rect.top - 20)
          setPanelStyle({ left, bottom, width, maxHeight, visibility: 'visible' })
        }, [])

        React.useLayoutEffect(() => {
          if (!open) return undefined
          updatePanelPosition()
          const frame = window.requestAnimationFrame(updatePanelPosition)
          return () => window.cancelAnimationFrame(frame)
        }, [open, updatePanelPosition])

        React.useEffect(() => {
          if (!open) return undefined
          window.addEventListener('resize', updatePanelPosition)
          window.addEventListener('scroll', updatePanelPosition, true)
          return () => {
            window.removeEventListener('resize', updatePanelPosition)
            window.removeEventListener('scroll', updatePanelPosition, true)
          }
        }, [open, updatePanelPosition])

        const closePanel = React.useCallback(() => {
          setOpen(false)
          buttonRef.current?.focus()
        }, [])

        React.useEffect(() => {
          if (!open) return undefined
          const isInside = (target) => target instanceof Node
            && (rootRef.current?.contains(target) === true || panelRef.current?.contains(target) === true)
          const onPointerDown = (event) => { if (!isInside(event.target)) setOpen(false) }
          const onClick = (event) => { if (!isInside(event.target)) setOpen(false) }
          const onKeyDown = (event) => {
            if (event.key === 'Escape') {
              setOpen(false)
              buttonRef.current?.focus()
            }
          }
          document.addEventListener('pointerdown', onPointerDown, true)
          document.addEventListener('click', onClick, true)
          document.addEventListener('keydown', onKeyDown)
          return () => {
            document.removeEventListener('pointerdown', onPointerDown, true)
            document.removeEventListener('click', onClick, true)
            document.removeEventListener('keydown', onKeyDown)
          }
        }, [open])

        React.useEffect(() => {
          if (open) panelRef.current?.focus()
        }, [open, state.phase])

        const snapshot = state.phase === 'ready' ? state.snapshot : null
        const wallets = snapshot === null ? [] : snapshot.wallets
        const valueText = walletSummary(wallets)

        let pillText
        let pillState
        if (state.phase === 'loading') {
          pillText = t('pillLoading')
          pillState = 'loading'
        } else if (state.phase === 'error') {
          pillText = state.reason === 'missing-credential' ? t('pillNotConfigured') : t('pillUnavailable')
          pillState = state.reason === 'missing-credential' ? 'unconfigured' : 'error'
        } else {
          const reading = t(snapshot.isAvailable === false ? 'pillWithLowValue' : 'pillWithValue', { value: valueText })
          if (state.refreshError) {
            pillText = `${reading}${t('staleSuffix')}`
            pillState = 'stale'
          } else {
            pillText = reading
            pillState = snapshot.isAvailable === false ? 'insufficient' : 'ready'
          }
        }
        const warningTone = pillState === 'error' || pillState === 'unconfigured' || pillState === 'insufficient' || pillState === 'stale'
        const spokenReading = state.phase === 'loading'
          ? t('loadingTitle')
          : state.phase === 'error'
            ? t(ERROR_KEYS[state.reason] || ERROR_KEYS.unexpected)
            : pillText
        const ariaLabel = t('pillAria', { reading: spokenReading })
        const title = open ? undefined : (state.phase === 'error' ? spokenReading : pillText)
        let liveText = ''
        if (announcement !== null) {
          if (announcement.kind === 'refreshed') {
            liveText = t('balanceRefreshedStatus', { value: announcement.value })
          } else if (announcement.kind === 'error') {
            liveText = t(ERROR_KEYS[announcement.reason] || ERROR_KEYS.unexpected)
          } else {
            liveText = t('refreshFailedStatus', {
              message: t(ERROR_KEYS[announcement.reason] || ERROR_KEYS.unexpected),
            })
          }
        }

        let panelContent
        if (state.phase === 'loading') {
          panelContent = h('div', { className: 'dsh-balance-waiting', role: 'status' }, t('loadingTitle'))
        } else if (state.phase === 'error') {
          panelContent = h(React.Fragment, null,
            h('div', { className: 'dsh-balance-problem' },
              h('div', { className: 'dsh-balance-problemTitle' },
                h(IconWarning, { size: 14 }),
                h('span', null, t('problemTitle'))),
              h('div', { className: 'dsh-balance-problemText' }, t(ERROR_KEYS[state.reason] || ERROR_KEYS.unexpected)),
              state.reason === 'missing-credential'
                ? h('div', { className: 'dsh-balance-hint' }, t('hintMissing'))
                : null),
            h('div', { className: 'dsh-balance-footer', 'data-align': 'end' },
              h('button', {
                type: 'button', className: 'dsh-balance-retry',
                onClick: () => { void load(true, true) },
              },
              h(IconRefresh, { size: 13 }),
              h('span', null, t('retry')))))
        } else {
          const sourceText = snapshot.source === 'account' ? t('sourceAccount') : t('sourceApiKey')
          const walletNodes = []
          wallets.forEach((wallet, index) => {
            if (index > 0) walletNodes.push(h('div', { key: `rule-${index}`, className: 'dsh-balance-rule' }))
            const total = formatMoney(wallet.total, wallet.currency)
            walletNodes.push(h('div', { key: `${wallet.currency}-${index}`, className: 'dsh-balance-wallet' },
              h('div', { className: 'dsh-balance-amount', 'aria-label': `${t('total')}: ${total}` },
                total,
                wallets.length > 1 ? h('span', { className: 'dsh-balance-currency' }, wallet.currency) : null),
              h('dl', { className: 'dsh-balance-breakdown' },
                h('dt', null, t('toppedUp')),
                h('dd', null, wallet.toppedUp == null ? '—' : formatMoney(wallet.toppedUp, wallet.currency)),
                h('dt', null, t('granted')),
                h('dd', null, wallet.granted == null ? '—' : formatMoney(wallet.granted, wallet.currency)))))
          })
          const warnings = []
          if (snapshot.isAvailable === false) warnings.push(t('insufficient'))
          if (state.refreshError) {
            warnings.push(t('staleWarning', {
              message: t(ERROR_KEYS[state.refreshError] || ERROR_KEYS.unexpected),
            }))
          }
          const updated = formatUpdatedAt(snapshot.fetchedAt, ctx.locale.getLocale().active, t)
          panelContent = h(React.Fragment, null,
            h('div', { className: 'dsh-balance-source' },
              h('span', { className: 'dsh-balance-sourceLabel' }, t('source')),
              h('span', { className: 'dsh-balance-sourceValue' }, sourceText)),
            walletNodes,
            warnings.length > 0
              ? h('div', { className: 'dsh-balance-warningList' },
                warnings.map((text, index) => h('div', { key: index, className: 'dsh-balance-warning' },
                  h(IconWarning, { size: 13 }),
                  h('span', null, text))))
              : null,
            h('div', { className: 'dsh-balance-footer' },
              h('span', { className: 'dsh-balance-updated' }, updated),
              h('button', {
                type: 'button', className: 'dsh-balance-refresh',
                'aria-label': t('refresh'),
                'aria-disabled': state.refreshing ? true : undefined,
                'aria-busy': state.refreshing ? true : undefined,
                onClick: () => {
                  if (state.refreshing) return
                  void load(true, true)
                },
              },
              h(IconRefresh, { size: 13, className: state.refreshing ? 'dsh-balance-spin' : undefined }),
              h('span', null, t('refresh')))))
        }

        const panel = open ? createPortal(
          h('div', {
            id: panelId, ref: panelRef, className: 'dsh-balance-panel', role: 'dialog',
            'aria-label': t('title'), tabIndex: -1, style: panelStyle,
          },
          h('div', { className: 'dsh-balance-header' },
            h('span', { className: 'dsh-balance-title' },
              h(IconWallet, { size: 15 }),
              h('span', null, t('title'))),
            h('button', { type: 'button', className: 'dsh-balance-close', 'aria-label': t('close'), onClick: closePanel },
              h(IconClose, { size: 14 }))),
          panelContent),
          document.body) : null

        return h(React.Fragment, null,
          h('span', {
            ref: rootRef, className: 'dsh-balance-anchor',
            'data-composer-stat': 'deepseek-balance', 'data-balance-state': pillState,
          },
          h('button', {
            ref: buttonRef, type: 'button', className: 'dsh-balance-button',
            'data-tone': warningTone ? 'warn' : 'normal',
            'aria-haspopup': 'dialog', 'aria-expanded': open,
            'aria-controls': open ? panelId : undefined,
            'aria-busy': state.phase === 'loading' || state.refreshing ? true : undefined,
            'aria-label': ariaLabel, title,
            onClick: () => setOpen((value) => !value),
          },
          h(IconWallet, { size: 14, className: state.phase === 'loading' ? 'dsh-balance-pulse' : undefined }),
          h('span', { className: 'dsh-balance-label' }, pillText)),
          h('span', { className: 'dsh-balance-live', role: 'status', 'aria-live': 'polite', 'aria-atomic': true }, liveText)),
          panel)
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'en', EN), 'deepseek-balance: English texts')
        ctx.effect(() => ctx.locale.register(NS, 'zh', ZH), 'deepseek-balance: Chinese texts')
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.dshPlugin = 'deepseek-balance'
          style.textContent = STYLE
          document.head.appendChild(style)
          return () => style.remove()
        }, 'deepseek-balance: styles')
        const BalancePill = createBalancePill(ctx)
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'deepseek-balance',
          order: 2,
          locale: NS,
        }, BalancePill))
      },
    }
  },
})
