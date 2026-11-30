import { useSyncExternalStore } from 'react'

/**
 * Tiny router. The current route is kept in memory and mirrored to the URL
 * hash, so the browser's back button and deep links work on the web, while
 * navigation keeps working in places where the hash can't be relied on
 * (inside a native shell, or embedded in another page).
 */
function readHash(): string {
  const raw = window.location.hash.replace(/^#/, '')
  return raw.startsWith('/') ? raw : '/'
}

let current = typeof window === 'undefined' ? '/' : readHash()
const listeners = new Set<() => void>()

function set(path: string): void {
  if (path === current) return
  current = path
  listeners.forEach((listener) => listener())
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => set(readHash()))
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export interface Route {
  path: string
  segments: string[]
}

export function useRoute(): Route {
  const path = useSyncExternalStore(subscribe, () => current, () => '/')
  return { path, segments: path.split('/').filter(Boolean).map(decodeURIComponent) }
}

export function navigate(to: string): void {
  set(to)
  try {
    if (readHash() !== to) window.location.hash = to
  } catch {
    // Some embedded contexts don't allow changing the address; the in-memory route is enough.
  }
}
