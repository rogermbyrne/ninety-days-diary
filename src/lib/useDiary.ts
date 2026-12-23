import { useCallback, useEffect, useRef, useState } from 'react'
import { activityKey, type Part } from './activities'
import { celebrate, currentOrigin, trackPointer } from './celebrate'
import { todayBerlin } from './dates'
import { completePart, mergeEntry, rememberWeights, uncompletePart } from './entries'
import { SESSION_BY_ID } from './plan'
import { celebrationFor, isPartDone } from './stats'
import { clampFtp } from './zones'
import {
  emptyData, loadData, saveData, saveMigrated,
  type AppData, type CustomExercise, type Entry, type WeeklyReview,
} from './storage'

const BLOCKED = 'Saved data could not be read, so this change was not written. The previous save was left untouched. Export a backup from the message above, or import a backup in Settings.'

export function useDiary() {
  const initial = useRef(loadData())
  const writable = useRef(initial.current.writable)
  const [data, setData] = useState<AppData>(initial.current.data)
  const [error, setError] = useState<string | undefined>(initial.current.error)
  const [blocked, setBlocked] = useState(!initial.current.writable)
  const dataRef = useRef(data)
  dataRef.current = data

  useEffect(() => {
    if (!writable.current) return
    const err = saveMigrated(initial.current)
    if (err) setError(err)
  }, [])

  const persist = useCallback((next: AppData) => {
    dataRef.current = next
    setData(next)
    if (!writable.current) {
      setError(BLOCKED)
      return
    }
    setError(saveData(next))
  }, [])

  const prevData = useRef(data)
  const pending = useRef(new Map<string, { x: number; y: number }>())
  useEffect(() => { trackPointer() }, [])
  useEffect(() => {
    const before = prevData.current
    prevData.current = data
    for (const [key, origin] of pending.current) {
      const [id, part] = key.includes(':') ? key.split(':') as [string, Part] : [key, 'session' as Part]
      if (isPartDone(data, id, part) && !isPartDone(before, id, part)) {
        const c = celebrationFor(key, before, data)
        try { celebrate(c.level, { origin, text: c.text }) } catch { /* never let a celebration break the diary */ }
      }
    }
    pending.current.clear()
  }, [data])

  useEffect(() => {
    try { navigator.storage?.persist?.().catch(() => undefined) } catch { /* ignore */ }
  }, [])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    if (!writable.current) {
      setError(BLOCKED)
      return
    }
    persist({ ...fn(dataRef.current), updatedAt: new Date().toISOString() })
  }, [persist])

  const setEntry = useCallback((id: string, patch: Partial<Entry>) => {
    update((d) => {
      const session = SESSION_BY_ID[id]
      const prev: Entry = d.entries[id] ?? (session?.kind === 'run-strength'
        ? { completed: false, runDone: false, strengthDone: false }
        : { completed: false })
      const next = mergeEntry(prev, patch)
      return {
        ...d,
        entries: { ...d.entries, [id]: next },
        lastWeights: patch.strength ? rememberWeights(d, next.strength) : d.lastWeights,
      }
    })
  }, [update])

  const complete = useCallback((id: string, part: Part = 'session') => {
    const session = SESSION_BY_ID[id]
    const resolved: Part = session?.kind === 'run-strength' && part === 'session' ? 'run' : part
    pending.current.set(activityKey(id, session?.kind === 'run-strength' ? resolved : 'session'), currentOrigin())
    update((d) => completePart(d, id, session?.kind === 'run-strength' ? resolved : 'session'))
  }, [update])

  const uncomplete = useCallback((id: string, part: Part = 'session') => {
    const session = SESSION_BY_ID[id]
    const resolved: Part = session?.kind === 'run-strength' && part === 'session' ? 'run' : part
    update((d) => uncompletePart(d, id, session?.kind === 'run-strength' ? resolved : 'session'))
  }, [update])

  const toggle = useCallback((id: string, part: Part = 'session') => {
    const session = SESSION_BY_ID[id]
    const resolved: Part = session?.kind === 'run-strength' ? (part === 'session' ? 'run' : part) : 'session'
    if (isPartDone(dataRef.current, id, resolved)) uncomplete(id, resolved)
    else complete(id, resolved)
  }, [complete, uncomplete])

  const setName = useCallback((displayName: string) => update((d) => ({ ...d, displayName: displayName.slice(0, 60) })), [update])
  const setFtp = useCallback((ftp: number) => update((d) => ({ ...d, workingFtp: clampFtp(ftp) })), [update])
  const setReview = useCallback((week: number, review: WeeklyReview) =>
    update((d) => ({ ...d, reviews: { ...d.reviews, [String(week)]: { ...review, week, savedAt: new Date().toISOString() } } })), [update])
  const setIncludeUpper = useCallback((includeUpper: boolean) => update((d) => ({ ...d, includeUpper })), [update])
  const addCustomExercise = useCallback((ex: CustomExercise) =>
    update((d) => ({ ...d, customExercises: [...d.customExercises.filter((c) => c.id !== ex.id), ex].slice(0, 12) })), [update])

  const replaceAll = useCallback((next: AppData) => {
    writable.current = true
    setBlocked(false)
    persist({ ...next, updatedAt: new Date().toISOString() })
  }, [persist])

  const reset = useCallback(() => {
    if (!writable.current) {
      setError(BLOCKED)
      return
    }
    persist(emptyData())
  }, [persist])

  const downloadRescue = useCallback(() => {
    try {
      const raw = initial.current.raw ?? localStorage.getItem('ninety-days-v1') ?? ''
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      a.download = 'ninety-days-rescue.json'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    } catch {
      setError('The backup copy could not be downloaded. The saved data was still left untouched.')
    }
  }, [])

  return {
    data, error, blocked, setError, setEntry, complete, uncomplete, toggle,
    setName, setFtp, setReview, setIncludeUpper, addCustomExercise, replaceAll, reset, downloadRescue,
  }
}

export type Diary = ReturnType<typeof useDiary>

export function useToday(): string {
  const [today, setToday] = useState(todayBerlin())
  useEffect(() => {
    const refresh = () => setToday(todayBerlin())
    const id = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh) }
  }, [])
  return today
}
