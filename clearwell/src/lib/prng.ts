/** Deterministic pseudo-random helpers so sample data is stable from run to run. */

export function hashString(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Uniform number in [0, 1) derived only from the key. */
export function seeded(key: string): number {
  let t = (hashString(key) + 0x6d2b79f5) >>> 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Roughly normal noise (mean 0, sd 1) derived only from the key. */
export function seededNormal(key: string): number {
  const u = Math.max(seeded(key + ':u'), 1e-9)
  const v = seeded(key + ':v')
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
