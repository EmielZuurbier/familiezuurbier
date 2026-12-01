import { getSiteSettings } from '@/lib/get-site-settings'
import { AnalyticsConsent } from './AnalyticsConsent'

/** Only mounted by family views, after their access check. The client gate
 * loads no Google script until the visitor has opted into measurements. */
export async function GoogleTagManager() {
  const { tracking } = await getSiteSettings()
  if (!tracking.enabled || !tracking.containerId) return null
  return <AnalyticsConsent containerId={tracking.containerId} />
}
