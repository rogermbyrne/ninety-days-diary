import { useState } from 'react'
import { formatRange } from '../lib/dates'
import { TOTAL_WEEKS, WEEKS, weekForDate } from '../lib/plan'
import { weekStats } from '../lib/stats'
import type { Diary } from '../lib/useDiary'
import { SessionCard } from './ui'

export function PlanView({ diary, today, onOpen }: { diary: Diary; today: string; onOpen: (id: string) => void }) {
  const current = weekForDate(today)
  const [weekNum, setWeekNum] = useState(current)
  const week = WEEKS[weekNum - 1]
  const st = weekStats(diary.data, weekNum)

  return (
    <div className="pt-safe px-4">
      <h1 className="pt-6 text-[1.7rem] font-extrabold text-forest">13-week plan</h1>
      <p className="mt-1 text-sm text-ink/70">Jump to any week. You can log or adjust any session.</p>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {WEEKS.map((w) => (
          <button key={w.number} type="button" onClick={() => setWeekNum(w.number)}
            className={`min-h-[44px] shrink-0 rounded-full px-3 text-sm font-bold ${weekNum === w.number ? 'bg-forest text-white' : 'bg-white text-forest ring-1 ring-ink/10'}`}>
            W{w.number}
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-3xl bg-white p-4 shadow-soft">
        <p className="text-xs font-semibold uppercase tracking-wide text-leaf">Week {week.number} of {TOTAL_WEEKS}</p>
        <h2 className="text-xl font-extrabold text-forest">{week.phase}</h2>
        <p className="mt-1 text-sm text-ink/65">{formatRange(week.start, week.end)} · {week.cyclingMin} min cycling planned</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {week.recovery && <Badge>Recovery week</Badge>}
          {week.mounjaroHold && <Badge>Mounjaro hold</Badge>}
          {week.number <= 2 && <Badge>Dec/Jan easy aerobic</Badge>}
          {week.number >= 7 && week.number <= 10 && !week.recovery && <Badge>Feb Z2 + tempo</Badge>}
          {week.number >= 11 && <Badge>Mar endurance build</Badge>}
          {week.partial && <Badge>Partial week to 20 Mar</Badge>}
        </div>
        <p className="mt-3 text-sm text-ink/70">{st.completedSessions}/{st.plannedSessions} activities ticked · {st.actualRideMin} of {st.plannedRideMin} ride minutes</p>
      </div>

      <div className="mt-4 flex flex-col gap-3 pb-4">
        {week.sessions.map((s) => (
          <SessionCard key={s.id} session={s} data={diary.data} today={today} ftp={diary.data.workingFtp}
            onToggle={(part) => diary.toggle(s.id, part)} onOpen={() => onOpen(s.id)} />
        ))}
      </div>
    </div>
  )
}

function Badge({ children }: { children: string }) {
  return <span className="rounded-full bg-sage px-2.5 py-1 text-xs font-semibold text-forest">{children}</span>
}
