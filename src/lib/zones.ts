/** Working FTP defaults and live watt-zone maths. All targets scale from Working FTP. */

export const DEFAULT_FTP = 240
export const MIN_FTP = 80
export const MAX_FTP = 500

export interface WattRange {
  low: number
  high: number
}

export function clampFtp(ftp: number): number {
  if (!Number.isFinite(ftp)) return DEFAULT_FTP
  return Math.min(MAX_FTP, Math.max(MIN_FTP, Math.round(ftp)))
}

export function pctWatts(ftp: number, pct: number): number {
  return Math.round(clampFtp(ftp) * pct)
}

export function zoneRange(ftp: number, lowPct: number, highPct: number): WattRange {
  return { low: pctWatts(ftp, lowPct), high: pctWatts(ftp, highPct) }
}

export function formatWatts(range: WattRange): string {
  return `${range.low}–${range.high} W`
}

/** Named zones used across the 13-week plan. Percentages match the 240 W programme table. */
export const ZONE_PCTS = {
  decJanEasy: { low: 0.50, high: 0.65, label: 'Easy aerobic 50–65%' },
  febZ2: { low: 0.60, high: 0.70, label: 'Z2 60–70%' },
  febTempo: { low: 0.75, high: 0.80, label: 'Tempo 75–80%' },
  marTempo: { low: 0.75, high: 0.85, label: 'Tempo 75–85%' },
} as const

export type ZoneKey = keyof typeof ZONE_PCTS

export function zoneFor(ftp: number, key: ZoneKey): WattRange & { label: string } {
  const z = ZONE_PCTS[key]
  return { ...zoneRange(ftp, z.low, z.high), label: z.label }
}

export function allZones(ftp: number) {
  return {
    decJanEasy: zoneFor(ftp, 'decJanEasy'),
    febZ2: zoneFor(ftp, 'febZ2'),
    febTempo: zoneFor(ftp, 'febTempo'),
    marTempo: zoneFor(ftp, 'marTempo'),
  }
}

/** The opening 45-minute ride, scaled from the 240 W reference workout. */
const REF_FTP = 240
const REF_WARMUP = { low: 100, high: 130 }
const REF_MAIN = { low: 140, high: 156 }
const REF_COOLDOWN = { low: 100, high: 120 }

function scaleRef(ftp: number, ref: WattRange): WattRange {
  const f = clampFtp(ftp)
  return {
    low: Math.round(f * (ref.low / REF_FTP)),
    high: Math.round(f * (ref.high / REF_FTP)),
  }
}

export interface RideBlock {
  minutes: number
  watts: WattRange
  label: string
}

export interface RidePrescription {
  minutes: number
  zone: ZoneKey
  zoneLabel: string
  target: WattRange
  rpe: string
  hint: string
  blocks: RideBlock[]
  summary: string
}

function splitRide(minutes: number): { warmup: number; main: number; cooldown: number } {
  if (minutes <= 20) return { warmup: 5, main: Math.max(0, minutes - 10), cooldown: 5 }
  const warmup = 5
  const cooldown = 5
  return { warmup, main: Math.max(0, minutes - warmup - cooldown), cooldown }
}

export function ridePrescription(opts: {
  ftp: number
  minutes: number
  week: number
  day: 'tue' | 'thu' | 'sun'
}): RidePrescription {
  const { ftp, minutes, week, day } = opts
  const recovery = week === 8 || week === 12
  const { warmup, main, cooldown } = splitRide(minutes)

  // December / January (weeks 1–6): easy aerobic, with the structured opener.
  if (week <= 6) {
    const warm = scaleRef(ftp, REF_WARMUP)
    const mid = scaleRef(ftp, REF_MAIN)
    const cool = scaleRef(ftp, REF_COOLDOWN)
    const blocks: RideBlock[] = [
      { minutes: warmup, watts: warm, label: 'Warm-up' },
      { minutes: main, watts: mid, label: 'Easy aerobic' },
      { minutes: cooldown, watts: cool, label: 'Cool-down' },
    ]
    return {
      minutes,
      zone: 'decJanEasy',
      zoneLabel: ZONE_PCTS.decJanEasy.label,
      target: zoneFor(ftp, 'decJanEasy'),
      rpe: 'RPE 3–4 · conversational',
      hint: 'Keep it easy. You should be able to chat. The watts are a guide, not a test.',
      blocks,
      summary: blocks.map((b) => `${b.minutes}m ${formatWatts(b.watts)}`).join(', '),
    }
  }

  // February weeks 7–10, including recovery week 8.
  if (week <= 10) {
    const tempo = day === 'thu' && !recovery
    const key: ZoneKey = tempo ? 'febTempo' : 'febZ2'
    const target = zoneFor(ftp, key)
    const warm = zoneRange(ftp, 0.45, 0.55)
    const cool = zoneRange(ftp, 0.45, 0.55)
    const blocks: RideBlock[] = tempo
      ? [
          { minutes: warmup, watts: warm, label: 'Warm-up' },
          { minutes: main, watts: target, label: 'Tempo' },
          { minutes: cooldown, watts: cool, label: 'Cool-down' },
        ]
      : [
          { minutes: warmup, watts: warm, label: 'Warm-up' },
          { minutes: main, watts: target, label: recovery ? 'Easy Z2' : 'Z2' },
          { minutes: cooldown, watts: cool, label: 'Cool-down' },
        ]
    return {
      minutes,
      zone: key,
      zoneLabel: recovery && !tempo ? 'Recovery · Z2 60–70%' : ZONE_PCTS[key].label,
      target,
      rpe: tempo ? 'RPE 6–7 · comfortably hard' : 'RPE 4–5 · steady and smooth',
      hint: recovery
        ? 'Recovery week: keep the watts honest and finish feeling you could do more.'
        : tempo
          ? 'Thursday tempo: strong but controlled. Back off if the hips or breathing complain.'
          : 'Stay in Z2. If you cannot speak in short sentences, ease off.',
      blocks,
      summary: blocks.map((b) => `${b.minutes}m ${formatWatts(b.watts)}`).join(', '),
    }
  }

  // March weeks 11–13.
  const tempo = day === 'thu' && !recovery
  const key: ZoneKey = tempo ? 'marTempo' : recovery ? 'decJanEasy' : 'febZ2'
  const target = zoneFor(ftp, key)
  const warm = zoneRange(ftp, 0.45, 0.55)
  const cool = zoneRange(ftp, 0.45, 0.55)
  const blocks: RideBlock[] = [
    { minutes: warmup, watts: warm, label: 'Warm-up' },
    { minutes: main, watts: target, label: tempo ? 'Tempo' : recovery ? 'Easy aerobic' : 'Endurance' },
    { minutes: cooldown, watts: cool, label: 'Cool-down' },
  ]
  return {
    minutes,
    zone: key,
    zoneLabel: recovery ? 'Recovery · easy aerobic' : ZONE_PCTS[key].label,
    target,
    rpe: tempo ? 'RPE 6–7 · comfortably hard' : 'RPE 4–5 · steady endurance',
    hint: recovery
      ? 'Recovery week: shorter, easier riding. Let the legs come back.'
      : tempo
        ? 'March tempo: 75–85% of Working FTP. Smooth power, no hero efforts.'
        : 'Endurance riding. Fuel, drink, and keep the hips and ankles comfortable.',
    blocks,
    summary: blocks.map((b) => `${b.minutes}m ${formatWatts(b.watts)}`).join(', '),
  }
}
