import { DEFAULT_FTP, MAX_FTP, MIN_FTP, clampFtp } from './zones'
import { SESSION_BY_ID, TOTAL_WEEKS } from './plan'

export type Effort = 'easy' | 'moderate' | 'hard'
export type Comfort = 1 | 2 | 3 | 4 | 5

export interface StrengthSetLog {
  weightKg?: number
  reps?: number
  rir?: number
}

export interface StrengthExerciseLog {
  id: string
  name: string
  sets: StrengthSetLog[]
}

export interface Entry {
  completed: boolean
  completedAt?: string
  /** Combined run + strength days. Absent on older saves until migration. */
  runDone?: boolean
  runDoneAt?: string
  strengthDone?: boolean
  strengthDoneAt?: string
  rideMin?: number
  avgWatts?: number
  avgHr?: number
  runKm?: number
  runEffort?: Effort
  hipComfort?: Comfort
  ankleComfort?: Comfort
  notes?: string
  runNotes?: string
  strengthNotes?: string
  strength?: StrengthExerciseLog[]
}

export interface WeeklyReview {
  week: number
  weightKg?: number
  soreness?: Comfort
  energy?: Comfort
  mounjaroNotes?: string
  mounjaroDose?: string
  proteinHit?: boolean
  injuryNotes?: string
  savedAt?: string
}

export interface CustomExercise {
  id: string
  name: string
  kind: 'push' | 'pull'
}

export interface AppData {
  version: 1
  displayName: string
  workingFtp: number
  entries: Record<string, Entry>
  reviews: Record<string, WeeklyReview>
  lastWeights: Record<string, number>
  customExercises: CustomExercise[]
  includeUpper: boolean
  updatedAt?: string
}

export const STORAGE_KEY = 'ninety-days-v1'
export const APP_ID = 'ninety-days'

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  key(index: number): string | null
  readonly length: number
}

export function emptyData(): AppData {
  return {
    version: 1,
    displayName: 'Roger',
    workingFtp: DEFAULT_FTP,
    entries: {},
    reviews: {},
    lastWeights: {},
    customExercises: [],
    includeUpper: false,
  }
}

const num = (v: unknown, max: number, min = 0): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : undefined
const str = (v: unknown, max = 5000): string | undefined =>
  typeof v === 'string' ? v.slice(0, max) : undefined
const comfort = (v: unknown): Comfort | undefined =>
  v === 1 || v === 2 || v === 3 || v === 4 || v === 5 ? v : undefined
const flag = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined)

function cleanStrength(raw: unknown): StrengthExerciseLog[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: StrengthExerciseLog[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const x = item as Record<string, unknown>
    const id = str(x.id, 40)
    const name = str(x.name, 80)
    if (!id || !name || !Array.isArray(x.sets)) continue
    const sets: StrengthSetLog[] = []
    for (const s of x.sets.slice(0, 8)) {
      if (!s || typeof s !== 'object') { sets.push({}); continue }
      const set = s as Record<string, unknown>
      sets.push({
        weightKg: num(set.weightKg, 400),
        reps: num(set.reps, 50),
        rir: num(set.rir, 10),
      })
    }
    out.push({ id, name, sets })
  }
  return out.length ? out : undefined
}

function cleanEntry(id: string, e: unknown): Entry {
  if (!e || typeof e !== 'object') throw new Error(`Entry "${id}" is not valid.`)
  const x = e as Record<string, unknown>
  const session = SESSION_BY_ID[id]
  const completedFlag = flag(x.completed)
  const runFlag = flag(x.runDone)
  const strengthFlag = flag(x.strengthDone)
  if (completedFlag === undefined && runFlag === undefined && strengthFlag === undefined) {
    throw new Error(`Entry "${id}" is missing its completed flag.`)
  }
  const effort = x.runEffort
  const entry: Entry = {
    completed: completedFlag ?? false,
    completedAt: str(x.completedAt, 40),
    rideMin: num(x.rideMin, 600),
    avgWatts: num(x.avgWatts, 800),
    avgHr: num(x.avgHr, 230),
    runKm: num(x.runKm, 50),
    runEffort: effort === 'easy' || effort === 'moderate' || effort === 'hard' ? effort : undefined,
    hipComfort: comfort(x.hipComfort),
    ankleComfort: comfort(x.ankleComfort),
    notes: str(x.notes),
    runNotes: str(x.runNotes),
    strengthNotes: str(x.strengthNotes),
    strength: cleanStrength(x.strength),
  }

  if (session?.kind === 'run-strength') {
    // Older backups used one completed flag for the whole combined day.
    const legacyDone = completedFlag === true
    const runDone = runFlag ?? legacyDone
    const strengthDone = strengthFlag ?? legacyDone
    entry.runDone = runDone
    entry.strengthDone = strengthDone
    entry.runDoneAt = str(x.runDoneAt, 40) ?? (runDone ? entry.completedAt : undefined)
    entry.strengthDoneAt = str(x.strengthDoneAt, 40) ?? (strengthDone ? entry.completedAt : undefined)
    entry.completed = runDone && strengthDone
    if (entry.completed && !entry.completedAt) entry.completedAt = entry.strengthDoneAt ?? entry.runDoneAt
  }

  return entry
}

function cleanReview(week: number, raw: unknown): WeeklyReview | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const x = raw as Record<string, unknown>
  return {
    week,
    weightKg: num(x.weightKg, 250, 30),
    soreness: comfort(x.soreness),
    energy: comfort(x.energy),
    mounjaroNotes: str(x.mounjaroNotes),
    mounjaroDose: str(x.mounjaroDose, 80),
    proteinHit: typeof x.proteinHit === 'boolean' ? x.proteinHit : undefined,
    injuryNotes: str(x.injuryNotes),
    savedAt: str(x.savedAt, 40),
  }
}

/** Validates and normalises unknown input. Throws an Error with a friendly message if it isn't diary data. */
export function validateData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('This file does not contain diary data.')
  const r = raw as Record<string, unknown>
  if (r.app !== undefined && r.app !== APP_ID) throw new Error('This file is from a different app.')
  const src = (r.data && typeof r.data === 'object' ? r.data : r) as Record<string, unknown>
  if (src.version !== 1) throw new Error('Unsupported or missing data version.')
  if (!src.entries || typeof src.entries !== 'object') throw new Error('The file is missing the session entries.')

  const entries: Record<string, Entry> = {}
  for (const [id, e] of Object.entries(src.entries as Record<string, unknown>)) {
    if (!SESSION_BY_ID[id]) continue
    entries[id] = cleanEntry(id, e)
  }

  const reviews: Record<string, WeeklyReview> = {}
  if (src.reviews && typeof src.reviews === 'object') {
    for (const [k, v] of Object.entries(src.reviews as Record<string, unknown>)) {
      const n = Number(k)
      if (Number.isInteger(n) && n >= 1 && n <= TOTAL_WEEKS) {
        const review = cleanReview(n, v)
        if (review) reviews[k] = review
      }
    }
  }

  const lastWeights: Record<string, number> = {}
  if (src.lastWeights && typeof src.lastWeights === 'object') {
    for (const [k, v] of Object.entries(src.lastWeights as Record<string, unknown>)) {
      const n = num(v, 400)
      if (n !== undefined) lastWeights[k.slice(0, 40)] = n
    }
  }

  const customExercises: CustomExercise[] = []
  if (Array.isArray(src.customExercises)) {
    for (const item of src.customExercises.slice(0, 12)) {
      if (!item || typeof item !== 'object') continue
      const x = item as Record<string, unknown>
      const id = str(x.id, 40)
      const name = str(x.name, 80)
      if (id && name && (x.kind === 'push' || x.kind === 'pull')) customExercises.push({ id, name, kind: x.kind })
    }
  }

  const ftp = typeof src.workingFtp === 'number' ? clampFtp(src.workingFtp) : DEFAULT_FTP
  if (ftp < MIN_FTP || ftp > MAX_FTP) throw new Error('Working FTP is out of range.')

  return {
    version: 1,
    displayName: str(src.displayName, 60) ?? 'Roger',
    workingFtp: ftp,
    entries,
    reviews,
    lastWeights,
    customExercises,
    includeUpper: src.includeUpper === true,
    updatedAt: str(src.updatedAt, 40),
  }
}

export interface LoadResult {
  data: AppData
  error?: string
  /** False when saved data exists but could not be read. Callers must not write over it. */
  writable: boolean
  raw?: string
}

function backupRaw(store: KeyValueStore, raw: string) {
  try { store.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw) } catch { /* the original key is still left in place */ }
}

export function loadData(store: KeyValueStore = localStorage): LoadResult {
  let raw: string | null = null
  try {
    raw = store.getItem(STORAGE_KEY)
    if (!raw) return { data: emptyData(), writable: true }
    return { data: validateData(JSON.parse(raw)), writable: true, raw }
  } catch (e) {
    if (raw) backupRaw(store, raw)
    else {
      try {
        const again = store.getItem(STORAGE_KEY)
        if (again) { raw = again; backupRaw(store, again) }
      } catch { /* storage itself could not be read */ }
    }
    return {
      data: emptyData(),
      writable: false,
      raw: raw ?? undefined,
      error: `Saved data could not be read (${(e as Error).message}). Nothing was overwritten. A backup copy was kept.`,
    }
  }
}

export function saveData(data: AppData, store: KeyValueStore = localStorage): string | undefined {
  try {
    const json = JSON.stringify(data)
    store.setItem(STORAGE_KEY, json)
    if (store.getItem(STORAGE_KEY) !== json) {
      return 'The diary could not confirm that save. The last change may not be stored. Export a backup in Settings.'
    }
    return undefined
  } catch {
    return 'Could not save to this device. Private browsing or full storage can cause this. Export a backup in Settings.'
  }
}

/** Write migrated data only when the previous save was read successfully. */
export function saveMigrated(loaded: LoadResult, store: KeyValueStore = localStorage): string | undefined {
  if (!loaded.writable || !loaded.raw) return undefined
  const next = JSON.stringify(loaded.data)
  if (next === loaded.raw) return undefined
  return saveData(loaded.data, store)
}

export function listCorruptBackups(store: KeyValueStore = localStorage): string[] {
  const keys: string[] = []
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)
      if (key?.startsWith(`${STORAGE_KEY}-corrupt-`)) keys.push(key)
    }
  } catch { /* ignore */ }
  return keys.sort()
}

export function exportPayload(data: AppData): string {
  return JSON.stringify({ app: APP_ID, exportedAt: new Date().toISOString(), data }, null, 2)
}

export function isHomeScreenApp(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean }
    if (nav.standalone === true) return true
    return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches
  } catch {
    return false
  }
}
