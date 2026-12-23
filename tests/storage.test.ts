import { describe, expect, it } from 'vitest'
import { completePart, uncompletePart } from '../src/lib/entries'
import { computeStats, isPartDone, weekComplete } from '../src/lib/stats'
import { emptyData, exportPayload, loadData, saveData, validateData, type KeyValueStore } from '../src/lib/storage'

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    get length() { return Object.keys(data).length },
    key(index: number) { return Object.keys(data)[index] ?? null },
    getItem(key: string) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null },
    setItem(key: string, value: string) { data[key] = value },
  }
}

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

  it('migrates a ticked combined day to both parts and keeps the logged details', () => {
    const parsed = validateData({
      version: 1,
      workingFtp: 240,
      entries: {
        'w1-wed': {
          completed: true,
          completedAt: '2026-12-23T18:00:00.000Z',
          runKm: 4.6,
          runEffort: 'easy',
          hipComfort: 4,
          ankleComfort: 3,
          notes: 'felt steady',
          strength: [{ id: 'squat', name: 'Barbell squats', sets: [{ weightKg: 40, reps: 8, rir: 2 }] }],
        },
      },
      lastWeights: { squat: 40 },
    })
    const wed = parsed.entries['w1-wed']
    expect(wed.completed).toBe(true)
    expect(wed.runDone).toBe(true)
    expect(wed.strengthDone).toBe(true)
    expect(wed.runKm).toBe(4.6)
    expect(wed.runEffort).toBe('easy')
    expect(wed.hipComfort).toBe(4)
    expect(wed.notes).toBe('felt steady')
    expect(wed.strength?.[0].sets[0].weightKg).toBe(40)
    expect(parsed.lastWeights.squat).toBe(40)
  })

  it('keeps details on an unticked combined day without marking either part done', () => {
    const parsed = validateData({
      version: 1,
      entries: {
        'w1-fri': {
          completed: false,
          runKm: 5,
          strength: [{ id: 'rdl', name: 'Romanian deadlifts', sets: [{ weightKg: 50, reps: 8, rir: 3 }] }],
        },
      },
    })
    expect(parsed.entries['w1-fri'].runDone).toBe(false)
    expect(parsed.entries['w1-fri'].strengthDone).toBe(false)
    expect(parsed.entries['w1-fri'].completed).toBe(false)
    expect(parsed.entries['w1-fri'].runKm).toBe(5)
    expect(parsed.entries['w1-fri'].strength?.[0].sets[0].weightKg).toBe(50)
    expect(parsed.entries['w1-fri'].strength?.[0].id).toBe('rdl')
    expect(parsed.entries['w1-fri'].strength?.[0].name).toBe('Romanian deadlifts')
  })

  it('imports an old backup that logged Romanian deadlifts without rewriting that exercise', () => {
    const parsed = validateData({
      app: 'ninety-days',
      data: {
        version: 1,
        workingFtp: 240,
        entries: {
          'w1-wed': {
            completed: false,
            runDone: true,
            strengthDone: false,
            strength: [
              { id: 'squat', name: 'Barbell squats', sets: [{ weightKg: 40, reps: 8, rir: 2 }] },
              { id: 'rdl', name: 'Romanian deadlifts', sets: [{ weightKg: 55, reps: 8, rir: 3 }] },
            ],
          },
        },
        lastWeights: { squat: 40, rdl: 55 },
      },
    })
    expect(parsed.entries['w1-wed'].strength?.map((row) => row.id)).toEqual(['squat', 'rdl'])
    expect(parsed.lastWeights.rdl).toBe(55)
    expect(parsed.lastWeights['glute-bridge']).toBeUndefined()
    expect(parsed.entries['w1-wed'].strengthDone).toBe(false)
  })

  it('does not treat a failed load as an empty diary that can be saved over', () => {
    const saved = JSON.stringify({
      version: 1,
      workingFtp: 240,
      entries: { 'w1-tue': { completed: true, rideMin: 45 } },
    })
    const store = memoryStore({ 'ninety-days-v1': saved.replace('"version":1', '"version":99') })
    const loaded = loadData(store)
    expect(loaded.writable).toBe(false)
    expect(loaded.data.entries['w1-tue']).toBeUndefined()
    expect(store.getItem('ninety-days-v1')).toContain('"w1-tue"')
    expect(Object.keys(store.data).some((k) => k.startsWith('ninety-days-v1-corrupt-'))).toBe(true)
  })

  it('confirms a save by reading it back', () => {
    const store = memoryStore()
    const data = emptyData()
    data.entries['w1-tue'] = { completed: true, rideMin: 45 }
    expect(saveData(data, store)).toBeUndefined()
    expect(JSON.parse(store.getItem('ninety-days-v1') ?? '{}').entries['w1-tue'].completed).toBe(true)
  })
})

describe('separate run and strength', () => {
  it('lets the run be ticked without ticking strength, and counts them separately', () => {
    let data = emptyData()
    data = completePart(data, 'w1-wed', 'run')
    expect(isPartDone(data, 'w1-wed', 'run')).toBe(true)
    expect(isPartDone(data, 'w1-wed', 'strength')).toBe(false)
    expect(data.entries['w1-wed'].completed).toBe(false)
    expect(data.entries['w1-wed'].runKm).toBe(5)
    expect(computeStats(data, '2026-12-23').completed).toBe(1)
    expect(computeStats(data, '2026-12-23').runKm).toBe(5)

    data = {
      ...data,
      entries: {
        ...data.entries,
        'w1-wed': {
          ...data.entries['w1-wed'],
          strength: [{ id: 'squat', name: 'Barbell squats', sets: [{ weightKg: 42, reps: 8, rir: 2 }] }],
        },
      },
    }
    data = uncompletePart(data, 'w1-wed', 'run')
    expect(data.entries['w1-wed'].strength?.[0].sets[0].weightKg).toBe(42)
    expect(isPartDone(data, 'w1-wed', 'strength')).toBe(false)

    data = completePart(data, 'w1-wed', 'strength')
    expect(isPartDone(data, 'w1-wed', 'run')).toBe(false)
    expect(isPartDone(data, 'w1-wed', 'strength')).toBe(true)
    expect(data.entries['w1-wed'].runKm).toBe(5)
    expect(weekComplete(data, 1)).toBe(false)
  })
})
