import { describe, expect, it } from 'vitest'
import {
  ALL_SESSIONS, CYCLING, MOUNJARO_START, PROGRAMME_END, PROGRAMME_START,
  GLUTE_BRIDGE, STRENGTH_TEMPLATE, TOTAL_WEEKS, TRAINING_SESSIONS, WEEKS, strengthSummary, strengthTemplateFor, weekForDate,
} from '../src/lib/plan'
import { strengthLogsFor } from '../src/lib/strengthLog'

describe('programme plan', () => {
  it('covers 13 Monday-start weeks from 21 Dec 2026 to 20 Mar 2027', () => {
    expect(WEEKS).toHaveLength(TOTAL_WEEKS)
    expect(WEEKS[0].start).toBe(PROGRAMME_START)
    expect(WEEKS[0].end).toBe('2026-12-27')
    expect(WEEKS[12].start).toBe('2027-03-15')
    expect(WEEKS[12].end).toBe(PROGRAMME_END)
    expect(WEEKS[12].partial).toBe(true)
    expect(WEEKS[12].sessions).toHaveLength(6)
    expect(WEEKS[12].sessions[WEEKS[12].sessions.length - 1]?.date).toBe('2027-03-20')
  })

  it('matches the cycling progression totals', () => {
    for (const row of CYCLING) {
      const week = WEEKS[row.week - 1]
      const rideMin = week.sessions.filter((s) => s.kind === 'ride').reduce((n, s) => n + (s.plannedMin ?? 0), 0)
      expect(rideMin).toBe(row.totalMin)
      expect(week.phase).toBe(row.phase)
      expect(week.sessions.find((s) => s.id === `w${row.week}-tue`)?.plannedMin).toBe(row.tueMin)
      expect(week.sessions.find((s) => s.id === `w${row.week}-thu`)?.plannedMin).toBe(row.thuMin)
    }
  })

  it('keeps the week 1 daily pattern', () => {
    const w1 = WEEKS[0].sessions
    expect(w1.map((s) => s.title)).toEqual([
      '5 km easy run',
      '45 min easy cycling',
      '5 km easy run + strength',
      '45 min easy cycling',
      '5 km easy run + strength',
      'Complete rest',
      'Rest',
    ])
    expect(w1[0].date).toBe('2026-12-21')
    expect(w1[1].date).toBe('2026-12-22')
  })

  it('adds Sunday rides from week 5 and marks hold and recovery weeks', () => {
    expect(WEEKS[3].sessions.some((s) => s.kind === 'ride' && s.rideDay === 'sun')).toBe(false)
    expect(WEEKS[4].sessions.find((s) => s.rideDay === 'sun')?.plannedMin).toBe(30)
    expect(WEEKS[2].mounjaroHold).toBe(true)
    expect(WEEKS[3].mounjaroHold).toBe(true)
    expect(WEEKS[7].recovery).toBe(true)
    expect(WEEKS[11].recovery).toBe(true)
    expect(MOUNJARO_START).toBe('2027-01-02')
    expect(weekForDate('2027-01-02')).toBe(2)
  })

  it('preloads the strength template', () => {
    expect(STRENGTH_TEMPLATE.map((e) => `${e.name} ${e.sets}×${e.reps}`)).toEqual([
      'Barbell squats 2×8',
      'Glute bridges 2×12',
      'Reverse lunges 2×8 per leg',
      'Calf raises 2×15',
    ])
    expect(GLUTE_BRIDGE.id).toBe('glute-bridge')
    expect(GLUTE_BRIDGE.id).not.toBe('rdl')
    expect(strengthTemplateFor('2026-12-23').map((e) => `${e.name} ${e.sets}×${e.reps}`)).toEqual([
      'Barbell squats 2×8',
      'Romanian deadlifts 2×8',
      'Reverse lunges 2×8 per leg',
      'Calf raises 2×15',
    ])
    expect(strengthTemplateFor('2026-12-25').map((e) => e.id)).toEqual(['squat', 'glute-bridge', 'lunge', 'calf'])
    expect(strengthTemplateFor('2027-03-19').some((e) => e.id === 'rdl')).toBe(false)
    expect(strengthSummary('2026-12-23')).toBe('Squats, Romanian deadlifts, reverse lunges, calf raises · 2–3 RIR')
    expect(strengthSummary('2026-12-25')).toBe('Squats, glute bridges, reverse lunges, calf raises · 2–3 RIR')
    expect(strengthSummary('2026-12-25')).not.toMatch(/RDL|deadlift/i)
  })

  it('shows Romanian deadlifts when Wednesday strength was ticked with no saved details', () => {
    const logs = strengthLogsFor('2026-12-23', undefined, { rdl: 55, 'glute-bridge': 8 })
    expect(logs.map((row) => row.id)).toEqual(['squat', 'rdl', 'lunge', 'calf'])
    expect(logs.find((row) => row.id === 'rdl')).toMatchObject({
      name: 'Romanian deadlifts',
      sets: [{ weightKg: 55, reps: 8, rir: 2 }, { weightKg: 55, reps: 8, rir: 2 }],
    })
    expect(logs.some((row) => row.id === 'glute-bridge')).toBe(false)
  })

  it('leaves glute bridge values already saved for Wednesday and does not drop them', () => {
    const saved = [{ id: 'glute-bridge', name: 'Glute bridges', sets: [{ reps: 12, rir: 2 }, { reps: 10, rir: 3 }] }]
    const logs = strengthLogsFor('2026-12-23', saved, {})
    expect(logs.find((row) => row.id === 'rdl')?.name).toBe('Romanian deadlifts')
    expect(logs.find((row) => row.id === 'glute-bridge')).toEqual(saved[0])
  })

  it('has unique session ids and training sessions exclude rest days', () => {
    const ids = ALL_SESSIONS.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(TRAINING_SESSIONS.every((s) => !s.isRest)).toBe(true)
    expect(TRAINING_SESSIONS.length).toBeGreaterThan(50)
  })
})
