import { TRAINING_ACTIVITIES, type Activity, type Part } from './activities'
import { daysBetween, type ISODate } from './dates'
import {
  PROGRAMME_END, PROGRAMME_START, SESSION_BY_ID, STARTING_WEIGHT_KG,
  TOTAL_WEEKS, WEEKS, type Session,
} from './plan'
import type { AppData, Entry } from './storage'

export type Status = 'completed' | 'partial' | 'upcoming' | 'today' | 'missed' | 'rest'

export function entryOf(data: AppData, id: string): Entry | undefined {
  return data.entries[id]
}

export function isPartDone(data: AppData, sessionId: string, part: Part): boolean {
  const entry = data.entries[sessionId]
  if (!entry) return false
  const session = SESSION_BY_ID[sessionId]
  if (session?.kind === 'run-strength') {
    if (part === 'run') return entry.runDone ?? entry.completed
    if (part === 'strength') return entry.strengthDone ?? entry.completed
  }
  return !!entry.completed
}

export function isActivityDone(data: AppData, activity: Activity): boolean {
  return isPartDone(data, activity.sessionId, activity.part)
}

export function isDone(data: AppData, id: string): boolean {
  const session = SESSION_BY_ID[id]
  if (session?.kind === 'run-strength') return isPartDone(data, id, 'run') && isPartDone(data, id, 'strength')
  return !!data.entries[id]?.completed
}

export function partStatus(session: Session, data: AppData, today: ISODate, part: Part): Status {
  if (isPartDone(data, session.id, part)) return 'completed'
  if (session.date === today) return 'today'
  if (session.date > today) return 'upcoming'
  if (session.isRest) return 'rest'
  return 'missed'
}

export function statusOf(session: Session, data: AppData, today: ISODate): Status {
  if (session.kind === 'run-strength') {
    const run = isPartDone(data, session.id, 'run')
    const strength = isPartDone(data, session.id, 'strength')
    if (run && strength) return 'completed'
    if (run || strength) return 'partial'
  } else if (isDone(data, session.id)) {
    return 'completed'
  }
  if (session.date === today) return 'today'
  if (session.date > today) return 'upcoming'
  if (session.isRest) return 'rest'
  return 'missed'
}

export function partialLabel(session: Session, data: AppData): string | null {
  if (session.kind !== 'run-strength') return null
  const run = isPartDone(data, session.id, 'run')
  const strength = isPartDone(data, session.id, 'strength')
  if (run && !strength) return 'Run done · strength still open'
  if (strength && !run) return 'Strength done · run still open'
  return null
}

/** Actual ride minutes: logged value, else planned minutes when the ride was ticked off. */
export function rideMinutes(session: Session, entry: Entry | undefined): number {
  if (session.kind !== 'ride') return 0
  if (!entry?.completed) return 0
  if (entry.rideMin !== undefined) return entry.rideMin
  return session.plannedMin ?? 0
}

export function runKm(session: Session, entry: Entry | undefined): number {
  if (session.kind !== 'run' && session.kind !== 'run-strength') return 0
  const runDone = session.kind === 'run-strength' ? (entry?.runDone ?? entry?.completed) : entry?.completed
  if (!runDone) return 0
  if (entry?.runKm !== undefined) return entry.runKm
  return session.plannedKm ?? 0
}

export function missedActivities(data: AppData, today: ISODate): Activity[] {
  return TRAINING_ACTIVITIES.filter((a) => a.date < today && !isActivityDone(data, a))
}

export interface WeekStats {
  week: number
  plannedRideMin: number
  actualRideMin: number
  plannedSessions: number
  completedSessions: number
  weightKg?: number
}

export function weekStats(data: AppData, week: number): WeekStats {
  const w = WEEKS[week - 1]
  const rides = w.sessions.filter((s) => s.kind === 'ride')
  const activities = TRAINING_ACTIVITIES.filter((a) => a.session.week === week)
  return {
    week,
    plannedRideMin: rides.reduce((n, s) => n + (s.plannedMin ?? 0), 0),
    actualRideMin: rides.reduce((n, s) => n + rideMinutes(s, data.entries[s.id]), 0),
    plannedSessions: activities.length,
    completedSessions: activities.filter((a) => isActivityDone(data, a)).length,
    weightKg: data.reviews[String(week)]?.weightKg,
  }
}

export function weeklyChart(data: AppData) {
  return WEEKS.map((w) => {
    const st = weekStats(data, w.number)
    return {
      week: `W${w.number}`,
      planned: st.plannedRideMin,
      actual: st.actualRideMin,
      done: st.completedSessions,
    }
  })
}

export function weightChart(data: AppData) {
  const points: { week: string; kg: number | null }[] = [{ week: 'Start', kg: STARTING_WEIGHT_KG }]
  for (const w of WEEKS) {
    const kg = data.reviews[String(w.number)]?.weightKg
    points.push({ week: `W${w.number}`, kg: kg ?? null })
  }
  return points
}

export function currentStreak(data: AppData, today: ISODate): number {
  const due = TRAINING_ACTIVITIES.filter((a) => a.date <= today)
  let streak = 0
  for (let i = due.length - 1; i >= 0; i--) {
    if (isActivityDone(data, due[i])) streak++
    else break
  }
  return streak
}

export function computeStats(data: AppData, today: ISODate) {
  const completed = TRAINING_ACTIVITIES.filter((a) => isActivityDone(data, a)).length
  const total = TRAINING_ACTIVITIES.length
  const rides = WEEKS.flatMap((w) => w.sessions).filter((s) => s.kind === 'ride')
  const runs = WEEKS.flatMap((w) => w.sessions).filter((s) => s.kind === 'run' || s.kind === 'run-strength')
  const rideMin = rides.reduce((n, s) => n + rideMinutes(s, data.entries[s.id]), 0)
  const plannedRideMin = WEEKS.reduce((n, w) => n + w.cyclingMin, 0)
  const km = runs.reduce((n, s) => n + runKm(s, data.entries[s.id]), 0)
  const daysToEnd = daysBetween(today, PROGRAMME_END)
  const daysToStart = daysBetween(today, PROGRAMME_START)
  const latestWeight = [...WEEKS].reverse().map((w) => data.reviews[String(w.number)]?.weightKg).find((v) => v !== undefined)
  return {
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
    rideMin,
    plannedRideMin,
    runKm: Math.round(km * 10) / 10,
    streak: currentStreak(data, today),
    daysToEnd,
    daysToStart,
    latestWeight: latestWeight ?? STARTING_WEIGHT_KG,
    week: today < PROGRAMME_START ? 1 : today > PROGRAMME_END ? TOTAL_WEEKS : WEEKS.find((w) => today >= w.start && today <= w.end)?.number ?? TOTAL_WEEKS,
  }
}

export function weekComplete(data: AppData, week: number): boolean {
  const activities = TRAINING_ACTIVITIES.filter((a) => a.session.week === week)
  return activities.length > 0 && activities.every((a) => isActivityDone(data, a))
}

export function celebrationFor(key: string, before: AppData, after: AppData): { level: 'small' | 'big' | 'finish'; text?: string } {
  const activity = TRAINING_ACTIVITIES.find((a) => a.key === key)
  const session = activity?.session ?? SESSION_BY_ID[key]
  if (!session) return { level: 'small' }
  const weekDone = weekComplete(after, session.week) && !weekComplete(before, session.week)
  const allDone = TRAINING_ACTIVITIES.every((a) => isActivityDone(after, a)) && !TRAINING_ACTIVITIES.every((a) => isActivityDone(before, a))
  if (allDone) return { level: 'finish', text: '90 days. You looked after the work and the recovery.' }
  if (weekDone) return { level: 'big', text: `Week ${session.week} is in the book.` }
  return { level: 'small' }
}

export function formatMin(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(0)
}

export function shorterThanPlan(session: Session, entry: Entry | undefined): string | null {
  if (session.kind === 'ride') {
    if (!entry?.completed) return null
    if (entry.rideMin !== undefined && session.plannedMin && entry.rideMin < session.plannedMin) {
      return `${session.plannedMin - entry.rideMin} min less than planned`
    }
    return null
  }
  const runDone = session.kind === 'run-strength' ? (entry?.runDone ?? entry?.completed) : entry?.completed
  if (!runDone) return null
  if ((session.kind === 'run' || session.kind === 'run-strength') && entry?.runKm !== undefined && session.plannedKm && entry.runKm < session.plannedKm) {
    const diff = Math.round((session.plannedKm - entry.runKm) * 10) / 10
    return `${diff} km less than planned`
  }
  return null
}

export function completedActivityCount(data: AppData): number {
  return TRAINING_ACTIVITIES.filter((a) => isActivityDone(data, a)).length
}
