import { addDays, dayName, type ISODate } from './dates'
import { ridePrescription, type RidePrescription } from './zones'

export const PROGRAMME_NAME = '90-Day Winter Training Programme'
export const PROGRAMME_START: ISODate = '2026-12-21'
export const PROGRAMME_END: ISODate = '2027-03-20'
export const MOUNJARO_START: ISODate = '2027-01-02'
export const TOTAL_WEEKS = 13
export const RUN_KM = 5
export const STARTING_WEIGHT_KG = 104
export const PROTEIN_TARGET = '140–170 g'
export const ATHLETE_NAME = 'Roger'

export type SessionKind = 'run' | 'ride' | 'run-strength' | 'rest'
export type RideDay = 'tue' | 'thu' | 'sun'

export interface CyclingWeek {
  week: number
  starting: ISODate
  tueMin: number
  thuMin: number
  sunMin: number | null
  totalMin: number
  phase: string
}

/** Exact cycling progression from the programme data. */
export const CYCLING: CyclingWeek[] = [
  { week: 1, starting: '2026-12-21', tueMin: 45, thuMin: 45, sunMin: 0, totalMin: 90, phase: 'Dec/Jan Easy Aerobic' },
  { week: 2, starting: '2026-12-28', tueMin: 45, thuMin: 50, sunMin: 0, totalMin: 95, phase: 'Dec/Jan Easy Aerobic' },
  { week: 3, starting: '2027-01-04', tueMin: 45, thuMin: 50, sunMin: 0, totalMin: 95, phase: 'Mounjaro Hold (Wk 1)' },
  { week: 4, starting: '2027-01-11', tueMin: 45, thuMin: 50, sunMin: 0, totalMin: 95, phase: 'Mounjaro Hold (Wk 2)' },
  { week: 5, starting: '2027-01-18', tueMin: 50, thuMin: 50, sunMin: 30, totalMin: 130, phase: 'Jan Aerobic Build' },
  { week: 6, starting: '2027-01-25', tueMin: 55, thuMin: 55, sunMin: 35, totalMin: 145, phase: 'Jan Aerobic Build' },
  { week: 7, starting: '2027-02-01', tueMin: 60, thuMin: 60, sunMin: 45, totalMin: 165, phase: 'Feb Z2 + Intro Tempo' },
  { week: 8, starting: '2027-02-08', tueMin: 45, thuMin: 45, sunMin: 30, totalMin: 120, phase: 'Recovery Week' },
  { week: 9, starting: '2027-02-15', tueMin: 60, thuMin: 60, sunMin: 60, totalMin: 180, phase: 'Feb Z2 + Tempo' },
  { week: 10, starting: '2027-02-22', tueMin: 60, thuMin: 60, sunMin: 75, totalMin: 195, phase: 'Feb/Mar Endurance' },
  { week: 11, starting: '2027-03-01', tueMin: 60, thuMin: 75, sunMin: 90, totalMin: 225, phase: 'Mar Endurance Peak' },
  { week: 12, starting: '2027-03-08', tueMin: 45, thuMin: 45, sunMin: 60, totalMin: 150, phase: 'Recovery Week' },
  { week: 13, starting: '2027-03-15', tueMin: 60, thuMin: 75, sunMin: null, totalMin: 135, phase: 'Mar Final Partial Week' },
]

export interface StrengthExercise {
  id: string
  name: string
  sets: number
  reps: string
  notes: string
  optional?: boolean
  kind?: 'lower' | 'push' | 'pull'
}

/** Strength sessions from this date use glute bridges instead of Romanian deadlifts. */
export const GLUTE_BRIDGE_FROM: ISODate = '2026-12-25'

export const ROMANIAN_DEADLIFT: StrengthExercise = {
  id: 'rdl', name: 'Romanian deadlifts', sets: 2, reps: '8', notes: '2–3 RIR; never to failure', kind: 'lower',
}

export const GLUTE_BRIDGE: StrengthExercise = {
  id: 'glute-bridge',
  name: 'Glute bridges',
  sets: 2,
  reps: '12',
  notes: 'Bodyweight to start. Heels a bit further from the hips to work the hamstrings. Pause 1 second at the top. 2–3 RIR, never to failure. Weight is optional.',
  kind: 'lower',
}

const SQUAT: StrengthExercise = { id: 'squat', name: 'Barbell squats', sets: 2, reps: '8', notes: 'Light, manageable resistance; 2–3 RIR; prioritise technique', kind: 'lower' }
const LUNGE: StrengthExercise = { id: 'lunge', name: 'Reverse lunges', sets: 2, reps: '8 per leg', notes: '2–3 RIR; watch hip/ankle', kind: 'lower' }
const CALF: StrengthExercise = { id: 'calf', name: 'Calf raises', sets: 2, reps: '15', notes: 'Controlled tempo', kind: 'lower' }

/** Planned lower-body work for a session date. Earlier dates keep the original deadlift. */
export function strengthTemplateFor(date: ISODate): StrengthExercise[] {
  const hinge = date >= GLUTE_BRIDGE_FROM ? GLUTE_BRIDGE : ROMANIAN_DEADLIFT
  return [SQUAT, hinge, LUNGE, CALF]
}

export function strengthSummary(date: ISODate): string {
  const hinge = date >= GLUTE_BRIDGE_FROM ? 'glute bridges' : 'Romanian deadlifts'
  return `Squats, ${hinge}, reverse lunges, calf raises · 2–3 RIR`
}

/** Template from the glute-bridge switch date onward. Earlier strength days still use Romanian deadlifts. */
export const STRENGTH_TEMPLATE: StrengthExercise[] = strengthTemplateFor(GLUTE_BRIDGE_FROM)

/** Exercises that may still appear in saved logs after a plan change. */
export const KNOWN_STRENGTH: StrengthExercise[] = [SQUAT, ROMANIAN_DEADLIFT, GLUTE_BRIDGE, LUNGE, CALF]

export const OPTIONAL_UPPER: StrengthExercise[] = [
  { id: 'push', name: 'Push-ups or dumbbell press', sets: 2, reps: '8', notes: 'Optional upper-body push; 2–3 RIR', optional: true, kind: 'push' },
  { id: 'pull', name: 'Dumbbell or kettlebell row', sets: 2, reps: '8', notes: 'Optional upper-body pull; 2–3 RIR', optional: true, kind: 'pull' },
]

export interface Session {
  id: string
  week: number
  date: ISODate
  day: string
  kind: SessionKind
  title: string
  plannedMin?: number
  plannedKm?: number
  rideDay?: RideDay
  hasStrength: boolean
  isRest: boolean
  restLabel?: string
}

export interface Week {
  number: number
  start: ISODate
  end: ISODate
  phase: string
  cyclingMin: number
  recovery: boolean
  mounjaroHold: boolean
  partial: boolean
  sessions: Session[]
}

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

function rideTitle(minutes: number, week: number, day: RideDay): string {
  const recovery = week === 8 || week === 12
  if (week <= 6 || recovery) return `${minutes} min easy cycling`
  if (day === 'thu' && week <= 10) return `${minutes} min tempo cycling`
  if (day === 'thu' && week >= 11) return `${minutes} min tempo cycling`
  if (week <= 10) return `${minutes} min Z2 cycling`
  return `${minutes} min endurance cycling`
}

function buildWeeks(): Week[] {
  return CYCLING.map((c) => {
    const start = c.starting
    const lastOffset = c.week === 13 ? 5 : 6 // week 13 ends Saturday 20 March
    const sessions: Session[] = []
    for (let i = 0; i <= lastOffset; i++) {
      const date = addDays(start, i)
      const key = DAY_KEYS[i]
      const day = dayName(date)
      const id = `w${c.week}-${key}`
      if (key === 'mon') {
        sessions.push({ id, week: c.week, date, day, kind: 'run', title: `${RUN_KM} km easy run`, plannedKm: RUN_KM, hasStrength: false, isRest: false })
      } else if (key === 'tue' || key === 'thu' || (key === 'sun' && (c.sunMin ?? 0) > 0)) {
        const minutes = key === 'tue' ? c.tueMin : key === 'thu' ? c.thuMin : (c.sunMin ?? 0)
        sessions.push({
          id, week: c.week, date, day, kind: 'ride', title: rideTitle(minutes, c.week, key),
          plannedMin: minutes, rideDay: key, hasStrength: false, isRest: false,
        })
      } else if (key === 'wed' || key === 'fri') {
        sessions.push({
          id, week: c.week, date, day, kind: 'run-strength',
          title: `${RUN_KM} km easy run + strength`, plannedKm: RUN_KM, hasStrength: true, isRest: false,
        })
      } else if (key === 'sat') {
        sessions.push({ id, week: c.week, date, day, kind: 'rest', title: 'Complete rest', hasStrength: false, isRest: true, restLabel: 'Complete rest' })
      } else {
        sessions.push({ id, week: c.week, date, day, kind: 'rest', title: 'Rest', hasStrength: false, isRest: true, restLabel: 'Rest' })
      }
    }
    return {
      number: c.week,
      start,
      end: addDays(start, lastOffset),
      phase: c.phase,
      cyclingMin: c.totalMin,
      recovery: c.week === 8 || c.week === 12,
      mounjaroHold: c.week === 3 || c.week === 4,
      partial: c.week === 13,
      sessions,
    }
  })
}

export const WEEKS: Week[] = buildWeeks()
export const ALL_SESSIONS: Session[] = WEEKS.flatMap((w) => w.sessions)
export const TRAINING_SESSIONS: Session[] = ALL_SESSIONS.filter((s) => !s.isRest)
export const SESSION_BY_ID: Record<string, Session> = Object.fromEntries(ALL_SESSIONS.map((s) => [s.id, s]))
export const WEEK_BY_NUMBER: Record<number, Week> = Object.fromEntries(WEEKS.map((w) => [w.number, w]))

export function weekForDate(d: ISODate): number {
  if (d < PROGRAMME_START) return 1
  const w = WEEKS.find((wk) => d >= wk.start && d <= wk.end)
  return w ? w.number : TOTAL_WEEKS
}

export function sessionsForWeek(week: number): Session[] {
  return WEEK_BY_NUMBER[week]?.sessions ?? []
}

export function rideFor(session: Session, ftp: number): RidePrescription | null {
  if (session.kind !== 'ride' || !session.plannedMin || !session.rideDay) return null
  return ridePrescription({ ftp, minutes: session.plannedMin, week: session.week, day: session.rideDay })
}

export function phaseTone(week: Week): string {
  if (week.recovery) return 'Recovery'
  if (week.mounjaroHold) return 'Mounjaro hold'
  if (week.number <= 2) return 'Easy aerobic'
  if (week.number <= 6) return 'Aerobic build'
  if (week.number <= 10) return 'Z2 + tempo'
  return 'Endurance'
}

export const RUN_HINT = 'Easy conversational pace. Shorten it if the hips or ankles ask for that.'
export const STRENGTH_HINT = '2–3 reps in reserve. Technique first, never to failure.'
export const REST_HINT = 'Rest is part of the plan. A quiet day still counts as looking after yourself.'
export const MOUNJARO_HINT = 'Mounjaro starts 2 January. Hold the training steady while you see how you tolerate it.'
