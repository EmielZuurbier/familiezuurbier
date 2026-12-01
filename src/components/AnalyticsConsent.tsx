'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { BarChart3, Settings2 } from 'lucide-react'
import {
  ANALYTICS_CHOICE_EVENT,
  ANALYTICS_OPEN_EVENT,
  analyticsBootstrap,
  analyticsChoiceKey,
  readAnalyticsRecord,
  removeAnalyticsCookies,
  forgetAnalyticsMemory,
  writeAnalyticsChoice,
  type AnalyticsChoice,
  type AnalyticsState,
} from '@/lib/analytics-consent'

const started = new Set<string>()
const serverSnapshot = (): AnalyticsState => 'pending'

function stopMeasurements() {
  const target = window as Window & { gtag?: (...args: unknown[]) => void }
  target.gtag?.('consent', 'update', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  removeAnalyticsCookies(document, window.location.hostname)
  window.location.reload()
}

export function AnalyticsConsent({ containerId }: { containerId: string }) {
  const subscribe = useCallback(
    (listener: () => void) => {
      const storage = (event: StorageEvent) => {
        if (event.key === null || event.key === analyticsChoiceKey(containerId)) {
          forgetAnalyticsMemory(containerId)
          listener()
        }
      }
      window.addEventListener('storage', storage)
      window.addEventListener(ANALYTICS_CHOICE_EVENT, listener)
      document.addEventListener('visibilitychange', listener)
      return () => {
        window.removeEventListener('storage', storage)
        window.removeEventListener(ANALYTICS_CHOICE_EVENT, listener)
        document.removeEventListener('visibilitychange', listener)
      }
    },
    [containerId],
  )
  const getSnapshot = useCallback(
    (): AnalyticsState => readAnalyticsRecord(containerId)?.choice ?? 'unknown',
    [containerId],
  )
  const state = useSyncExternalStore(subscribe, getSnapshot, serverSnapshot)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnFocus = useRef<HTMLButtonElement | null>(null)
  const restoreFocus = () => {
    const fallback = window.matchMedia('(max-width:760px)').matches
      ? document.querySelector<HTMLButtonElement>('.app-settings-trigger')
      : settingsRef.current
    ;(returnFocus.current?.isConnected ? returnFocus.current : fallback)?.focus()
  }
  useEffect(() => {
    const open = (event: Event) => {
      returnFocus.current =
        event instanceof CustomEvent && event.detail?.returnFocus instanceof HTMLButtonElement
          ? event.detail.returnFocus
          : null
      setSettingsOpen(true)
      requestAnimationFrame(() => headingRef.current?.focus())
    }
    window.addEventListener(ANALYTICS_OPEN_EVENT, open)
    return () => window.removeEventListener(ANALYTICS_OPEN_EVENT, open)
  }, [])
  const banner = state === 'unknown' || settingsOpen
  const bootstrap = analyticsBootstrap(containerId, state)
  useEffect(() => {
    if (state === 'pending') return
    if (
      (started.size > 0 && !started.has(containerId)) ||
      (state !== 'granted' && started.size > 0)
    ) {
      // Custom tags cannot be unloaded reliably. A fresh document removes them
      // after revocation, expiry, or a choice changed in another browser tab.
      stopMeasurements()
      return
    }
    if (state === 'granted') started.add(containerId)
    if (state === 'denied') removeAnalyticsCookies(document, window.location.hostname)
    let timer: number | undefined
    const checkExpiry = () => {
      const record = readAnalyticsRecord(containerId)
      if (!record) {
        window.dispatchEvent(new Event(ANALYTICS_CHOICE_EVENT))
        return
      }
      timer = window.setTimeout(
        checkExpiry,
        Math.min(record.expiresAt - Date.now() + 10, 2_147_483_647),
      )
    }
    if (readAnalyticsRecord(containerId)) checkExpiry()
    return () => window.clearTimeout(timer)
  }, [state, containerId])
  const choose = (choice: AnalyticsChoice) => {
    writeAnalyticsChoice(containerId, choice)
    setSettingsOpen(false)
    if (choice === 'denied' && started.size > 0) {
      stopMeasurements()
    } else requestAnimationFrame(restoreFocus)
  }
  if (state === 'pending') return null
  return (
    <>
      {bootstrap && (
        <Script id={`google-tag-manager-${containerId}`} strategy="afterInteractive">
          {bootstrap}
        </Script>
      )}
      {banner ? (
        <section
          className="analytics-notice"
          role="region"
          aria-labelledby="analytics-notice-title"
          aria-describedby="analytics-notice-description"
        >
          <BarChart3 size={20} aria-hidden="true" />
          <div className="analytics-notice-content">
            <h2 id="analytics-notice-title" tabIndex={-1} ref={headingRef}>
              Samen de applicatie verbeteren
            </h2>
            <p id="analytics-notice-description">
              Mogen we het gebruik meten om de applicatie te verbeteren? De applicatie voegt zelf
              geen namen, e-mailadressen of familiegegevens aan de metingen toe.
            </p>
            <details>
              <summary>Over deze metingen</summary>
              <p>
                De meetdienst via Google Tag Manager kan technische gegevens verwerken, zoals je
                IP-adres en apparaatgegevens. Je kunt de applicatie ook zonder metingen gebruiken.
                Je keuze blijft 180 dagen in deze browser bewaard en is aanpasbaar via
                ‘Meetinstellingen’.
              </p>
            </details>
            <div className="analytics-notice-actions">
              <button type="button" onClick={() => choose('denied')}>
                Weigeren
              </button>
              <button type="button" onClick={() => choose('granted')}>
                Toestaan
              </button>
              {settingsOpen && state !== 'unknown' && (
                <button
                  type="button"
                  className="analytics-close"
                  onClick={() => {
                    setSettingsOpen(false)
                    requestAnimationFrame(restoreFocus)
                  }}
                >
                  Sluiten
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <button
          ref={settingsRef}
          type="button"
          className="analytics-settings"
          onClick={() => {
            returnFocus.current = null
            setSettingsOpen(true)
            requestAnimationFrame(() => headingRef.current?.focus())
          }}
        >
          <Settings2 size={13} aria-hidden="true" /> Meetinstellingen
        </button>
      )}
    </>
  )
}
