import { useSyncExternalStore } from 'react'

/**
 * Tiny hash router. Hash routes work the same on a static web host, inside a
 * native shell (Capacitor loads the app from the file system) and in an embed.
 */
function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function readHash(): string {
  const raw = window.location.hash.replace(/^#/, '')
  return raw.startsWith('/') ? raw : '/'
}

export interface Route {
  path: string
  segments: string[]
}

export function useRoute(): Route {
  const path = useSyncExternalStore(subscribe, readHash, () => '/')
  return { path, segments: path.split('/').filter(Boolean).map(decodeURIComponent) }
}

export function navigate(to: string): void {
  window.location.hash = to
}
