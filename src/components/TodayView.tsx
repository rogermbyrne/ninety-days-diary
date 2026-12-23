import { AlertCircle, ChevronRight, Sparkles } from 'lucide-react'
import { daysBetween, formatLong, formatRange } from '../lib/dates'
import {
  MOUNJARO_HINT, MOUNJARO_START, PROGRAMME_END, PROGRAMME_START, WEEK_BY_NUMBER, weekForDate,
} from '../lib/plan'
import { isHomeScreenApp } from '../lib/storage'
import { computeStats, missedActivities } from '../lib/stats'
import type { Diary } from '../lib/useDiary'
import { Card, SessionCard } from './ui'

const MESSAGES = [
  'Easy miles and honest recovery.',
  'Progress follows how you recover.',
  'A shorter session still counts.',
  'Keep the hips and ankles comfortable.',
  'Steady beats heroic.',
]

export function TodayView({ diary, today, onOpen, onGoPlan, onEditFtp }: {
  diary: Diary
  today: string
  onOpen: (id: string) => void
  onGoPlan: () => void
  onEditFtp: () => void
}) {
  const { data } = diary
  const stats = computeStats(data, today)
  const weekNum = weekForDate(today)
  const week = WEEK_BY_NUMBER[weekNum]
  const missed = missedActivities(data, today)
  const homeScreen = isHomeScreenApp()
  const message = MESSAGES[(daysBetween('2026-01-01', today) % MESSAGES.length + MESSAGES.length) % MESSAGES.length]
  const beforeStart = today < PROGRAMME_START
  const afterEnd = today > PROGRAMME_END
  const name = data.displayName.trim()

  return (
    <div>
      <header className="pt-safe bg-forest px-5 pb-5 text-white">
        <div className="flex items-start justify-between gap-3 pt-5">
          <div>
            {name && <p className="text-sm font-medium text-lime">Hi {name}</p>}
            <h1 className="text-[1.7rem] font-extrabold leading-tight">90 Days</h1>
            <p className="mt-1 text-sm text-white/80">21 Dec 2026 – 20 Mar 2027</p>
          </div>
          <button type="button" onClick={onEditFtp} className="mt-1 min-h-[44px] shrink-0 whitespace-nowrap rounded-full bg-white/10 px-3 text-sm font-bold text-lime">
            FTP {data.workingFtp} W
          </button>
        </div>
        <p className="mt-3 text-sm text-white/80">
          {beforeStart
            ? `Week 1 starts in ${stats.daysToStart} ${stats.daysToStart === 1 ? 'day' : 'days'}.`
            : afterEnd
              ? 'The 90 days are complete. Well done for staying with it.'
              : `Week ${week.number} · ${week.phase}`}
        </p>
      </header>

      <div className="px-4">
        <div className="mt-4 flex items-end justify-between px-1">
          <div>
            <h2 className="text-lg font-bold text-forest">This week</h2>
            <p className="text-sm text-ink/60">{formatRange(week.start, week.end)} · {formatLong(today)}</p>
          </div>
          <button type="button" onClick={onGoPlan} className="flex min-h-[44px] items-center gap-1 text-sm font-semibold text-leaf">
            All weeks <ChevronRight size={16} />
          </button>
        </div>

        {(week.mounjaroHold || (today >= MOUNJARO_START && week.number <= 4)) && (
          <p className="mb-3 rounded-2xl bg-amber-soft p-3 text-sm text-amber-ink">{MOUNJARO_HINT}</p>
        )}
        {week.recovery && (
          <p className="mb-3 rounded-2xl bg-sage p-3 text-sm text-forest">Recovery week. The lighter load is the point.</p>
        )}

        <div className="flex flex-col gap-3">
          {week.sessions.map((s) => (
            <SessionCard key={s.id} session={s} data={data} today={today} ftp={data.workingFtp}
              onToggle={(part) => diary.toggle(s.id, part)} onOpen={() => onOpen(s.id)} />
          ))}
        </div>

        <Card className="mt-4 p-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat value={`${stats.completed}`} suffix={`/${stats.total}`} label="activities" />
            <Stat value={`${stats.rideMin}`} suffix=" min" label="ridden" />
            <Stat value={`${stats.percent}`} suffix="%" label="complete" />
          </div>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-sage" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent} aria-label="Training sessions completed">
            <div className="h-full rounded-full bg-gradient-to-r from-leaf to-lime transition-all" style={{ width: `${Math.max(stats.percent, stats.completed ? 3 : 0)}%` }} />
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-leaf">
            <Sparkles size={16} /> {message}
          </p>
        </Card>

        {missed.length > 0 && (
          <button type="button" onClick={onGoPlan} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-amber-soft p-4 text-left ring-1 ring-amber-line">
            <AlertCircle className="shrink-0 text-amber-ink" size={22} />
            <span className="flex-1 text-sm text-amber-ink">
              <strong>{missed.length} earlier {missed.length === 1 ? 'activity is' : 'activities are'} not ticked off.</strong> Did one anyway? Tick it in the plan. Missed one? No problem, just carry on.
            </span>
            <ChevronRight className="shrink-0 text-amber-ink" size={20} />
          </button>
        )}

        {!homeScreen && (
          <p className="mt-4 rounded-2xl bg-white p-4 text-sm text-ink/75 ring-1 ring-ink/10">
            This browser keeps its own copy of the diary. For everything to stay in one place, open 90 Days from the home-screen icon. To move what is already saved here, use Export and Import in Settings.
          </p>
        )}
      </div>
    </div>
  )
}

function Stat({ value, suffix, label }: { value: string; suffix: string; label: string }) {
  return (
    <div className="min-w-0">
      <div className="truncate text-[1.65rem] font-extrabold leading-none text-forest">
        {value}<span className="text-base font-bold text-forest/60">{suffix}</span>
      </div>
      <div className="mt-1 text-xs font-medium uppercase tracking-wide text-ink/60">{label}</div>
    </div>
  )
}
