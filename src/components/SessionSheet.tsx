import { CheckCircle2, Plus, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Part } from '../lib/activities'
import { formatLong } from '../lib/dates'
import {
  KNOWN_STRENGTH, OPTIONAL_UPPER, REST_HINT, RUN_HINT, SESSION_BY_ID, STRENGTH_HINT,
  rideFor, strengthTemplateFor, type StrengthExercise,
} from '../lib/plan'
import { isPartDone, partialLabel, shorterThanPlan, statusOf } from '../lib/stats'
import type { Comfort, Effort, Entry, StrengthExerciseLog } from '../lib/storage'
import type { Diary } from '../lib/useDiary'
import { StatusPill } from './ui'

function exercisePlan(diary: Diary, date: string): StrengthExercise[] {
  return [
    ...strengthTemplateFor(date),
    ...(diary.data.includeUpper ? OPTIONAL_UPPER : []),
    ...diary.data.customExercises.map((c) => ({
      id: c.id, name: c.name, sets: 2, reps: '8', notes: 'Optional upper body; 2–3 RIR', optional: true, kind: c.kind,
    })),
  ]
}

function blankLog(diary: Diary, ex: StrengthExercise): StrengthExerciseLog {
  // Only this exercise's own last weight. A remembered deadlift weight must never fill glute bridges.
  const remembered = diary.data.lastWeights[ex.id]
  return {
    id: ex.id,
    name: ex.name,
    sets: Array.from({ length: ex.sets }, () => ({
      weightKg: remembered,
      reps: Number.parseInt(ex.reps, 10) || undefined,
      rir: 2,
    })),
  }
}

function defaultLogs(diary: Diary, date: string, existing?: StrengthExerciseLog[]): StrengthExerciseLog[] {
  const planned = exercisePlan(diary, date)
  if (!existing?.length) return planned.map((ex) => blankLog(diary, ex))
  const byId = new Map(existing.map((row) => [row.id, row]))
  const merged = planned.map((ex) => byId.get(ex.id) ?? blankLog(diary, ex))
  // Keep anything already logged that is no longer in the plan, including Romanian deadlifts.
  for (const row of existing) {
    if (!merged.some((m) => m.id === row.id)) merged.push(row)
  }
  return merged
}

function loggedRow(row: StrengthExerciseLog): boolean {
  return row.sets.some((set) => set.weightKg !== undefined || set.reps !== undefined || set.rir !== undefined)
}

function syncOptionalLogs(diary: Diary, date: string, rows: StrengthExerciseLog[]): StrengthExerciseLog[] {
  const planned = exercisePlan(diary, date)
  const plannedIds = new Set(planned.map((ex) => ex.id))
  const kept = rows.filter((row) => plannedIds.has(row.id) || loggedRow(row))
  const next = [...kept]
  for (const ex of planned) {
    if (!next.some((row) => row.id === ex.id)) next.push(blankLog(diary, ex))
  }
  return next
}

export function SessionSheet({ id, diary, today, onClose }: { id: string; diary: Diary; today: string; onClose: () => void }) {
  const s = SESSION_BY_ID[id]
  const e = diary.data.entries[id]
  const status = statusOf(s, diary.data, today)
  const combined = s.kind === 'run-strength'
  const ride = rideFor(s, diary.data.workingFtp)
  const [rideMin, setRideMin] = useState(e?.rideMin !== undefined ? String(e.rideMin) : s.plannedMin ? String(s.plannedMin) : '')
  const [watts, setWatts] = useState(e?.avgWatts !== undefined ? String(e.avgWatts) : '')
  const [hr, setHr] = useState(e?.avgHr !== undefined ? String(e.avgHr) : '')
  const [runKm, setRunKm] = useState(e?.runKm !== undefined ? String(e.runKm) : s.plannedKm ? String(s.plannedKm) : '')
  const [effort, setEffort] = useState<Effort | undefined>(e?.runEffort)
  const [hip, setHip] = useState<Comfort | undefined>(e?.hipComfort)
  const [ankle, setAnkle] = useState<Comfort | undefined>(e?.ankleComfort)
  const [notes, setNotes] = useState(e?.notes ?? '')
  const [runNotes, setRunNotes] = useState(e?.runNotes ?? e?.notes ?? '')
  const [strengthNotes, setStrengthNotes] = useState(e?.strengthNotes ?? '')
  const [strength, setStrength] = useState<StrengthExerciseLog[]>(() => defaultLogs(diary, s.date, e?.strength))
  useEffect(() => {
    if (!s.hasStrength) return
    setStrength((rows) => syncOptionalLogs(diary, s.date, rows))
  }, [diary.data.includeUpper, diary.data.customExercises, s.hasStrength, s.date]) // eslint-disable-line react-hooks/exhaustive-deps
  const [customName, setCustomName] = useState('')
  const [customKind, setCustomKind] = useState<'push' | 'pull'>('push')
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panel.current?.focus()
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  const parseNum = (v: string) => {
    if (v.trim() === '') return undefined
    const n = Number(v.replace(',', '.'))
    return Number.isFinite(n) ? n : NaN
  }

  const flash = (label: string) => {
    setSaved(label)
    window.setTimeout(() => setSaved(null), 1600)
  }

  const runPatch = (): { ok: true; patch: Partial<Entry> } | { ok: false; msg: string } => {
    const kmVal = parseNum(runKm)
    if (kmVal !== undefined && (!Number.isFinite(kmVal) || kmVal < 0 || kmVal > 50)) {
      return { ok: false, msg: 'Run distance should be between 0 and 50 km.' }
    }
    return {
      ok: true,
      patch: {
        runKm: kmVal,
        runEffort: effort,
        hipComfort: hip,
        ankleComfort: ankle,
        runNotes: runNotes.trim() ? runNotes : undefined,
      },
    }
  }

  const strengthPatch = (): Partial<Entry> => ({
    strength,
    strengthNotes: strengthNotes.trim() ? strengthNotes : undefined,
  })

  const sessionPatch = (): { ok: true; patch: Partial<Entry> } | { ok: false; msg: string } => {
    const rideVal = parseNum(rideMin)
    const wattVal = parseNum(watts)
    const hrVal = parseNum(hr)
    const kmVal = parseNum(runKm)
    if (s.kind === 'ride' && rideVal !== undefined && (!Number.isFinite(rideVal) || rideVal < 0 || rideVal > 600)) {
      return { ok: false, msg: 'Ride minutes should be between 0 and 600.' }
    }
    if (wattVal !== undefined && (!Number.isFinite(wattVal) || wattVal < 0 || wattVal > 800)) return { ok: false, msg: 'Average watts look out of range.' }
    if (hrVal !== undefined && (!Number.isFinite(hrVal) || hrVal < 0 || hrVal > 230)) return { ok: false, msg: 'Average heart rate looks out of range.' }
    if (s.kind === 'run' && kmVal !== undefined && (!Number.isFinite(kmVal) || kmVal < 0 || kmVal > 50)) {
      return { ok: false, msg: 'Run distance should be between 0 and 50 km.' }
    }
    return {
      ok: true,
      patch: {
        rideMin: s.kind === 'ride' ? rideVal : undefined,
        avgWatts: s.kind === 'ride' ? wattVal : undefined,
        avgHr: s.kind === 'ride' ? hrVal : undefined,
        runKm: s.kind === 'run' ? kmVal : undefined,
        runEffort: s.kind === 'run' ? effort : undefined,
        hipComfort: s.isRest ? undefined : hip,
        ankleComfort: s.isRest ? undefined : ankle,
        notes: notes.trim() ? notes : undefined,
      },
    }
  }

  const savePart = (part: Part, thenComplete = false) => {
    if (part === 'run') {
      const r = runPatch()
      if (!r.ok) { setErr(r.msg); return }
      setErr(null)
      diary.setEntry(id, r.patch)
      if (thenComplete) diary.complete(id, 'run')
      flash('run')
      return
    }
    if (part === 'strength') {
      setErr(null)
      diary.setEntry(id, strengthPatch())
      if (thenComplete) diary.complete(id, 'strength')
      flash('strength')
      return
    }
    const r = sessionPatch()
    if (!r.ok) { setErr(r.msg); return }
    setErr(null)
    diary.setEntry(id, r.patch)
    if (thenComplete) diary.complete(id, 'session')
    flash('session')
  }

  const short = shorterThanPlan(s, e)
  const partial = partialLabel(s, diary.data)
  const runDone = combined && isPartDone(diary.data, id, 'run')
  const strengthDone = combined && isPartDone(diary.data, id, 'strength')
  const done = status === 'completed'

  return (
    <div className="anim-fade fixed inset-0 z-40 flex items-end justify-center bg-ink/50" onClick={onClose}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sheet-title"
        className="anim-sheet pb-safe max-h-[92vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-t-[2rem] bg-paper outline-none"
        onClick={(ev) => ev.stopPropagation()}>
        <div className="sticky top-0 z-10 rounded-t-[2rem] bg-paper px-5 pb-4 pt-3">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ink/20" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-leaf">{formatLong(s.date, true)} · Week {s.week}</p>
              <h2 id="sheet-title" className="text-2xl font-extrabold leading-tight text-forest">{s.title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-forest shadow-soft">
              <X size={22} />
            </button>
          </div>
          <div className="mt-2"><StatusPill status={partial ? 'partial' : status} text={partial ?? undefined} /></div>
        </div>

        <div className="px-5 pb-8">
          {ride && (
            <div className="mt-2 rounded-2xl bg-ride-soft p-4 text-sm text-forest">
              <p className="font-bold">{ride.zoneLabel} · target {ride.target.low}–{ride.target.high} W</p>
              <ul className="mt-2 space-y-1">
                {ride.blocks.map((b) => (
                  <li key={b.label}>{b.minutes} min {b.label.toLowerCase()} · {b.watts.low}–{b.watts.high} W</li>
                ))}
              </ul>
              <p className="mt-2 text-ink/70">{ride.rpe}. {ride.hint}</p>
            </div>
          )}
          {(s.kind === 'run' || combined) && <p className="mt-2 text-sm text-ink/70">{RUN_HINT}</p>}
          {s.hasStrength && <p className="mt-2 text-sm text-ink/70">{STRENGTH_HINT}</p>}
          {s.isRest && <p className="mt-2 text-sm text-ink/70">{REST_HINT}</p>}

          {combined ? (
            <div className="mt-4 space-y-4">
              <PartComplete
                done={!!runDone}
                doneLabel="Run ticked off."
                actionLabel="Mark run complete"
                short={short}
                onComplete={() => savePart('run', true)}
                onUndo={() => diary.uncomplete(id, 'run')}
              />
              <PartComplete
                done={!!strengthDone}
                doneLabel="Strength ticked off."
                actionLabel="Mark strength complete"
                onComplete={() => savePart('strength', true)}
                onUndo={() => diary.uncomplete(id, 'strength')}
              />
            </div>
          ) : done ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-sage p-4">
              <CheckCircle2 className="anim-pop shrink-0 text-leaf" size={32} />
              <div className="flex-1">
                <p className="font-semibold text-forest">Ticked off. Nice work.</p>
                {short && <p className="text-sm text-forest/70">{short}. That still counts.</p>}
              </div>
              <button type="button" onClick={() => diary.uncomplete(id, 'session')} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-3 text-sm font-semibold text-forest">
                <Undo2 size={16} /> Undo
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => savePart('session', true)} className="mt-4 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-leaf text-lg font-bold text-white shadow-soft">
              <CheckCircle2 size={24} /> {s.isRest ? 'Mark rest day' : 'Mark complete'}
            </button>
          )}

          <div className="mt-6 space-y-5">
            {s.kind === 'ride' && (
              <>
                <Field label="Actual ride minutes" htmlFor="rideMin">
                  <input id="rideMin" inputMode="decimal" value={rideMin} onChange={(ev) => setRideMin(ev.target.value)}
                    className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3 text-lg font-bold" />
                  <p className="mt-1 text-xs text-ink/60">Planned {s.plannedMin} min. A shorter ride still counts.</p>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Avg watts" htmlFor="watts">
                    <input id="watts" inputMode="decimal" value={watts} onChange={(ev) => setWatts(ev.target.value)} placeholder="optional"
                      className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3" />
                  </Field>
                  <Field label="Avg HR" htmlFor="hr">
                    <input id="hr" inputMode="numeric" value={hr} onChange={(ev) => setHr(ev.target.value)} placeholder="optional"
                      className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3" />
                  </Field>
                </div>
              </>
            )}

            {(s.kind === 'run' || combined) && (
              <div className={combined ? 'rounded-2xl bg-white p-3 ring-1 ring-ink/10' : undefined}>
                {combined && <h3 className="mb-3 text-sm font-semibold text-forest">Run log</h3>}
                <Field label="Actual run distance (km)" htmlFor="km">
                  <input id="km" inputMode="decimal" value={runKm} onChange={(ev) => setRunKm(ev.target.value)}
                    className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3 text-lg font-bold" />
                </Field>
                <div className="mt-4">
                  <span className="mb-1.5 block text-sm font-semibold text-forest">How did the run feel?</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['easy', 'moderate', 'hard'] as Effort[]).map((d) => (
                      <button key={d} type="button" onClick={() => setEffort(effort === d ? undefined : d)}
                        className={`min-h-[48px] rounded-xl text-sm font-semibold capitalize ${effort === d ? 'bg-forest text-white' : 'bg-white text-forest ring-1 ring-ink/15'}`}>
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                {combined && (
                  <>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <ComfortPicker label="Hip comfort" value={hip} onChange={setHip} />
                      <ComfortPicker label="Ankle comfort" value={ankle} onChange={setAnkle} />
                    </div>
                    <div className="mt-4">
                      <Field label="Run notes" htmlFor="runNotes">
                        <textarea id="runNotes" rows={3} value={runNotes} onChange={(ev) => setRunNotes(ev.target.value)} placeholder="How the run felt…"
                          className="w-full rounded-xl border border-ink/15 bg-paper p-3" />
                      </Field>
                    </div>
                    <button type="button" onClick={() => savePart('run')} className="mt-4 min-h-[48px] w-full rounded-2xl bg-forest font-bold text-white">
                      {saved === 'run' ? 'Run saved' : 'Save run details'}
                    </button>
                  </>
                )}
              </div>
            )}

            {s.hasStrength && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-forest">Strength log</h3>
                  <button type="button" onClick={() => diary.setIncludeUpper(!diary.data.includeUpper)}
                    className="min-h-[40px] text-sm font-semibold text-leaf">
                    {diary.data.includeUpper ? 'Hide upper body' : 'Add upper body'}
                  </button>
                </div>
                <div className="space-y-3">
                  {strength.map((ex, ei) => (
                    <div key={ex.id} className="rounded-2xl bg-white p-3 ring-1 ring-ink/10">
                      <p className="font-semibold text-forest">{ex.name}</p>
                      <p className="text-xs text-ink/55">
                        {(() => {
                          const plan = [...KNOWN_STRENGTH, ...OPTIONAL_UPPER].find((p) => p.id === ex.id)
                          return plan ? `${plan.sets} × ${plan.reps} · ${plan.notes}` : 'Optional · 2–3 RIR'
                        })()}
                      </p>
                      <p className="text-xs text-ink/55">Last weight {diary.data.lastWeights[ex.id] !== undefined ? `${diary.data.lastWeights[ex.id]} kg` : 'not logged yet'}</p>
                      {ex.sets.map((set, si) => (
                        <div key={si} className="mt-2 grid grid-cols-3 gap-2">
                          <label className="text-xs text-ink/60">kg
                            <input inputMode="decimal" placeholder={ex.id === 'glute-bridge' ? 'optional' : undefined} value={set.weightKg ?? ''} onChange={(ev) => {
                              const v = ev.target.value
                              setStrength((rows) => rows.map((r, i) => i !== ei ? r : { ...r, sets: r.sets.map((st, j) => j !== si ? st : { ...st, weightKg: v === '' ? undefined : Number(v.replace(',', '.')) }) }))
                            }} className="mt-1 h-11 w-full rounded-xl border border-ink/15 px-2" />
                          </label>
                          <label className="text-xs text-ink/60">reps
                            <input inputMode="numeric" value={set.reps ?? ''} onChange={(ev) => {
                              const v = ev.target.value
                              setStrength((rows) => rows.map((r, i) => i !== ei ? r : { ...r, sets: r.sets.map((st, j) => j !== si ? st : { ...st, reps: v === '' ? undefined : Number(v) }) }))
                            }} className="mt-1 h-11 w-full rounded-xl border border-ink/15 px-2" />
                          </label>
                          <label className="text-xs text-ink/60">RIR
                            <input inputMode="numeric" value={set.rir ?? ''} onChange={(ev) => {
                              const v = ev.target.value
                              setStrength((rows) => rows.map((r, i) => i !== ei ? r : { ...r, sets: r.sets.map((st, j) => j !== si ? st : { ...st, rir: v === '' ? undefined : Number(v) }) }))
                            }} className="mt-1 h-11 w-full rounded-xl border border-ink/15 px-2" />
                          </label>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-2xl bg-white p-3 ring-1 ring-ink/10">
                  <p className="text-sm font-semibold text-forest">Add a push or pull exercise</p>
                  <input value={customName} onChange={(ev) => setCustomName(ev.target.value)} placeholder="e.g. Dumbbell floor press"
                    className="mt-2 h-12 w-full rounded-xl border border-ink/15 px-3" />
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setCustomKind('push')} className={`min-h-[44px] rounded-xl text-sm font-semibold ${customKind === 'push' ? 'bg-forest text-white' : 'bg-paper text-forest'}`}>Push</button>
                    <button type="button" onClick={() => setCustomKind('pull')} className={`min-h-[44px] rounded-xl text-sm font-semibold ${customKind === 'pull' ? 'bg-forest text-white' : 'bg-paper text-forest'}`}>Pull</button>
                  </div>
                  <button type="button" onClick={() => {
                    const name = customName.trim()
                    if (!name) return
                    const cid = `custom-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`
                    diary.addCustomExercise({ id: cid, name, kind: customKind })
                    setStrength((rows) => rows.some((r) => r.id === cid) ? rows : [...rows, { id: cid, name, sets: [{ rir: 2 }, { rir: 2 }] }])
                    setCustomName('')
                  }} className="mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-forest font-semibold text-white">
                    <Plus size={16} /> Add exercise
                  </button>
                </div>
                {combined && (
                  <>
                    <div className="mt-4">
                      <Field label="Strength notes" htmlFor="strengthNotes">
                        <textarea id="strengthNotes" rows={3} value={strengthNotes} onChange={(ev) => setStrengthNotes(ev.target.value)} placeholder="Weights, form, anything worth remembering…"
                          className="w-full rounded-xl border border-ink/15 bg-white p-3" />
                      </Field>
                    </div>
                    <button type="button" onClick={() => savePart('strength')} className="mt-4 min-h-[48px] w-full rounded-2xl bg-forest font-bold text-white">
                      {saved === 'strength' ? 'Strength saved' : 'Save strength details'}
                    </button>
                  </>
                )}
              </div>
            )}

            {!s.isRest && !combined && (
              <div className="grid grid-cols-2 gap-3">
                <ComfortPicker label="Hip comfort" value={hip} onChange={setHip} />
                <ComfortPicker label="Ankle comfort" value={ankle} onChange={setAnkle} />
              </div>
            )}

            {!combined && (
              <Field label="Notes" htmlFor="notes">
                <textarea id="notes" rows={3} value={notes} onChange={(ev) => setNotes(ev.target.value)} placeholder="How it felt, Zwift route, anything worth remembering…"
                  className="w-full rounded-xl border border-ink/15 bg-white p-3" />
              </Field>
            )}
          </div>

          {err && <p role="alert" className="mt-4 rounded-xl bg-amber-soft p-3 text-sm font-medium text-amber-ink">{err}</p>}

          {!combined && (
            <button type="button" onClick={() => savePart('session')} className="mt-6 min-h-[56px] w-full rounded-2xl bg-forest text-lg font-bold text-white">
              {saved === 'session' ? 'Saved' : 'Save details'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function PartComplete({ done, doneLabel, actionLabel, short, onComplete, onUndo }: {
  done: boolean
  doneLabel: string
  actionLabel: string
  short?: string | null
  onComplete: () => void
  onUndo: () => void
}) {
  if (done) {
    return (
      <div className="flex items-center gap-3 rounded-2xl bg-sage p-4">
        <CheckCircle2 className="anim-pop shrink-0 text-leaf" size={28} />
        <div className="flex-1">
          <p className="font-semibold text-forest">{doneLabel}</p>
          {short && <p className="text-sm text-forest/70">{short}. That still counts.</p>}
        </div>
        <button type="button" onClick={onUndo} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-3 text-sm font-semibold text-forest">
          <Undo2 size={16} /> Undo
        </button>
      </div>
    )
  }
  return (
    <button type="button" onClick={onComplete} className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-leaf text-base font-bold text-white shadow-soft">
      <CheckCircle2 size={22} /> {actionLabel}
    </button>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-forest">{label}</label>
      {children}
    </div>
  )
}

function ComfortPicker({ label, value, onChange }: { label: string; value?: Comfort; onChange: (v: Comfort | undefined) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-forest">{label}</span>
      <div className="grid grid-cols-5 gap-1">
        {([1, 2, 3, 4, 5] as Comfort[]).map((n) => (
          <button key={n} type="button" onClick={() => onChange(value === n ? undefined : n)}
            className={`min-h-[44px] rounded-xl text-sm font-bold ${value === n ? 'bg-forest text-white' : 'bg-white text-forest ring-1 ring-ink/15'}`}>
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-ink/50">1 sore · 5 comfortable</p>
    </div>
  )
}
