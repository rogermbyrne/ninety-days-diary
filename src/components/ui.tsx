import { Bike, Check, Dumbbell, Footprints, Moon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Part } from '../lib/activities'
import { formatLong, formatShort } from '../lib/dates'
import { rideFor, type Session } from '../lib/plan'
import { isPartDone, partialLabel, partStatus, shorterThanPlan, statusOf, type Status } from '../lib/stats'
import type { AppData } from '../lib/storage'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-white shadow-soft ${className}`}>{children}</div>
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 mt-7 flex items-center justify-between px-1">
      <h2 className="text-lg font-bold text-forest">{children}</h2>
      {right}
    </div>
  )
}

export const STATUS_TEXT: Record<Status, string> = {
  completed: 'Done',
  partial: 'Partly done',
  upcoming: 'Upcoming',
  today: 'Today',
  missed: 'Not ticked off yet',
  rest: 'Rest day',
}

export function KindIcon({ session, size = 18 }: { session: Session; size?: number }) {
  if (session.kind === 'ride') return <Bike size={size} />
  if (session.kind === 'run' || session.kind === 'run-strength') return <Footprints size={size} />
  if (session.hasStrength) return <Dumbbell size={size} />
  return <Moon size={size} />
}

export function CheckButton({ session, status, onToggle, label }: {
  session: Session
  status: Status
  onToggle: () => void
  label?: string
}) {
  const done = status === 'completed'
  const cls = done
    ? 'border-leaf bg-leaf text-white'
    : status === 'missed'
      ? 'border-amber-line bg-amber-soft text-amber-ink'
      : status === 'today' || status === 'partial'
        ? 'border-forest bg-sage text-forest'
        : 'border-ink/25 bg-white text-ink/30'
  const name = label ?? session.title
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`${done ? 'Completed' : 'Mark complete'}: ${name}`}
      onClick={(e) => { e.stopPropagation(); onToggle() }}
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${cls}`}
    >
      {done ? <Check className="anim-pop" size={24} strokeWidth={3} /> : <Check size={20} strokeWidth={2.5} className="opacity-60" />}
    </button>
  )
}

export function StatusPill({ status, text }: { status: Status; text?: string }) {
  const map: Record<Status, string> = {
    completed: 'bg-sage text-forest',
    partial: 'bg-sage text-forest',
    upcoming: 'bg-paper text-ink/70 ring-1 ring-ink/15',
    today: 'bg-forest text-white',
    missed: 'bg-amber-soft text-amber-ink ring-1 ring-amber-line',
    rest: 'bg-cream text-ink/60 ring-1 ring-ink/10',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[status]}`}>
      {status === 'completed' && <Check size={12} strokeWidth={3} />}
      {text ?? STATUS_TEXT[status]}
    </span>
  )
}

function PartRow({ session, data, today, part, title, detail, onToggle }: {
  session: Session
  data: AppData
  today: string
  part: Part
  title: string
  detail: string
  onToggle: () => void
}) {
  const status = partStatus(session, data, today, part)
  const done = isPartDone(data, session.id, part)
  return (
    <div className="flex items-start gap-3">
      <CheckButton session={session} status={status} onToggle={onToggle} label={`${title}, ${formatLong(session.date)}`} />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className={`text-base font-semibold ${done ? 'text-forest' : 'text-ink'}`}>{title}</div>
        <p className="mt-0.5 text-sm text-ink/65">{detail}</p>
        <div className="mt-1.5">
          <StatusPill status={status} text={done ? 'Done' : undefined} />
        </div>
      </div>
    </div>
  )
}

export function SessionCard({ session, data, today, ftp, onToggle, onOpen }: {
  session: Session
  data: AppData
  today: string
  ftp: number
  onToggle: (part?: Part) => void
  onOpen: () => void
}) {
  const status = statusOf(session, data, today)
  const entry = data.entries[session.id]
  const ride = rideFor(session, ftp)
  const short = shorterThanPlan(session, entry)
  const partial = partialLabel(session, data)
  const ring = status === 'completed'
    ? 'bg-white ring-1 ring-leaf/30'
    : status === 'partial'
      ? 'bg-white ring-1 ring-leaf/40'
      : status === 'missed'
        ? 'bg-white ring-1 ring-amber-line/70'
        : status === 'today'
          ? 'bg-white ring-2 ring-forest'
          : session.isRest
            ? 'bg-cream ring-1 ring-ink/10'
            : 'bg-white ring-1 ring-ink/10'

  if (session.kind === 'run-strength') {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
        className={`flex w-full cursor-pointer flex-col gap-3 rounded-2xl p-3 pr-4 text-left shadow-soft ${ring}`}
        aria-label={`${session.title} on ${formatShort(session.date)}, open details`}
      >
        <div className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-ink/55">
          <KindIcon session={session} size={14} />
          {session.day} · {formatShort(session.date)}
          <span className="ml-auto normal-case tracking-normal text-forest">{session.plannedKm} km + strength</span>
        </div>
        <PartRow
          session={session}
          data={data}
          today={today}
          part="run"
          title={`${session.plannedKm} km easy run`}
          detail="Easy · RPE 3–4 · conversational"
          onToggle={() => onToggle('run')}
        />
        <PartRow
          session={session}
          data={data}
          today={today}
          part="strength"
          title="Strength"
          detail="Squats, RDLs, reverse lunges, calf raises · 2–3 RIR"
          onToggle={() => onToggle('strength')}
        />
        <div className="flex flex-wrap items-center gap-1 px-1">
          {partial
            ? <StatusPill status="partial" text={partial} />
            : <StatusPill status={status === 'rest' && session.date === today ? 'today' : status} />}
          {short && <span className="text-xs text-ink/55">{short}</span>}
        </div>
      </div>
    )
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
      className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl p-3 pr-4 text-left shadow-soft ${ring}`}
      aria-label={`${session.title} on ${formatShort(session.date)}, open details`}
    >
      <CheckButton session={session} status={status} onToggle={() => onToggle('session')} label={`${session.title}, ${formatLong(session.date)}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink/55">
          <KindIcon session={session} size={14} />
          {session.day} · {formatShort(session.date)}
        </div>
        <div className={`mt-0.5 text-base font-semibold ${status === 'completed' ? 'text-forest' : 'text-ink'}`}>{session.title}</div>
        {ride && (
          <p className="mt-1 text-sm text-ink/70">
            {ride.summary}
            <span className="block text-xs text-ink/55">{ride.rpe}</span>
          </p>
        )}
        {session.kind === 'run' && <p className="mt-1 text-sm text-ink/65">Easy · RPE 3–4 · conversational</p>}
        {session.isRest && <p className="mt-1 text-sm text-ink/60">Recovery is training too.</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <StatusPill status={status === 'rest' && session.date === today ? 'today' : status} />
          {short && <span className="text-xs text-ink/55">{short}</span>}
        </div>
      </div>
      <div className="shrink-0 pt-1 text-right">
        {session.kind === 'ride' && <div className="text-xl font-bold text-forest">{session.plannedMin}<span className="ml-0.5 text-sm font-semibold">min</span></div>}
        {session.kind === 'run' && <div className="text-xl font-bold text-forest">{session.plannedKm}<span className="ml-0.5 text-sm font-semibold">km</span></div>}
        {session.isRest && <div className="text-sm font-bold text-ink/50">Rest</div>}
      </div>
    </div>
  )
}
