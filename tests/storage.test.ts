import { describe, expect, it } from 'vitest'
import { emptyData, exportPayload, validateData } from '../src/lib/storage'

describe('storage', () => {
  it('round-trips a backup and rejects a foreign file', () => {
    const data = emptyData()
    data.workingFtp = 250
    data.entries['w1-mon'] = { completed: true, runKm: 4.2, notes: 'easy' }
    data.reviews['1'] = { week: 1, weightKg: 103.4, proteinHit: true }
    const parsed = validateData(JSON.parse(exportPayload(data)))
    expect(parsed.workingFtp).toBe(250)
    expect(parsed.entries['w1-mon'].runKm).toBe(4.2)
    expect(parsed.reviews['1'].weightKg).toBe(103.4)
    expect(() => validateData({ app: 'my-mammutmarsch-diary', data })).toThrow(/different app/)
  })

  it('ignores unknown session ids and clamps FTP', () => {
    const parsed = validateData({
      version: 1,
      workingFtp: 999,
      entries: { 'w1-tue': { completed: true, rideMin: 40 }, ghost: { completed: true } },
    })
    expect(parsed.workingFtp).toBe(500)
    expect(parsed.entries['w1-tue'].rideMin).toBe(40)
    expect(parsed.entries.ghost).toBeUndefined()
  })
})
