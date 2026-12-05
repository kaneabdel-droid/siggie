'use client'

import { useEffect } from 'react'

export default function AdminSwUpdater() {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((reg) => reg.update().catch(() => {})))
        .catch(() => {})
    }
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          keys
            .filter((k) => k.startsWith('demba-offline-siggie-') && k !== 'demba-offline-siggie-v6')
            .forEach((k) => caches.delete(k).catch(() => {}))
        })
        .catch(() => {})
    }
  }, [])

  return null
}
