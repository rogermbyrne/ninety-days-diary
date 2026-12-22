import { useCallback, useEffect, useRef, useState } from 'react'
import { celebrate, currentOrigin, trackPointer } from './celebrate'
import { todayBerlin } from './dates'
import { completeEntry, rememberWeights, uncompleteEntry } from './entries'
import { celebrationFor } from './stats'
import { clampFtp } from './zones'
import {
  emptyData, loadData, saveData,
  type AppData, type CustomExercise, type Entry, type WeeklyReview,
} from './storage'

export function useDiary() {
  const initial = useRef(loadData())
  const [data, setData] = useState<AppData>(initial.current.data)
  const [error, setError] = useState<string | undefined>(initial.current.error)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    const err = saveData(data)
    setError(err)
  }, [data])

  const prevData = useRef(data)
  const pending = useRef(new Map<string, { x: number; y: number }>())
  useEffect(() => { trackPointer() }, [])
  useEffect(() => {
    const before = prevData.current
    prevData.current = data
    for (const [id, origin] of pending.current) {
      if (data.entries[id]?.completed && !before.entries[id]?.completed) {
        const c = celebrationFor(id, before, data)
        try { celebrate(c.level, { origin, text: c.text }) } catch { /* never let a celebration break the diary */ }
      }
    }
    pending.current.clear()
  }, [data])

  useEffect(() => {
    try { navigator.storage?.persist?.().catch(() => undefined) } catch { /* ignore */ }
  }, [])

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((d) => ({ ...fn(d), updatedAt: new Date().toISOString() }))
  }, [])

  const setEntry = useCallback((id: string, patch: Partial<Entry>) => {
    update((d) => {
      const prev: Entry = d.entries[id] ?? { completed: false }
      const next = { ...prev, ...patch }
      return { ...d, entries: { ...d.entries, [id]: next }, lastWeights: rememberWeights(d, next.strength) }
    })
  }, [update])

  const complete = useCallback((id: string) => {
    pending.current.set(id, currentOrigin())
    update((d) => completeEntry(d, id))
  }, [update])

  const uncomplete = useCallback((id: string) => update((d) => uncompleteEntry(d, id)), [update])

  const toggle = useCallback((id: string) => {
    if (data.entries[id]?.completed) uncomplete(id)
    else complete(id)
  }, [data, complete, uncomplete])

  const setName = useCallback((displayName: string) => update((d) => ({ ...d, displayName: displayName.slice(0, 60) })), [update])
  const setFtp = useCallback((ftp: number) => update((d) => ({ ...d, workingFtp: clampFtp(ftp) })), [update])
  const setReview = useCallback((week: number, review: WeeklyReview) =>
    update((d) => ({ ...d, reviews: { ...d.reviews, [String(week)]: { ...review, week, savedAt: new Date().toISOString() } } })), [update])
  const setIncludeUpper = useCallback((includeUpper: boolean) => update((d) => ({ ...d, includeUpper })), [update])
  const addCustomExercise = useCallback((ex: CustomExercise) =>
    update((d) => ({ ...d, customExercises: [...d.customExercises.filter((c) => c.id !== ex.id), ex].slice(0, 12) })), [update])
  const replaceAll = useCallback((next: AppData) => setData({ ...next }), [])
  const reset = useCallback(() => setData(emptyData()), [])

  return {
    data, error, setError, setEntry, complete, uncomplete, toggle,
    setName, setFtp, setReview, setIncludeUpper, addCustomExercise, replaceAll, reset,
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
