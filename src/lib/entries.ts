import type { Part } from './activities'
import { SESSION_BY_ID, type Session } from './plan'
import type { AppData, Entry, StrengthExerciseLog } from './storage'

function blank(session: Session): Entry {
  if (session.kind === 'run-strength') return { completed: false, runDone: false, strengthDone: false }
  return { completed: false }
}

function withCombinedFlags(session: Session, entry: Entry): Entry {
  if (session.kind !== 'run-strength') return entry
  const runDone = !!entry.runDone
  const strengthDone = !!entry.strengthDone
  const both = runDone && strengthDone
  return {
    ...entry,
    runDone,
    strengthDone,
    completed: both,
    completedAt: both ? (entry.completedAt ?? entry.strengthDoneAt ?? entry.runDoneAt) : entry.completedAt,
  }
}

export function completePart(data: AppData, id: string, part: Part): AppData {
  const session = SESSION_BY_ID[id]
  if (!session) return data
  const prev: Entry = data.entries[id] ?? blank(session)
  const now = new Date().toISOString()
  let next: Entry = { ...prev }

  if (session.kind === 'run-strength' && part !== 'session') {
    if (part === 'run') {
      next.runDone = true
      next.runDoneAt = prev.runDoneAt ?? now
      if (next.runKm === undefined) next.runKm = session.plannedKm
    } else {
      next.strengthDone = true
      next.strengthDoneAt = prev.strengthDoneAt ?? now
    }
    next = withCombinedFlags(session, next)
    if (next.completed && !next.completedAt) next.completedAt = now
  } else {
    next.completed = true
    next.completedAt = prev.completedAt ?? now
    if (session.kind === 'ride' && next.rideMin === undefined) next.rideMin = session.plannedMin
    if (session.kind === 'run' && next.runKm === undefined) next.runKm = session.plannedKm
  }

  return { ...data, entries: { ...data.entries, [id]: next } }
}

export function uncompletePart(data: AppData, id: string, part: Part): AppData {
  const session = SESSION_BY_ID[id]
  const prev = data.entries[id]
  if (!session || !prev) return data
  let next: Entry = { ...prev }
  if (session.kind === 'run-strength' && part !== 'session') {
    if (part === 'run') next.runDone = false
    else next.strengthDone = false
    next = withCombinedFlags(session, next)
    next.completed = false
  } else {
    next.completed = false
  }
  return { ...data, entries: { ...data.entries, [id]: next } }
}

/** Marks every part of a session done. Used when an older screen ticks the whole day. */
export function completeEntry(data: AppData, id: string): AppData {
  const session = SESSION_BY_ID[id]
  if (!session) return data
  if (session.kind === 'run-strength') {
    return completePart(completePart(data, id, 'run'), id, 'strength')
  }
  return completePart(data, id, 'session')
}

export function uncompleteEntry(data: AppData, id: string): AppData {
  const session = SESSION_BY_ID[id]
  if (!session) return data
  if (session.kind === 'run-strength') {
    return uncompletePart(uncompletePart(data, id, 'run'), id, 'strength')
  }
  return uncompletePart(data, id, 'session')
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

/** Apply a details patch without letting an omitted field erase the other part of a combined day. */
export function mergeEntry(prev: Entry, patch: Partial<Entry>): Entry {
  const next: Entry = { ...prev }
  for (const [key, value] of Object.entries(patch) as [keyof Entry, Entry[keyof Entry]][]) {
    if (value !== undefined) (next as unknown as Record<string, unknown>)[key] = value
  }
  return next
}
