import type { CardioActivity, CardioMetrics, Workout } from '../types'
import { CARDIO_ACTIVITIES } from '../types'
import { todayIsoDate, uid } from './ids'
import { round1 } from './volume'

const ACTIVITIES = new Set<CardioActivity>(CARDIO_ACTIVITIES)

function asOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function asPositive(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n > 0 ? round1(n) : null
}

function asNonNegative(value: unknown): number | null {
  const n = asOptionalNumber(value)
  return n !== null && n >= 0 ? round1(n) : null
}

export function emptyCardioMetrics(activity: CardioActivity = 'treadmill'): CardioMetrics {
  return {
    activity,
    durationMinutes: null,
    inclinePercent: null,
    paceMinPerKm: null,
    speedKmh: null,
    distanceKm: null,
    avgHr: null,
    activeKcal: null,
  }
}

export function parsePaceMinPerKm(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  if (typeof raw === 'number') return raw > 0 ? round1(raw) : null
  const text = String(raw).trim()
  const clock = text.match(/^(\d+)\s*[:'′分]\s*(\d{2})$/)
  if (clock) {
    const minutes = Number(clock[1])
    const seconds = Number(clock[2])
    if (!Number.isFinite(minutes) || !Number.isFinite(seconds) || seconds >= 60) return null
    const value = minutes + seconds / 60
    return value > 0 ? round1(value) : null
  }
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const n = Number(text)
  return Number.isFinite(n) && n > 0 ? round1(n) : null
}

/** True when the typed pace is complete enough to store, including in-progress clock text. */
export function isCompletePaceInput(raw: string): boolean {
  const text = raw.trim()
  if (!text) return true
  if (/^\d+(\.\d+)?$/.test(text)) return true
  return /^\d+\s*[:'′分]\s*\d{2}$/.test(text)
}

export function paceFromSpeed(speedKmh: number | null): number | null {
  if (speedKmh == null || speedKmh <= 0) return null
  return round1(60 / speedKmh)
}

export function speedFromPace(paceMinPerKm: number | null): number | null {
  if (paceMinPerKm == null || paceMinPerKm <= 0) return null
  return round1(60 / paceMinPerKm)
}

export function parseCardioMetrics(raw: unknown): CardioMetrics | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const activityRaw = typeof item.activity === 'string' ? item.activity : 'other'
  const activity = ACTIVITIES.has(activityRaw as CardioActivity) ? (activityRaw as CardioActivity) : 'other'
  const speedKmh = asPositive(item.speedKmh)
  const paceMinPerKm = parsePaceMinPerKm(item.paceMinPerKm) ?? paceFromSpeed(speedKmh)
  return {
    activity,
    durationMinutes: asPositive(item.durationMinutes),
    inclinePercent: asNonNegative(item.inclinePercent),
    paceMinPerKm,
    speedKmh: speedKmh ?? speedFromPace(paceMinPerKm),
    distanceKm: asPositive(item.distanceKm),
    avgHr: asPositive(item.avgHr),
    activeKcal: asNonNegative(item.activeKcal),
  }
}

export function hasCardioProgress(cardio: CardioMetrics | null | undefined): boolean {
  if (!cardio) return false
  return (
    (cardio.durationMinutes ?? 0) > 0 ||
    (cardio.distanceKm ?? 0) > 0 ||
    (cardio.paceMinPerKm ?? 0) > 0 ||
    (cardio.speedKmh ?? 0) > 0 ||
    cardio.inclinePercent != null
  )
}

export function createCardioWorkout(activity: CardioActivity = 'treadmill'): Workout {
  const date = todayIsoDate()
  return {
    id: uid(`w-${date}-cardio`),
    date,
    muscleGroup: '其他',
    durationMinutes: 0,
    cardioNote: '',
    bodyWeightKg: null,
    notes: '',
    exercises: [],
    kind: 'cardio',
    cardio: emptyCardioMetrics(activity),
    startedAt: new Date().toISOString(),
    endedAt: null,
    watch: null,
    autoClosed: false,
    autoCloseReason: null,
  }
}

export function findPreviousCardioWorkout(
  workouts: Workout[],
  current: Workout,
): Workout | null {
  const activity = current.cardio?.activity
  const currentKey = `${current.date}#${current.id}`
  const candidates = workouts
    .filter((workout) => workout.id !== current.id && workout.kind === 'cardio')
    .filter((workout) => !activity || workout.cardio?.activity === activity)
    .filter((workout) => `${workout.date}#${workout.id}` < currentKey)
    .sort((a, b) => `${b.date}#${b.id}`.localeCompare(`${a.date}#${a.id}`))
  return candidates[0] ?? null
}

export function activityUsesIncline(activity: CardioActivity): boolean {
  return activity === 'treadmill' || activity === 'incline_walk' || activity === 'stair'
}

export function activityUsesPace(activity: CardioActivity): boolean {
  return activity !== 'other'
}
