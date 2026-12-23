import { TRAINING_SESSIONS, type Session } from './plan'

export type Part = 'session' | 'run' | 'strength'

export interface Activity {
  key: string
  sessionId: string
  part: Part
  date: string
  session: Session
  title: string
}

export function activitiesOf(session: Session): Activity[] {
  if (session.isRest) return []
  if (session.kind === 'run-strength') {
    return [
      { key: `${session.id}:run`, sessionId: session.id, part: 'run', date: session.date, session, title: `${session.plannedKm ?? 5} km easy run` },
      { key: `${session.id}:strength`, sessionId: session.id, part: 'strength', date: session.date, session, title: 'Strength' },
    ]
  }
  return [{ key: session.id, sessionId: session.id, part: 'session', date: session.date, session, title: session.title }]
}

/** Every planned run, ride and strength session. Combined days count as two activities. */
export const TRAINING_ACTIVITIES: Activity[] = TRAINING_SESSIONS.flatMap(activitiesOf)

export function activityKey(sessionId: string, part: Part): string {
  return part === 'session' ? sessionId : `${sessionId}:${part}`
}
