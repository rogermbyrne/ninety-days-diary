import { CheckCircle2, Plus, Undo2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { formatLong } from '../lib/dates'
import {
  OPTIONAL_UPPER, REST_HINT, RUN_HINT, SESSION_BY_ID, STRENGTH_HINT, STRENGTH_TEMPLATE,
  rideFor, type StrengthExercise,
} from '../lib/plan'
import { shorterThanPlan, statusOf } from '../lib/stats'
import type { Comfort, Effort, StrengthExerciseLog } from '../lib/storage'
import type { Diary } from '../lib/useDiary'
import { StatusPill } from './ui'

function exercisePlan(diary: Diary): StrengthExercise[] {
  return [
    ...STRENGTH_TEMPLATE,
    ...(diary.data.includeUpper ? OPTIONAL_UPPER : []),
    ...diary.data.customExercises.map((c) => ({
      id: c.id, name: c.name, sets: 2, reps: '8', notes: 'Optional upper body; 2–3 RIR', optional: true, kind: c.kind,
    })),
  ]
}

function blankLog(diary: Diary, ex: StrengthExercise): StrengthExerciseLog {
  return {
    id: ex.id,
    name: ex.name,
    sets: Array.from({ length: ex.sets }, () => ({
      weightKg: diary.data.lastWeights[ex.id],
      reps: Number.parseInt(ex.reps, 10) || undefined,
      rir: 2,
    })),
  }
}

function defaultLogs(diary: Diary, existing?: StrengthExerciseLog[]): StrengthExerciseLog[] {
  const planned = exercisePlan(diary)
  if (!existing?.length) return planned.map((ex) => blankLog(diary, ex))
  const byId = new Map(existing.map((row) => [row.id, row]))
  const merged = planned.map((ex) => byId.get(ex.id) ?? blankLog(diary, ex))
  // Keep any previously logged exercise that is no longer in the current plan.
  for (const row of existing) {
    if (!merged.some((m) => m.id === row.id)) merged.push(row)
  }
  return merged
}

/** Add or drop optional exercises without wiping weights already typed in this sheet. */
function syncOptionalLogs(diary: Diary, rows: StrengthExerciseLog[]): StrengthExerciseLog[] {
  const planned = exercisePlan(diary)
  const plannedIds = new Set(planned.map((ex) => ex.id))
  const kept = rows.filter((row) => plannedIds.has(row.id) || row.sets.some((set) => set.weightKg !== undefined))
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
  const done = status === 'completed'
  const ride = rideFor(s, diary.data.workingFtp)
  const [rideMin, setRideMin] = useState(e?.rideMin !== undefined ? String(e.rideMin) : s.plannedMin ? String(s.plannedMin) : '')
  const [watts, setWatts] = useState(e?.avgWatts !== undefined ? String(e.avgWatts) : '')
  const [hr, setHr] = useState(e?.avgHr !== undefined ? String(e.avgHr) : '')
  const [runKm, setRunKm] = useState(e?.runKm !== undefined ? String(e.runKm) : s.plannedKm ? String(s.plannedKm) : '')
  const [effort, setEffort] = useState<Effort | undefined>(e?.runEffort)
  const [hip, setHip] = useState<Comfort | undefined>(e?.hipComfort)
  const [ankle, setAnkle] = useState<Comfort | undefined>(e?.ankleComfort)
  const [notes, setNotes] = useState(e?.notes ?? '')
  const [strength, setStrength] = useState<StrengthExerciseLog[]>(() => defaultLogs(diary, e?.strength))
  useEffect(() => {
    if (!s.hasStrength) return
    setStrength((rows) => syncOptionalLogs(diary, rows))
  }, [diary.data.includeUpper, diary.data.customExercises, s.hasStrength]) // eslint-disable-line react-hooks/exhaustive-deps
  const [customName, setCustomName] = useState('')
  const [customKind, setCustomKind] = useState<'push' | 'pull'>('push')
  const [err, setErr] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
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

  const parse = (): { ok: true; patch: Parameters<Diary['setEntry']>[1] } | { ok: false; msg: string } => {
    const rideVal = parseNum(rideMin)
    const wattVal = parseNum(watts)
    const hrVal = parseNum(hr)
    const kmVal = parseNum(runKm)
    if (s.kind === 'ride' && rideVal !== undefined && (!Number.isFinite(rideVal) || rideVal < 0 || rideVal > 600)) {
      return { ok: false, msg: 'Ride minutes should be between 0 and 600.' }
    }
    if (wattVal !== undefined && (!Number.isFinite(wattVal) || wattVal < 0 || wattVal > 800)) return { ok: false, msg: 'Average watts look out of range.' }
    if (hrVal !== undefined && (!Number.isFinite(hrVal) || hrVal < 0 || hrVal > 230)) return { ok: false, msg: 'Average heart rate looks out of range.' }
    if ((s.kind === 'run' || s.kind === 'run-strength') && kmVal !== undefined && (!Number.isFinite(kmVal) || kmVal < 0 || kmVal > 50)) {
      return { ok: false, msg: 'Run distance should be between 0 and 50 km.' }
    }
    return {
      ok: true,
      patch: {
        rideMin: s.kind === 'ride' ? rideVal : undefined,
        avgWatts: s.kind === 'ride' ? wattVal : undefined,
        avgHr: s.kind === 'ride' ? hrVal : undefined,
        runKm: s.kind === 'run' || s.kind === 'run-strength' ? kmVal : undefined,
        runEffort: s.kind === 'run' || s.kind === 'run-strength' ? effort : undefined,
        hipComfort: hip,
        ankleComfort: ankle,
        notes: notes.trim() ? notes : undefined,
        strength: s.hasStrength ? strength : undefined,
      },
    }
  }

  const save = (thenComplete = false) => {
    const r = parse()
    if (!r.ok) { setErr(r.msg); return }
    setErr(null)
    diary.setEntry(id, r.patch)
    if (thenComplete) diary.complete(id)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
  }

  const short = shorterThanPlan(s, e)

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
          <div className="mt-2"><StatusPill status={status} /></div>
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
          {(s.kind === 'run' || s.kind === 'run-strength') && <p className="mt-2 text-sm text-ink/70">{RUN_HINT}</p>}
          {s.hasStrength && <p className="mt-2 text-sm text-ink/70">{STRENGTH_HINT}</p>}
          {s.isRest && <p className="mt-2 text-sm text-ink/70">{REST_HINT}</p>}

          {done ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-sage p-4">
              <CheckCircle2 className="anim-pop shrink-0 text-leaf" size={32} />
              <div className="flex-1">
                <p className="font-semibold text-forest">Ticked off. Nice work.</p>
                {short && <p className="text-sm text-forest/70">{short}. That still counts.</p>}
              </div>
              <button type="button" onClick={() => diary.uncomplete(id)} className="flex min-h-[44px] items-center gap-1 rounded-xl bg-white px-3 text-sm font-semibold text-forest">
                <Undo2 size={16} /> Undo
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => save(true)} className="mt-4 flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-leaf text-lg font-bold text-white shadow-soft">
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

            {(s.kind === 'run' || s.kind === 'run-strength') && (
              <>
                <Field label="Actual run distance (km)" htmlFor="km">
                  <input id="km" inputMode="decimal" value={runKm} onChange={(ev) => setRunKm(ev.target.value)}
                    className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3 text-lg font-bold" />
                </Field>
                <div>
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
              </>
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
                          const plan = [...STRENGTH_TEMPLATE, ...OPTIONAL_UPPER].find((p) => p.id === ex.id)
                          return plan ? `${plan.sets} × ${plan.reps} · ${plan.notes}` : 'Optional · 2–3 RIR'
                        })()}
                      </p>
                      <p className="text-xs text-ink/55">Last weight {diary.data.lastWeights[ex.id] !== undefined ? `${diary.data.lastWeights[ex.id]} kg` : 'not logged yet'}</p>
                      {ex.sets.map((set, si) => (
                        <div key={si} className="mt-2 grid grid-cols-3 gap-2">
                          <label className="text-xs text-ink/60">kg
                            <input inputMode="decimal" value={set.weightKg ?? ''} onChange={(ev) => {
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
              </div>
            )}

            {!s.isRest && (
              <div className="grid grid-cols-2 gap-3">
                <ComfortPicker label="Hip comfort" value={hip} onChange={setHip} />
                <ComfortPicker label="Ankle comfort" value={ankle} onChange={setAnkle} />
              </div>
            )}

            <Field label="Notes" htmlFor="notes">
              <textarea id="notes" rows={3} value={notes} onChange={(ev) => setNotes(ev.target.value)} placeholder="How it felt, Zwift route, anything worth remembering…"
                className="w-full rounded-xl border border-ink/15 bg-white p-3" />
            </Field>
          </div>

          {err && <p role="alert" className="mt-4 rounded-xl bg-amber-soft p-3 text-sm font-medium text-amber-ink">{err}</p>}

          <button type="button" onClick={() => save(false)} className="mt-6 min-h-[56px] w-full rounded-2xl bg-forest text-lg font-bold text-white">
            {saved ? 'Saved' : 'Save details'}
          </button>
        </div>
      </div>
    </div>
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
