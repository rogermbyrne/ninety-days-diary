import { Bike, Check, Dumbbell, Footprints, Moon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatShort } from '../lib/dates'
import { rideFor, type Session } from '../lib/plan'
import { shorterThanPlan, statusOf, type Status } from '../lib/stats'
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

export function CheckButton({ session, status, onToggle }: { session: Session; status: Status; onToggle: () => void }) {
  const done = status === 'completed'
  const cls = done
    ? 'border-leaf bg-leaf text-white'
    : status === 'missed'
      ? 'border-amber-line bg-amber-soft text-amber-ink'
      : status === 'today'
        ? 'border-forest bg-sage text-forest'
        : 'border-ink/25 bg-white text-ink/30'
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`${done ? 'Completed' : 'Mark complete'}: ${session.title}`}
      onClick={(e) => { e.stopPropagation(); onToggle() }}
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 ${cls}`}
    >
      {done ? <Check className="anim-pop" size={24} strokeWidth={3} /> : <Check size={20} strokeWidth={2.5} className="opacity-60" />}
    </button>
  )
}

export function StatusPill({ status }: { status: Status }) {
  const map: Record<Status, string> = {
    completed: 'bg-sage text-forest',
    upcoming: 'bg-paper text-ink/70 ring-1 ring-ink/15',
    today: 'bg-forest text-white',
    missed: 'bg-amber-soft text-amber-ink ring-1 ring-amber-line',
    rest: 'bg-cream text-ink/60 ring-1 ring-ink/10',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[status]}`}>
      {status === 'completed' && <Check size={12} strokeWidth={3} />}
      {STATUS_TEXT[status]}
    </span>
  )
}

export function SessionCard({ session, data, today, ftp, onToggle, onOpen }: {
  session: Session
  data: AppData
  today: string
  ftp: number
  onToggle: () => void
  onOpen: () => void
}) {
  const status = statusOf(session, data, today)
  const entry = data.entries[session.id]
  const ride = rideFor(session, ftp)
  const short = shorterThanPlan(session, entry)
  const ring = status === 'completed'
    ? 'bg-white ring-1 ring-leaf/30'
    : status === 'missed'
      ? 'bg-white ring-1 ring-amber-line/70'
      : status === 'today'
        ? 'bg-white ring-2 ring-forest'
        : session.isRest
          ? 'bg-cream ring-1 ring-ink/10'
          : 'bg-white ring-1 ring-ink/10'

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
      className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl p-3 pr-4 text-left shadow-soft ${ring}`}
      aria-label={`${session.title} on ${formatShort(session.date)}, open details`}
    >
      <CheckButton session={session} status={status} onToggle={onToggle} />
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
        {session.kind === 'run-strength' && (
          <p className="mt-1 text-sm text-ink/65">Easy run, then squats, RDLs, reverse lunges, calf raises · 2–3 RIR</p>
        )}
        {session.isRest && <p className="mt-1 text-sm text-ink/60">Recovery is training too.</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <StatusPill status={status === 'rest' && session.date === today ? 'today' : status} />
          {short && <span className="text-xs text-ink/55">{short}</span>}
        </div>
      </div>
      <div className="shrink-0 pt-1 text-right">
        {session.kind === 'ride' && <div className="text-xl font-bold text-forest">{session.plannedMin}<span className="ml-0.5 text-sm font-semibold">min</span></div>}
        {(session.kind === 'run' || session.kind === 'run-strength') && <div className="text-xl font-bold text-forest">{session.plannedKm}<span className="ml-0.5 text-sm font-semibold">km</span></div>}
        {session.isRest && <div className="text-sm font-bold text-ink/50">Rest</div>}
      </div>
    </div>
  )
}
