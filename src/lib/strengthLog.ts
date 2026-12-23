import { OPTIONAL_UPPER, strengthTemplateFor, type StrengthExercise } from './plan'
import type { CustomExercise, StrengthExerciseLog } from './storage'

export function plannedExercises(date: string, includeUpper: boolean, customExercises: CustomExercise[]): StrengthExercise[] {
  return [
    ...strengthTemplateFor(date),
    ...(includeUpper ? OPTIONAL_UPPER : []),
    ...customExercises.map((c) => ({
      id: c.id, name: c.name, sets: 2, reps: '8', notes: 'Optional upper body; 2–3 RIR', optional: true, kind: c.kind,
    })),
  ]
}

export function blankStrengthLog(exercise: StrengthExercise, lastWeights: Record<string, number>): StrengthExerciseLog {
  // Only this exercise's own last weight. A remembered deadlift weight must never fill glute bridges.
  const remembered = lastWeights[exercise.id]
  return {
    id: exercise.id,
    name: exercise.name,
    sets: Array.from({ length: exercise.sets }, () => ({
      weightKg: remembered,
      reps: Number.parseInt(exercise.reps, 10) || undefined,
      rir: 2,
    })),
  }
}

/**
 * Build the strength sheet for a session date.
 * A tick with no saved exercise details uses that day's plan and does not invent a different exercise.
 * Saved rows stay as they are, including glute bridges or Romanian deadlifts already logged.
 */
export function strengthLogsFor(
  date: string,
  existing: StrengthExerciseLog[] | undefined,
  lastWeights: Record<string, number>,
  includeUpper = false,
  customExercises: CustomExercise[] = [],
): StrengthExerciseLog[] {
  const planned = plannedExercises(date, includeUpper, customExercises)
  if (!existing?.length) return planned.map((exercise) => blankStrengthLog(exercise, lastWeights))
  const byId = new Map(existing.map((row) => [row.id, row]))
  const merged = planned.map((exercise) => byId.get(exercise.id) ?? blankStrengthLog(exercise, lastWeights))
  for (const row of existing) {
    if (!merged.some((item) => item.id === row.id)) merged.push(row)
  }
  return merged
}
