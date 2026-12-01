'use client'
import { useEffect, useId, useRef, useState } from 'react'
import Link from 'next/link'
import { Settings2, BarChart3, ArrowUpRight } from 'lucide-react'
import { useSiteSettings } from './SiteSettingsProvider'
import { ANALYTICS_OPEN_EVENT } from '@/lib/analytics-consent'
import type { FamilyViewer } from './FamilyAccountControls'

/** A compact mobile entry point; desktop keeps its existing sidebar links. */
export function AppSettingsMenu({ viewer }: { viewer?: FamilyViewer }) {
  const { tracking } = useSiteSettings()
  const [open, setOpen] = useState(false)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const analytics = !!(tracking.enabled && tracking.containerId && viewer)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', keyboard, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', keyboard, true)
    }
  }, [open])
  if (viewer !== 'administrator' && !analytics) return null
  return (
    <div className="app-settings" ref={root}>
      <button
        className="app-settings-trigger"
        type="button"
        aria-label="Instellingen"
        aria-expanded={open}
        aria-controls={id}
        ref={trigger}
        onClick={() => {
          setOpen(!open)
          if (!open)
            requestAnimationFrame(() =>
              menu.current?.querySelector<HTMLElement>('a,button')?.focus(),
            )
        }}
      >
        <Settings2 size={18} aria-hidden="true" />
      </button>
      {open && (
        <div
          className="app-settings-menu"
          id={id}
          ref={menu}
          role="region"
          aria-label="Instellingen"
        >
          <strong>Instellingen</strong>
          {analytics && (
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                window.dispatchEvent(
                  new CustomEvent(ANALYTICS_OPEN_EVENT, {
                    detail: { returnFocus: trigger.current },
                  }),
                )
              }}
            >
              <BarChart3 size={16} aria-hidden="true" /> Meetinstellingen
            </button>
          )}
          {viewer === 'administrator' && (
            <Link href="/admin">
              <ArrowUpRight size={16} aria-hidden="true" /> Naar het beheer
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
