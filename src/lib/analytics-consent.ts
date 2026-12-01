export type AnalyticsChoice = 'granted' | 'denied'
export type AnalyticsState = AnalyticsChoice | 'unknown' | 'pending'
export const ANALYTICS_CHOICE_LIFETIME = 180 * 24 * 60 * 60 * 1000
export const ANALYTICS_CHOICE_EVENT = 'familieboom:analytics-choice'
export const ANALYTICS_OPEN_EVENT = 'familieboom:analytics-open'
export const analyticsChoiceKey = (containerId: string) =>
  `familieboom:analytics-choice:v1:${containerId}`
export type AnalyticsRecord = { version: 1; choice: AnalyticsChoice; expiresAt: number }

export function parseAnalyticsChoice(
  value: string | null,
  now = Date.now(),
): AnalyticsRecord | null {
  try {
    const record = JSON.parse(value ?? 'null')
    if (
      record?.version !== 1 ||
      !['granted', 'denied'].includes(record.choice) ||
      !Number.isFinite(record.expiresAt) ||
      record.expiresAt <= now ||
      record.expiresAt > now + ANALYTICS_CHOICE_LIFETIME
    )
      return null
    return record
  } catch {
    return null
  }
}

// Only a browser preference, scoped to the container; never account/family data.
const memory = new Map<string, AnalyticsRecord>()
export function readAnalyticsRecord(containerId: string): AnalyticsRecord | null {
  const key = analyticsChoiceKey(containerId)
  const temporary = memory.get(key)
  if (temporary) return parseAnalyticsChoice(JSON.stringify(temporary))
  try {
    return parseAnalyticsChoice(window.localStorage.getItem(key))
  } catch {
    return null
  }
}
export function forgetAnalyticsMemory(containerId: string) {
  memory.delete(analyticsChoiceKey(containerId))
}

export function writeAnalyticsChoice(containerId: string, choice: AnalyticsChoice) {
  const record: AnalyticsRecord = {
    version: 1,
    choice,
    expiresAt: Date.now() + ANALYTICS_CHOICE_LIFETIME,
  }
  const key = analyticsChoiceKey(containerId)
  try {
    window.localStorage.setItem(key, JSON.stringify(record))
    memory.delete(key)
  } catch {
    memory.set(key, record)
  }
  window.dispatchEvent(new Event(ANALYTICS_CHOICE_EVENT))
}

/** A basic consent gate: no Google request (including cookieless pings) before
 * consent. Advertising remains denied when analytics is permitted. */
export function analyticsBootstrap(containerId: string, state: AnalyticsState): string | null {
  if (state !== 'granted' || !/^GTM-[A-Z0-9]+$/.test(containerId)) return null
  return `(function(w,d,s,i){w.dataLayer=w.dataLayer||[];w.gtag=w.gtag||function(){w.dataLayer.push(arguments);};w.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',personalization_storage:'denied'});w.gtag('set','ads_data_redaction',true);w.gtag('set','url_passthrough',false);w.gtag('consent','update',{analytics_storage:'granted'});w.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});var j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;d.head.appendChild(j);})(window,document,'script','${containerId}');`
}

/** Remove known first-party Google Analytics cookies, never login/preferences.
 * Custom measurement tags may need additional cleanup in their GTM setup. */
export function removeAnalyticsCookies(target: Pick<Document, 'cookie'>, hostname: string) {
  const names = target.cookie
    .split(';')
    .map((part) => part.split('=')[0].trim())
    .filter((name) =>
      /^_(?:ga(?:_[A-Za-z0-9_-]+)?|gid|gat(?:_[A-Za-z0-9_-]+)?|gac_[A-Za-z0-9_-]+)$/.test(name),
    )
  const domains = ['']
  if (!/^[\d.]+$/.test(hostname) && !hostname.includes(':')) {
    const labels = hostname.split('.')
    for (let i = 0; i < labels.length - 1; i++) domains.push(labels.slice(i).join('.'))
  }
  for (const name of names)
    for (const domain of domains)
      target.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ''}`
}
