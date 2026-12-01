import { afterEach, describe, expect, it, vi } from 'vitest'
import { runInNewContext } from 'node:vm'
import {
  ANALYTICS_CHOICE_LIFETIME,
  analyticsBootstrap,
  analyticsChoiceKey,
  parseAnalyticsChoice,
  readAnalyticsRecord,
  writeAnalyticsChoice,
  forgetAnalyticsMemory,
  removeAnalyticsCookies,
} from '../src/lib/analytics-consent'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('Metingen pas na een bewuste keuze', () => {
  it('geeft geen opstartscript vóór toestemming of na weigeren', () => {
    for (const state of ['pending', 'unknown', 'denied'] as const)
      expect(analyticsBootstrap('GTM-TEST', state)).toBeNull()
    expect(analyticsBootstrap("GTM-';alert(1)//", 'granted')).toBeNull()
  })
  it('zet toestemming vóór de containerstart en laat advertentietoestemming geweigerd', () => {
    const scripts: Array<{ src: string }> = []
    const window: { dataLayer?: unknown[] } = {}
    const document = {
      createElement: () => ({}),
      head: { appendChild: (node: { src: string }) => scripts.push(node) },
    }
    runInNewContext(analyticsBootstrap('GTM-TEST', 'granted')!, { window, document })
    expect(scripts.map((s) => s.src)).toEqual([
      'https://www.googletagmanager.com/gtm.js?id=GTM-TEST',
    ])
    const commands = window.dataLayer!.map((entry) => Array.from(entry as ArrayLike<unknown>))
    expect(commands[0].slice(0, 2)).toEqual(['consent', 'default'])
    expect(commands[0][2]).toMatchObject({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    expect(commands[3]).toEqual(['consent', 'update', { analytics_storage: 'granted' }])
    expect(window.dataLayer!.at(-1)).toMatchObject({ event: 'gtm.js' })
    expect(Object.keys(window.dataLayer!.at(-1) as object).sort()).toEqual(['event', 'gtm.start'])
  })
  it('accepteert alleen een geldige, niet-verlopen keuze met begrensde looptijd', () => {
    const now = 100000
    for (const choice of ['granted', 'denied'])
      expect(
        parseAnalyticsChoice(JSON.stringify({ version: 1, choice, expiresAt: now + 1000 }), now)
          ?.choice,
      ).toBe(choice)
    for (const value of [
      null,
      '',
      'broken',
      '{}',
      'true',
      JSON.stringify({ version: 1, choice: 'granted', expiresAt: now }),
      JSON.stringify({
        version: 1,
        choice: 'granted',
        expiresAt: now + ANALYTICS_CHOICE_LIFETIME + 1,
      }),
      JSON.stringify({ version: 2, choice: 'granted', expiresAt: now + 100 }),
      JSON.stringify({ version: 1, choice: 'yes', expiresAt: now + 100 }),
    ])
      expect(parseAnalyticsChoice(value, now)).toBeNull()
  })
  it('onthoudt weigeren even lang als toestaan, per container en zonder accountgegevens', () => {
    const values = new Map<string, string>()
    const dispatchEvent = vi.fn()
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
      dispatchEvent,
    })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'))
    writeAnalyticsChoice('GTM-FIRST', 'granted')
    writeAnalyticsChoice('GTM-SECOND', 'denied')
    expect(readAnalyticsRecord('GTM-FIRST')?.choice).toBe('granted')
    expect(readAnalyticsRecord('GTM-SECOND')?.choice).toBe('denied')
    expect(readAnalyticsRecord('GTM-NEW')).toBeNull()
    expect(Object.keys(JSON.parse(values.get(analyticsChoiceKey('GTM-FIRST'))!)).sort()).toEqual([
      'choice',
      'expiresAt',
      'version',
    ])
    vi.advanceTimersByTime(ANALYTICS_CHOICE_LIFETIME)
    expect(readAnalyticsRecord('GTM-FIRST')).toBeNull()
    expect(readAnalyticsRecord('GTM-SECOND')).toBeNull()
    expect(dispatchEvent).toHaveBeenCalledTimes(2)
  })
  it('respecteert de keuze ook wanneer de browser opslag weigert', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota')
        },
      },
      dispatchEvent: vi.fn(),
    })
    writeAnalyticsChoice('GTM-BLOCKED', 'denied')
    expect(readAnalyticsRecord('GTM-BLOCKED')?.choice).toBe('denied')
    writeAnalyticsChoice('GTM-BLOCKED', 'granted')
    expect(readAnalyticsRecord('GTM-BLOCKED')?.choice).toBe('granted')
    forgetAnalyticsMemory('GTM-BLOCKED')
    expect(readAnalyticsRecord('GTM-BLOCKED')).toBeNull()
  })
  it('verwijdert analytische cookies en behoudt sessies en andere voorkeuren', () => {
    const writes: string[] = []
    const document = {
      get cookie() {
        return '_ga=private; _ga_ABC=private; _gid=private; familieboom-token=private; preferences=private'
      },
      set cookie(value: string) {
        writes.push(value)
      },
    }
    removeAnalyticsCookies(document, 'www.example.test')
    expect(writes.length).toBe(9)
    expect(writes.every((s) => s.includes('Max-Age=0; Path=/'))).toBe(true)
    expect(writes.join('')).not.toMatch(/familieboom-token|preferences|private/)
    expect(writes.some((s) => s.includes('Domain=example.test'))).toBe(true)
  })
})
