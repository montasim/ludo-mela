// Game rule options chosen in Settings, saved on this device.
import { useSyncExternalStore } from 'react'
import type { Rules } from './engine'

const KEY = 'ludo-mela:rules'
const DEFAULTS: Rules = { arrows: true }

function load(): Rules {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return DEFAULTS
  }
}

let rules = typeof localStorage === 'undefined' ? DEFAULTS : load()
const listeners = new Set<() => void>()

export const getRules = () => rules

export function updateRules(patch: Partial<Rules>) {
  rules = { ...rules, ...patch }
  localStorage.setItem(KEY, JSON.stringify(rules))
  listeners.forEach((l) => l())
}

export function useRules() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => rules,
    () => DEFAULTS,
  )
}
