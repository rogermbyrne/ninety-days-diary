import { daysBetween, type ISODate } from './dates'
import {
  ALL_SESSIONS, PROGRAMME_END, PROGRAMME_START, SESSION_BY_ID, STARTING_WEIGHT_KG,
  TOTAL_WEEKS, TRAINING_SESSIONS, WEEKS, type Session,
} from './plan'
import type { AppData, Entry } from './storage'

export type Status = 'completed' | 'upcoming' | 'today' | 'missed' | 'rest'

export function entryOf(data: AppData, id: string): Entry | undefined {
  return data.entries[id]
}

export function isDone(data: AppData, id: string): boolean {
  return !!data.entries[id]?.completed
}

export function statusOf(session: Session, data: AppData, today: ISODate): Status {
  if (isDone(data, session.id)) return 'completed'
  if (session.date === today) return 'today'
  if (session.date > today) return 'upcoming'
  if (session.isRest) return 'rest'
  return 'missed'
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
  if (!entry?.completed) return 0
  if (entry.runKm !== undefined) return entry.runKm
  return session.plannedKm ?? 0
}

export function missedSessions(data: AppData, today: ISODate): Session[] {
  return TRAINING_SESSIONS.filter((s) => s.date < today && !isDone(data, s.id))
}

export function upcomingSessions(data: AppData, today: ISODate): Session[] {
  return ALL_SESSIONS.filter((s) => s.date >= today && !isDone(data, s.id))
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
  const training = w.sessions.filter((s) => !s.isRest)
  return {
    week,
    plannedRideMin: rides.reduce((n, s) => n + (s.plannedMin ?? 0), 0),
    actualRideMin: rides.reduce((n, s) => n + rideMinutes(s, data.entries[s.id]), 0),
    plannedSessions: training.length,
    completedSessions: training.filter((s) => isDone(data, s.id)).length,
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
  const due = TRAINING_SESSIONS.filter((s) => s.date <= today)
  let streak = 0
  for (let i = due.length - 1; i >= 0; i--) {
    if (isDone(data, due[i].id)) streak++
    else break
  }
  return streak
}

export function computeStats(data: AppData, today: ISODate) {
  const completed = TRAINING_SESSIONS.filter((s) => isDone(data, s.id)).length
  const total = TRAINING_SESSIONS.length
  const rideMin = TRAINING_SESSIONS.reduce((n, s) => n + rideMinutes(s, data.entries[s.id]), 0)
  const plannedRideMin = WEEKS.reduce((n, w) => n + w.cyclingMin, 0)
  const km = TRAINING_SESSIONS.reduce((n, s) => n + runKm(s, data.entries[s.id]), 0)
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
  const training = WEEKS[week - 1]?.sessions.filter((s) => !s.isRest) ?? []
  return training.length > 0 && training.every((s) => isDone(data, s.id))
}

export function celebrationFor(id: string, before: AppData, after: AppData): { level: 'small' | 'big' | 'finish'; text?: string } {
  const session = SESSION_BY_ID[id]
  if (!session) return { level: 'small' }
  const weekDone = weekComplete(after, session.week) && !weekComplete(before, session.week)
  const allDone = TRAINING_SESSIONS.every((s) => isDone(after, s.id)) && !TRAINING_SESSIONS.every((s) => isDone(before, s.id))
  if (allDone) return { level: 'finish', text: '90 days. You looked after the work and the recovery.' }
  if (weekDone) return { level: 'big', text: `Week ${session.week} is in the book.` }
  return { level: 'small' }
}

export function formatMin(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(0)
}

export function shorterThanPlan(session: Session, entry: Entry | undefined): string | null {
  if (!entry?.completed) return null
  if (session.kind === 'ride' && entry.rideMin !== undefined && session.plannedMin && entry.rideMin < session.plannedMin) {
    return `${session.plannedMin - entry.rideMin} min less than planned`
  }
  if ((session.kind === 'run' || session.kind === 'run-strength') && entry.runKm !== undefined && session.plannedKm && entry.runKm < session.plannedKm) {
    const diff = Math.round((session.plannedKm - entry.runKm) * 10) / 10
    return `${diff} km less than planned`
  }
  return null
}
