import { describe, expect, it } from 'vitest'
import { rideFor, WEEKS } from '../src/lib/plan'
import { allZones, formatWatts, ridePrescription } from '../src/lib/zones'

describe('watt zones from Working FTP', () => {
  it('matches the 240 W programme table', () => {
    const z = allZones(240)
    expect(formatWatts(z.decJanEasy)).toBe('120–156 W')
    expect(formatWatts(z.febZ2)).toBe('144–168 W')
    expect(formatWatts(z.febTempo)).toBe('180–192 W')
    expect(formatWatts(z.marTempo)).toBe('180–204 W')
  })

  it('recalculates every zone when Working FTP changes', () => {
    const z = allZones(200)
    expect(z.decJanEasy).toMatchObject({ low: 100, high: 130 })
    expect(z.febZ2).toMatchObject({ low: 120, high: 140 })
    expect(z.febTempo).toMatchObject({ low: 150, high: 160 })
    expect(z.marTempo).toMatchObject({ low: 150, high: 170 })
  })

  it('shows the opening 45-minute breakdown at 240 W', () => {
    const rx = ridePrescription({ ftp: 240, minutes: 45, week: 1, day: 'tue' })
    expect(rx.blocks.map((b) => `${b.minutes}m ${b.watts.low}-${b.watts.high}`)).toEqual([
      '5m 100-130',
      '35m 140-156',
      '5m 100-120',
    ])
    expect(rx.summary).toContain('5m 100–130 W')
    expect(rx.summary).toContain('35m 140–156 W')
    expect(rx.summary).toContain('5m 100–120 W')
  })

  it('scales the opener when FTP changes', () => {
    const rx = ridePrescription({ ftp: 200, minutes: 45, week: 1, day: 'thu' })
    expect(rx.blocks[0].watts).toEqual({ low: 83, high: 108 })
    expect(rx.blocks[1].watts).toEqual({ low: 117, high: 130 })
    expect(rx.blocks[2].watts).toEqual({ low: 83, high: 100 })
  })

  it('uses February Thursday tempo and keeps recovery weeks easier', () => {
    const thu = rideFor(WEEKS[6].sessions.find((s) => s.rideDay === 'thu')!, 240)!
    expect(thu.zone).toBe('febTempo')
    expect(thu.target).toMatchObject({ low: 180, high: 192 })
    const recoveryThu = rideFor(WEEKS[7].sessions.find((s) => s.rideDay === 'thu')!, 240)!
    expect(recoveryThu.zone).toBe('febZ2')
    const marThu = rideFor(WEEKS[10].sessions.find((s) => s.rideDay === 'thu')!, 240)!
    expect(marThu.zone).toBe('marTempo')
    expect(marThu.target).toMatchObject({ low: 180, high: 204 })
  })
})
