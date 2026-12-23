import { Flame, Scale, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatRange } from '../lib/dates'
import { MOUNJARO_START, PROTEIN_TARGET, STARTING_WEIGHT_KG, WEEKS, weekForDate } from '../lib/plan'
import { computeStats, weeklyChart, weightChart } from '../lib/stats'
import type { Comfort, WeeklyReview } from '../lib/storage'
import type { Diary } from '../lib/useDiary'
import { Card, SectionTitle } from './ui'

const axis = { fontSize: 11, fill: '#24332C' }

export function ProgressView({ diary, today }: { diary: Diary; today: string }) {
  const { data } = diary
  const st = computeStats(data, today)
  const current = weekForDate(today)
  const [weekNum, setWeekNum] = useState(current)
  const week = WEEKS[weekNum - 1]
  const saved = data.reviews[String(weekNum)]
  const showMounjaro = week.end >= MOUNJARO_START
  const [weight, setWeight] = useState(saved?.weightKg !== undefined ? String(saved.weightKg) : '')
  const [soreness, setSoreness] = useState<Comfort | undefined>(saved?.soreness)
  const [energy, setEnergy] = useState<Comfort | undefined>(saved?.energy)
  const [dose, setDose] = useState(saved?.mounjaroDose ?? '')
  const [mounjaro, setMounjaro] = useState(saved?.mounjaroNotes ?? '')
  const [protein, setProtein] = useState<boolean | undefined>(saved?.proteinHit)
  const [injury, setInjury] = useState(saved?.injuryNotes ?? '')
  const [savedFlash, setSavedFlash] = useState(false)

  useEffect(() => {
    const r = data.reviews[String(weekNum)]
    setWeight(r?.weightKg !== undefined ? String(r.weightKg) : '')
    setSoreness(r?.soreness)
    setEnergy(r?.energy)
    setDose(r?.mounjaroDose ?? '')
    setMounjaro(r?.mounjaroNotes ?? '')
    setProtein(r?.proteinHit)
    setInjury(r?.injuryNotes ?? '')
  }, [weekNum, data.reviews])

  const save = () => {
    const kg = weight.trim() === '' ? undefined : Number(weight.replace(',', '.'))
    const review: WeeklyReview = {
      week: weekNum,
      weightKg: kg !== undefined && Number.isFinite(kg) ? kg : undefined,
      soreness, energy,
      mounjaroDose: dose.trim() || undefined,
      mounjaroNotes: mounjaro.trim() || undefined,
      proteinHit: protein,
      injuryNotes: injury.trim() || undefined,
    }
    diary.setReview(weekNum, review)
    setSavedFlash(true)
    window.setTimeout(() => setSavedFlash(false), 1600)
  }

  const rides = weeklyChart(data)
  const weights = weightChart(data)

  return (
    <div className="pt-safe px-4">
      <h1 className="pt-6 text-[1.7rem] font-extrabold text-forest">Weekly review</h1>
      <p className="mt-1 text-ink/70">{st.completed === 0 ? 'Tick a session and this page will start to fill in.' : 'Look at the trend, not a single day.'}</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <StatTile Icon={Timer} value={`${st.completed}/${st.total}`} label="Activities done" />
        <StatTile Icon={Flame} value={`${st.streak}`} label="Activities in a row" />
        <StatTile Icon={Timer} value={`${st.rideMin} min`} label="Cycling logged" />
        <StatTile Icon={Scale} value={`${st.latestWeight} kg`} label="Latest weight" />
      </div>

      <SectionTitle>End-of-week check-in</SectionTitle>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {WEEKS.map((w) => (
          <button key={w.number} type="button" onClick={() => setWeekNum(w.number)}
            className={`min-h-[44px] shrink-0 rounded-full px-3 text-sm font-bold ${weekNum === w.number ? 'bg-forest text-white' : 'bg-white text-forest ring-1 ring-ink/10'}`}>
            W{w.number}
          </button>
        ))}
      </div>
      <Card className="space-y-4 p-4">
        <p className="text-sm text-ink/65">Week {week.number} · {formatRange(week.start, week.end)} · {week.phase}</p>
        <label className="block text-sm font-semibold text-forest">Body weight (kg)
          <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={`Started around ${STARTING_WEIGHT_KG}`}
            className="mt-1 h-12 w-full rounded-xl border border-ink/15 bg-paper px-3" />
        </label>
        <Score label="Muscle soreness" hint="1 easy · 5 very sore" value={soreness} onChange={setSoreness} />
        <Score label="Energy and recovery" hint="1 flat · 5 fresh" value={energy} onChange={setEnergy} />
        <div>
          <span className="text-sm font-semibold text-forest">Protein target {PROTEIN_TARGET}</span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setProtein(true)} className={`min-h-[48px] rounded-xl text-sm font-semibold ${protein === true ? 'bg-forest text-white' : 'bg-paper text-forest'}`}>Hit most days</button>
            <button type="button" onClick={() => setProtein(false)} className={`min-h-[48px] rounded-xl text-sm font-semibold ${protein === false ? 'bg-forest text-white' : 'bg-paper text-forest'}`}>Not this week</button>
          </div>
        </div>
        {showMounjaro && (
          <>
            <label className="block text-sm font-semibold text-forest">Mounjaro dose
              <input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="e.g. starting dose"
                className="mt-1 h-12 w-full rounded-xl border border-ink/15 bg-paper px-3" />
            </label>
            <label className="block text-sm font-semibold text-forest">Mounjaro tolerance notes
              <textarea value={mounjaro} onChange={(e) => setMounjaro(e.target.value)} rows={3} placeholder="Appetite, stomach, energy, anything to watch"
                className="mt-1 w-full rounded-xl border border-ink/15 bg-paper p-3" />
            </label>
          </>
        )}
        <label className="block text-sm font-semibold text-forest">Hip, ankle or other notes
          <textarea value={injury} onChange={(e) => setInjury(e.target.value)} rows={3} placeholder="Any niggle worth remembering"
            className="mt-1 w-full rounded-xl border border-ink/15 bg-paper p-3" />
        </label>
        <button type="button" onClick={save} className="min-h-[52px] w-full rounded-2xl bg-forest font-semibold text-white">
          {savedFlash ? 'Review saved' : 'Save this week’s review'}
        </button>
      </Card>

      <SectionTitle>Weekly cycling minutes</SectionTitle>
      <Card className="p-3 pt-4">
        <p className="mb-2 px-2 text-sm text-ink/70">Planned vs actual ride minutes</p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rides} margin={{ top: 4, right: 4, left: -22, bottom: 0 }} barGap={1}>
              <CartesianGrid vertical={false} stroke="#D8EDE1" />
              <XAxis dataKey="week" tick={axis} interval={1} tickLine={false} />
              <YAxis tick={axis} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v: number, n: string) => [`${v} min`, n]} cursor={{ fill: '#D8EDE155' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar isAnimationActive={false} dataKey="planned" name="Planned" fill="#D8EDE1" radius={[4, 4, 0, 0]} />
              <Bar isAnimationActive={false} dataKey="actual" name="Actual" fill="#3A956C" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <SectionTitle>Body weight</SectionTitle>
      <Card className="p-3 pt-4">
        <p className="mb-2 px-2 text-sm text-ink/70">
          {weights.some((p) => p.week !== 'Start' && p.kg != null)
            ? `Starting weight about ${STARTING_WEIGHT_KG} kg. Each saved weekly check-in adds a point.`
            : `Starting weight about ${STARTING_WEIGHT_KG} kg. Log a weekly check-in to draw the line.`}
        </p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={weights} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#D8EDE1" />
              <XAxis dataKey="week" tick={axis} interval={1} tickLine={false} />
              <YAxis tick={axis} domain={['dataMin - 2', 'dataMax + 2']} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v: number) => [`${v} kg`, 'Weight']} />
              <Line isAnimationActive={false} type="monotone" dataKey="kg" name="Weight" stroke="#193D35" strokeWidth={3} dot={{ r: 4, fill: '#3A956C' }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <SectionTitle>Activities completed per week</SectionTitle>
      <Card className="mb-4 p-3 pt-4">
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rides} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#D8EDE1" />
              <XAxis dataKey="week" tick={axis} interval={1} tickLine={false} />
              <YAxis tick={axis} allowDecimals={false} tickLine={false} axisLine={false} />
              <Tooltip formatter={(v: number) => [`${v}`, 'Activities']} cursor={{ fill: '#D8EDE155' }} />
              <Bar isAnimationActive={false} dataKey="done" name="Done" fill="#193D35" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}

function StatTile({ Icon, value, label }: { Icon: typeof Timer; value: string; label: string }) {
  return (
    <Card className="p-4">
      <Icon className="text-leaf" size={22} />
      <p className="mt-2 truncate text-2xl font-extrabold text-forest">{value}</p>
      <p className="text-sm text-ink/65">{label}</p>
    </Card>
  )
}

function Score({ label, hint, value, onChange }: { label: string; hint: string; value?: Comfort; onChange: (v: Comfort | undefined) => void }) {
  return (
    <div>
      <span className="text-sm font-semibold text-forest">{label}</span>
      <div className="mt-2 grid grid-cols-5 gap-1">
        {([1, 2, 3, 4, 5] as Comfort[]).map((n) => (
          <button key={n} type="button" onClick={() => onChange(value === n ? undefined : n)}
            className={`min-h-[44px] rounded-xl text-sm font-bold ${value === n ? 'bg-forest text-white' : 'bg-paper text-forest'}`}>{n}</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-ink/50">{hint}</p>
    </div>
  )
}
