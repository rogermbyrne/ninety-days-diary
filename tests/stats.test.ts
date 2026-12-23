import { describe, expect, it } from 'vitest'
import { completeEntry } from '../src/lib/entries'
import { emptyData } from '../src/lib/storage'
import { computeStats, rideMinutes, shorterThanPlan, weekComplete, weekStats, weeklyChart } from '../src/lib/stats'
import { SESSION_BY_ID, TRAINING_SESSIONS } from '../src/lib/plan'

describe('stats', () => {
  it('counts planned cycling minutes and uses logged actuals', () => {
    let data = emptyData()
    const tue = SESSION_BY_ID['w1-tue']
    expect(weekStats(data, 1).plannedRideMin).toBe(90)
    data = completeEntry(data, 'w1-tue')
    expect(rideMinutes(tue, data.entries['w1-tue'])).toBe(45)
    data = { ...data, entries: { ...data.entries, 'w1-tue': { ...data.entries['w1-tue'], rideMin: 30 } } }
    expect(weekStats(data, 1).actualRideMin).toBe(30)
    expect(shorterThanPlan(tue, data.entries['w1-tue'])).toBe('15 min less than planned')
  })

  it('builds a 13-week planned vs actual chart', () => {
    const chart = weeklyChart(emptyData())
    expect(chart).toHaveLength(13)
    expect(chart[0]).toMatchObject({ week: 'W1', planned: 90, actual: 0 })
    expect(chart[10].planned).toBe(225)
    expect(chart[12].planned).toBe(135)
  })

  it('treats a completed week as every training session ticked, not rest days', () => {
    let data = emptyData()
    expect(weekComplete(data, 1)).toBe(false)
    for (const s of TRAINING_SESSIONS.filter((x) => x.week === 1)) data = completeEntry(data, s.id)
    expect(weekComplete(data, 1)).toBe(true)
    const stats = computeStats(data, '2026-12-27')
    expect(stats.completed).toBe(7)
    expect(stats.rideMin).toBe(90)
    expect(stats.runKm).toBe(15)
    expect(stats.total).toBeGreaterThan(70)
  })
})
