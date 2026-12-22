import { SESSION_BY_ID } from './plan'
import type { AppData, Entry, StrengthExerciseLog } from './storage'

export function completeEntry(data: AppData, id: string): AppData {
  const session = SESSION_BY_ID[id]
  if (!session) return data
  const prev: Entry = data.entries[id] ?? { completed: false }
  const next: Entry = {
    ...prev,
    completed: true,
    completedAt: prev.completedAt ?? new Date().toISOString(),
  }
  if (session.kind === 'ride' && next.rideMin === undefined) next.rideMin = session.plannedMin
  if ((session.kind === 'run' || session.kind === 'run-strength') && next.runKm === undefined) next.runKm = session.plannedKm
  return { ...data, entries: { ...data.entries, [id]: next } }
}

export function uncompleteEntry(data: AppData, id: string): AppData {
  const prev = data.entries[id]
  if (!prev) return data
  return { ...data, entries: { ...data.entries, [id]: { ...prev, completed: false } } }
}

export function rememberWeights(data: AppData, logs: StrengthExerciseLog[] | undefined): Record<string, number> {
  if (!logs) return data.lastWeights
  const next = { ...data.lastWeights }
  for (const ex of logs) {
    const last = [...ex.sets].reverse().find((s) => s.weightKg !== undefined)
    if (last?.weightKg !== undefined) next[ex.id] = last.weightKg
  }
  return next
}
